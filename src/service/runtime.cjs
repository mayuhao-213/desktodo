const net=require('node:net');const fs=require('node:fs');const os=require('node:os');
const path=require('node:path');const {createHash}=require('node:crypto');
const {TaskStore}=require('../core/store.cjs');
const starters=new Map();
function location(directory) {
 fs.mkdirSync(directory,{recursive:true,mode:0o700});directory=fs.realpathSync(directory);
 const key=createHash('sha256').update(directory).digest('hex').slice(0,24);
 if(process.platform==='win32')return {directory,endpoint:'\\\\.\\pipe\\desktodo-'+key};
 const socketDir=path.join(os.tmpdir(),'desktodo-'+process.getuid());
 fs.mkdirSync(socketDir,{recursive:true,mode:0o700});
 const stat=fs.lstatSync(socketDir);
 if(!stat.isDirectory()||stat.uid!==process.getuid()||(stat.mode&0o077))throw Error('INSECURE_SOCKET_DIRECTORY');
 return {directory,endpoint:path.join(socketDir,key+'.sock')};
}
function attach(endpoint) {
 return new Promise((resolve,reject)=>{
  const socket=net.createConnection(endpoint);socket.setEncoding('utf8');const timeout=setTimeout(()=>socket.destroy(Error('CONNECT_TIMEOUT')),3000);
  socket.once('error',reject);socket.once('connect',()=>{
   clearTimeout(timeout);socket.removeListener('error',reject);
   let seq=0,buffer='',closed=false;const pending=new Map(),listeners=new Set();
   socket.on('error',()=>{});
   socket.on('close',()=>{closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('DISCONNECTED_RESULT_UNKNOWN'));}pending.clear();});
   socket.on('data',chunk=>{
    buffer+=chunk.toString();if(buffer.length>16*1024*1024){socket.destroy();return;}
    let index;
    while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);let message;
     try{message=JSON.parse(line);}catch{socket.destroy();return;}
     if(message.event==='change'){for(const fn of listeners)fn(message.snapshot);continue;}
     const p=pending.get(message.id);if(!p)continue;pending.delete(message.id);clearTimeout(p.timer);
     if(message.error){const e=Error(message.error.message);e.code=message.error.code;p.reject(e);}else p.resolve(message.result);
    }
   });
   resolve({socket,get closed(){return closed;},listeners,request(command){
    if(closed)return Promise.reject(Error('DISCONNECTED'));
    return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('TIMEOUT_RESULT_UNKNOWN'));},12000);pending.set(id,{resolve,reject,timer});socket.write(JSON.stringify({id,command})+'\n');});
   }});
  });socket.once('close',()=>clearTimeout(timeout));
 });
}
async function own(loc) {
 const sockets=new Set();let store;const server=net.createServer(socket=>{
  sockets.add(socket);socket.setEncoding('utf8');let buffer='';socket.on('error',()=>{});socket.on('close',()=>sockets.delete(socket));
  socket.on('data',chunk=>{
   buffer+=chunk.toString();if(buffer.length>128*1024){socket.destroy();return;}
   let index;
   while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);let req;
    try{
     req=JSON.parse(line);if(!Number.isSafeInteger(req.id)||!req.command)throw Error('INVALID_REQUEST');
     let result;
     if(req.command.type==='snapshot')result=store.snapshot();
     else {result=store.command(req.command);const notice=JSON.stringify({event:'change',snapshot:store.snapshot()})+'\n';for(const peer of sockets)peer.write(notice);}
     socket.write(JSON.stringify({id:req.id,result})+'\n');
    }catch(e){socket.write(JSON.stringify({id:req?.id??null,error:{code:e.code||'IO_ERROR',message:e.message}})+'\n');}
   }
  });
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(loc.endpoint,resolve);});
 try{if(process.platform!=='win32')fs.chmodSync(loc.endpoint,0o600);store=new TaskStore(loc.directory);}
 catch(e){await new Promise(r=>server.close(r));throw e;}
 return {close:()=>new Promise(resolve=>{for(const s of sockets)s.destroy();server.close(resolve);})};
}
async function establish(loc) {
 try{return {connection:await attach(loc.endpoint),owner:null};}catch(e){if(!['ENOENT','ECONNREFUSED'].includes(e.code))throw e;}
 if(starters.has(loc.endpoint)){await starters.get(loc.endpoint);return {connection:await attach(loc.endpoint),owner:null};}
 const start=(async()=>{
  try{return await own(loc);}catch(e){
   if(e.code!=='EADDRINUSE')throw e;
   try{const probe=await attach(loc.endpoint);probe.socket.destroy();return null;}catch(probeError){
    if(process.platform==='win32'||probeError.code!=='ECONNREFUSED')throw probeError;
    const stat=fs.lstatSync(loc.endpoint);if(!stat.isSocket()||stat.uid!==process.getuid())throw Error('UNSAFE_SOCKET');
    fs.unlinkSync(loc.endpoint);return own(loc);
   }
  }
 })();starters.set(loc.endpoint,start);
 try{const owner=await start;return {connection:await attach(loc.endpoint),owner};}finally{starters.delete(loc.endpoint);}
}
async function connect(directory) {
 const loc=location(directory);let {connection,owner}=await establish(loc),closed=false;const listeners=new Set();
 const wire=c=>c.listeners.add(snapshot=>{for(const listener of listeners)listener(snapshot);});wire(connection);
 return {
  async request(command){
   if(closed)throw Error('CLIENT_CLOSED');
   if(connection.closed){if(owner){await owner.close();owner=null;}const next=await establish(loc);connection=next.connection;owner=next.owner;wire(connection);}
   return connection.request(command);
  },
  subscribe(callback){listeners.add(callback);return()=>listeners.delete(callback);},
  async close(){if(closed)return;closed=true;listeners.clear();connection.socket.destroy();if(owner)await owner.close();},
  directory:loc.directory
 };
}
module.exports={connect};
