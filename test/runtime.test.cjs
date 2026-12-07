const { test }=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');
const {connect}=require('../src/service/runtime.cjs');
test('two independent clients share events and task revisions, then reconnect after owner exits',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desktodo-runtime-'));const clients=[];
 t.after(async()=>{for(const c of clients.reverse())await c.close();fs.rmSync(dir,{recursive:true,force:true});});
 const [a,b]=await Promise.all([connect(dir),connect(dir)]);clients.push(a,b);
 const observed=new Promise(resolve=>b.subscribe(s=>{if(s.tasks.length)resolve(s);}));
 const added=await a.request({type:'create',operationId:'one',task:{text:'Shared task'}});
 assert.equal((await observed).tasks[0].text,'Shared task');
 const task=(await b.request({type:'snapshot'})).tasks[0];assert.equal(task.id,added.task.id);
 await b.request({type:'update',id:task.id,expectedRevision:1,operationId:'edit',patch:{done:true}});
 await assert.rejects(()=>a.request({type:'update',id:task.id,expectedRevision:1,operationId:'stale',patch:{text:'Lost update'}}),/CONFLICT/);
 assert.equal((await a.request({type:'snapshot'})).tasks[0].done,true);
 await a.close();await b.close();
 const c=await connect(dir);clients.push(c);assert.equal((await c.request({type:'snapshot'})).tasks[0].done,true);
});
