const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {execFileSync}=require('node:child_process');
const {Client}=require('@modelcontextprotocol/sdk/client/index.js');const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
const cli=path.resolve(__dirname,'../bin/desktodo.cjs');
test('installed-style CLI and a real MCP client work without Electron and share a profile',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desktodo-tools-'));const run=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,'--data-dir',dir,...args],{encoding:'utf8'}));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const a=run('create','A task from the CLI');assert.equal(a.task.text,'A task from the CLI');
 const client=new Client({name:'desktodo-test',version:'1.0.0'});
 await client.connect(new StdioClientTransport({command:process.execPath,args:[cli,'--data-dir',dir,'mcp'],stderr:'pipe'}));
 try{
  const {tools}=await client.listTools();assert.ok(tools.some(t=>t.name==='todo_create'));
  assert.ok(tools.some(t=>t.name==='todo_open' && t._meta?.ui?.resourceUri==='ui://desktodo/panel.html'));
  const resource=await client.readResource({uri:'ui://desktodo/panel.html'});
  assert.equal(resource.contents[0].mimeType,'text/html;profile=mcp-app');
  const first=await client.callTool({name:'todo_list',arguments:{}});const state=JSON.parse(first.content[0].text);assert.equal(state.tasks[0].id,a.task.id);
  const result=await client.callTool({name:'todo_update',arguments:{id:a.task.id,expectedRevision:1,operationId:'mcp-done',patch:{done:true}}});assert.equal(result.isError,undefined);
  assert.equal(run('list').tasks[0].done,true);
  const conflict=await client.callTool({name:'todo_update',arguments:{id:a.task.id,expectedRevision:1,operationId:'mcp-stale',patch:{text:'stale'}}});assert.equal(conflict.isError,true);assert.match(conflict.content[0].text,/CONFLICT/);
 }finally{await client.close();}
 assert.equal(run('list').tasks.length,1);
});
