const {McpServer}=require('@modelcontextprotocol/sdk/server/mcp.js');
const {StdioServerTransport}=require('@modelcontextprotocol/sdk/server/stdio.js');
const {z}=require('zod');const {connect}=require('../service/runtime.cjs');
const fs=require('node:fs');const path=require('node:path');
async function startMcp(directory){
 const client=await connect(directory);const server=new McpServer({name:'desktodo',version:'3.2.0-alpha.1'});
 const fields={text:z.string().trim().min(1).max(10000).optional(),due:z.number().int().nonnegative().nullable().optional(),priority:z.number().int().min(0).max(3).optional(),done:z.boolean().optional(),notified:z.boolean().optional()};
 const operationId=z.string().min(1).max(128).describe('Unique request key. Reuse the SAME key and arguments if retrying an uncertain result.');
 const id=z.string().min(1);const expectedRevision=z.number().int().positive().describe('Revision returned by the latest read. A stale revision returns CONFLICT.');
 const reply=async operation=>{try{const result=await operation();return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};}catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}};
 server.registerTool('todo_list',{description:'Read the shared DeskTodo task list. Does not execute any task.',inputSchema:{},annotations:{readOnlyHint:true}},()=>reply(()=>client.request({type:'snapshot'})));
 server.registerTool('todo_get',{description:'Read one task and its current revision.',inputSchema:{id},annotations:{readOnlyHint:true}},({id})=>reply(async()=>{const task=(await client.request({type:'snapshot'})).tasks.find(t=>t.id===id);if(!task)throw Error('NOT_FOUND');return {task};}));
 server.registerTool('todo_create',{description:'Record a todo. Recording does not authorize execution.',inputSchema:{operationId,text:z.string().trim().min(1).max(10000),due:fields.due,priority:fields.priority}},args=>reply(()=>{const {operationId,...task}=args;return client.request({type:'create',operationId,task});}));
 server.registerTool('todo_update',{description:'Edit a task or mark it complete within the user request. Read its revision first.',inputSchema:{id,expectedRevision,operationId,patch:z.object(fields).strict()}},args=>reply(()=>client.request({type:'update',...args})));
 server.registerTool('todo_remove',{description:'Remove a specific task requested by the user.',inputSchema:{id,expectedRevision,operationId},annotations:{destructiveHint:true}},args=>reply(()=>client.request({type:'remove',...args})));
 const {registerAppTool,registerAppResource,RESOURCE_MIME_TYPE}=await import('@modelcontextprotocol/ext-apps/server');
 const resourceUri='ui://desktodo/panel.html';
 registerAppTool(server,'todo_open',{title:'Open DeskTodo',description:'Open the shared todo panel inside a host that supports MCP Apps.',inputSchema:{},annotations:{readOnlyHint:true},_meta:{ui:{resourceUri}}},()=>reply(()=>client.request({type:'snapshot'})));
 registerAppResource(server,'DeskTodo panel',resourceUri,{mimeType:RESOURCE_MIME_TYPE},async()=>({contents:[{uri:resourceUri,mimeType:RESOURCE_MIME_TYPE,text:fs.readFileSync(path.join(__dirname,'../host/panel.html'),'utf8'),_meta:{ui:{prefersBorder:false}}}]}));
 const transport=new StdioServerTransport();let closed=false;
 const shutdown=async()=>{if(closed)return;closed=true;await client.close();};
 server.server.onclose=shutdown;process.stdin.once('end',()=>{server.close().finally(shutdown);});
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{server.close().finally(shutdown);});
 await server.connect(transport);return {server,client};
}
module.exports={startMcp};
