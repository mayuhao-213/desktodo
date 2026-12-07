const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { TaskStore } = require('../src/core/store.cjs');
function profile(t) { const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desktodo-core-')); t.after(()=>fs.rmSync(dir,{recursive:true,force:true})); return dir; }

test('imports legacy todos without losing dates and keeps a recovery copy', t => {
  const dir=profile(t); const original=[{id:'old-1',text:'Read a chapter',done:true,createdAt:100,doneAt:200,due:300,priority:2}];
  fs.writeFileSync(path.join(dir,'todos.json'),JSON.stringify(original));
  const store=new TaskStore(dir); const task=store.snapshot().tasks[0];
  assert.equal(task.id,'old-1');assert.equal(task.doneAt,200);assert.equal(task.priority,2);assert.equal(task.revision,1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'todos.legacy-backup.json'))),original);
  assert.equal(new TaskStore(dir).snapshot().tasks[0].text,'Read a chapter');
});

test('independent clients cannot overwrite a newer task and retries do not duplicate creates', t => {
  const store=new TaskStore(profile(t));
  const command={type:'create',operationId:'create-one',task:{text:'Draft the idea'}};
  const first=store.command(command);const id=first.task.id;
  assert.equal(store.command(command).task.id,id);assert.equal(store.snapshot().tasks.length,1);
  assert.throws(()=>store.command({...command,task:{text:'Different task'}}),/OPERATION_REUSED/);
  store.command({type:'update',id,expectedRevision:1,operationId:'edit-one',patch:{text:'An improved idea'}});
  assert.throws(()=>store.command({type:'update',id,expectedRevision:1,operationId:'stale',patch:{done:true}}),/CONFLICT/);
  assert.equal(store.snapshot().tasks[0].text,'An improved idea');assert.equal(store.snapshot().tasks[0].done,false);
});

test('a failed disk write is visible and never commits a phantom task', t => {
  const dir=profile(t);const store=new TaskStore(dir);
  fs.mkdirSync(path.join(dir,'tasks-v1.json'));
  assert.throws(()=>store.command({type:'create',operationId:'failed-create',task:{text:'Must not vanish'}}));
  assert.equal(store.snapshot().tasks.length,0);
  fs.rmdirSync(path.join(dir,'tasks-v1.json'));
  store.command({type:'create',operationId:'failed-create',task:{text:'Must not vanish'}});
  assert.equal(new TaskStore(dir).snapshot().tasks.length,1);
});

test('corrupted state fails visibly and task commands validate user data',t=>{
  const dir=profile(t);fs.writeFileSync(path.join(dir,'tasks-v1.json'),'broken');
  assert.throws(()=>new TaskStore(dir),/STORE_CORRUPT/);
  fs.unlinkSync(path.join(dir,'tasks-v1.json'));const store=new TaskStore(dir);
  assert.throws(()=>store.command({type:'create',operationId:'empty',task:{text:'  '}}),/INVALID/);
  assert.throws(()=>store.command({type:'create',operationId:'bad-date',task:{text:'x',due:'tomorrow'}}),/INVALID/);
  const a=store.command({type:'create',operationId:'add',task:{text:'Review'}}).task;
  store.command({type:'update',id:a.id,expectedRevision:1,operationId:'done',patch:{done:true}});
  const done=store.snapshot().tasks[0];assert.equal(done.done,true);assert.equal(typeof done.doneAt,'number');
  store.command({type:'remove',id:a.id,expectedRevision:done.revision,operationId:'delete'});
  assert.equal(new TaskStore(dir).snapshot().tasks.length,0);
});
