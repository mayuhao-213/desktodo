const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');

function fail(code, detail='') { const e=new Error(`${code}${detail ? ': '+detail : ''}`);e.code=code;throw e; }
const clone=value=>JSON.parse(JSON.stringify(value));
function validatePatch(value) {
  if (!value || typeof value!=='object' || Array.isArray(value)) fail('INVALID','task fields required');
  const allowed=['text','done','due','priority','notified'];
  for(const key of Object.keys(value)) if(!allowed.includes(key)) fail('INVALID',`unsupported field ${key}`);
  if('text' in value && (typeof value.text!=='string'||!value.text.trim()||value.text.length>10000)) fail('INVALID','text must be 1–10000 characters');
  if('due' in value && value.due!==null && (!Number.isSafeInteger(value.due)||value.due<0)) fail('INVALID','due must be epoch milliseconds or null');
  if('priority' in value && ![0,1,2,3].includes(value.priority)) fail('INVALID','priority must be 0–3');
  for(const key of ['done','notified']) if(key in value && typeof value[key]!=='boolean') fail('INVALID',key+' must be boolean');
  return {...value,...('text' in value?{text:value.text.trim()}:{})};
}
function persist(file,value) {
  const tmp=file+'.'+randomUUID()+'.tmp';
  try {
    const fd=fs.openSync(tmp,'wx',0o600);
    try {fs.writeFileSync(fd,JSON.stringify(value,null,2)+'\n');fs.fsyncSync(fd);} finally {fs.closeSync(fd);}
    fs.renameSync(tmp,file);
  } finally {try{fs.unlinkSync(tmp);}catch(e){if(e.code!=='ENOENT') throw e;}}
}
class TaskStore {
  constructor(directory) {
    fs.mkdirSync(directory,{recursive:true,mode:0o700});
    this.file=path.join(directory,'tasks-v1.json');
    this.state={version:1,revision:0,tasks:[],operations:[]};
    if(fs.existsSync(this.file)) {
      try {
        const s=JSON.parse(fs.readFileSync(this.file,'utf8'));
        if(s.version!==1||!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.tasks)||!Array.isArray(s.operations)) throw Error();
        const ids=new Set();
        for(const t of s.tasks) {
          if(typeof t.id!=='string'||!t.id||ids.has(t.id)||!Number.isSafeInteger(t.revision)||t.revision<1) throw Error();
          validatePatch({text:t.text,done:t.done,due:t.due,priority:t.priority,notified:t.notified});ids.add(t.id);
        }
        for(const op of s.operations) if(typeof op.id!=='string'||typeof op.hash!=='string'||!op.result) throw Error();
        this.state=s;
      } catch {fail('STORE_CORRUPT','existing task file was not changed');}
    } else {
      const legacy=path.join(directory,'todos.json');
      if(fs.existsSync(legacy)) {
        let list;
        try {list=JSON.parse(fs.readFileSync(legacy,'utf8'));if(!Array.isArray(list))throw Error();}catch{fail('STORE_CORRUPT','legacy todos file was not changed');}
        const ids=new Set();
        this.state.tasks=list.map(t=>{
          if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id))fail('STORE_CORRUPT','legacy task IDs');ids.add(t.id);
          return {id:t.id,createdAt:t.createdAt??Date.now(),doneAt:t.doneAt??null,updatedAt:t.createdAt??Date.now(),revision:1,...validatePatch({text:t.text,done:t.done??false,due:t.due??null,priority:t.priority??0,notified:t.notified??false})};
        });
        try{fs.copyFileSync(legacy,path.join(directory,'todos.legacy-backup.json'),fs.constants.COPYFILE_EXCL);}catch(e){if(e.code!=='EEXIST')throw e;}
        persist(this.file,this.state);
      }
    }
  }
  snapshot() { return clone({revision:this.state.revision,tasks:this.state.tasks}); }
  command(command) {
    if(!command||!['create','update','remove'].includes(command.type))fail('INVALID','unknown command');
    if(typeof command.operationId!=='string'||!command.operationId||command.operationId.length>128)fail('INVALID','operationId required');
    const hash=createHash('sha256').update(JSON.stringify(command)).digest('hex');
    const previous=this.state.operations.find(o=>o.id===command.operationId);
    if(previous){if(previous.hash!==hash)fail('OPERATION_REUSED');return clone(previous.result);}
    const next=clone(this.state);let task;const now=Date.now();
    if(command.type==='create') {
      const input=validatePatch(command.task);if(!input.text)fail('INVALID','text required');
      task={id:randomUUID(),text:input.text,done:false,due:null,priority:0,notified:false,createdAt:now,updatedAt:now,doneAt:null,revision:1,...input};
      if(task.done)task.doneAt=now;
      next.tasks.unshift(task);
    } else {
      task=next.tasks.find(t=>t.id===command.id);if(!task)fail('NOT_FOUND');
      if(command.expectedRevision!==task.revision)fail('CONFLICT','reload the task before changing it');
      if(command.type==='remove')next.tasks=next.tasks.filter(t=>t.id!==task.id);
      else {
        const patch=validatePatch(command.patch);
        if('done' in patch && patch.done!==task.done)task.doneAt=patch.done?now:null;
        if('due' in patch && patch.due!==task.due)task.notified=false;
        Object.assign(task,patch,{revision:task.revision+1,updatedAt:now});
      }
    }
    next.revision++;const result={revision:next.revision,task:clone(task),removed:command.type==='remove'};
    next.operations.push({id:command.operationId,hash,result});
    persist(this.file,next);this.state=next;
    return clone(result);
  }
}
module.exports={TaskStore};
