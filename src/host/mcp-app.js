import { App } from '@modelcontextprotocol/ext-apps';
const app=new App({name:'DeskTodo',version:'3.2.0-alpha.1'});
const listeners=new Set();let lastRevision=-1;
const emit=snapshot=>{if(snapshot && snapshot.revision!==lastRevision){lastRevision=snapshot.revision;for(const fn of listeners)fn(snapshot);}};
app.ontoolresult=result=>{if(result.structuredContent?.tasks)emit(result.structuredContent);};
const ready=app.connect();
async function call(name,args={}){
 await ready;
 const result=await app.callServerTool({name,arguments:args});
 if(result.isError)throw Error(result.content?.find(c=>c.type==='text')?.text||'TOOL_ERROR');
 return result.structuredContent || JSON.parse(result.content.find(c=>c.type==='text').text);
}
window.todoAPI={
 snapshot:()=>call('todo_list'),
 async command(command){
  const {type,...args}=command;
  if(type==='create'){const {task,...rest}=args;return call('todo_create',{...rest,...task});}
  if(!['update','remove'].includes(type))throw Error('INVALID_COMMAND');
  return call('todo_'+type,args);
 },
 onChange(callback){listeners.add(callback);return()=>listeners.delete(callback);},
 setPin:async()=>{},hidePanel:()=>{}
};
document.body.dataset.host='mcp';
document.getElementById('pinBtn').hidden=true;
document.getElementById('closeBtn').hidden=true;
const timer=setInterval(async()=>{
 if(document.hidden)return;
 try{emit(await call('todo_list'));}catch(e){document.getElementById('statusMessage').textContent='连接暂时不可用：'+e.message;document.getElementById('statusMessage').classList.add('save-error');}
},2000);
window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
