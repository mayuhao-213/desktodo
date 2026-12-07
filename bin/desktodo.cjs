#!/usr/bin/env node
const path=require('node:path');const {randomUUID}=require('node:crypto');
const {profileDirectory}=require('../src/core/profile.cjs');const {connect}=require('../src/service/runtime.cjs');
async function main(){
 const args=process.argv.slice(2);const option=args.indexOf('--data-dir');let directory;
 if(option>=0){directory=args[option+1];if(!directory)throw Error('--data-dir requires an absolute path');args.splice(option,2);}
 directory=profileDirectory(directory);const action=args.shift()||'help';
 if(action==='help'){console.log('DeskTodo\n  desktodo [--data-dir ABSOLUTE_PATH] list|create TEXT|update JSON|remove JSON|serve|mcp|config\n  update/remove JSON require id, expectedRevision and optional operationId.\n  serve keeps the shared local service running; mcp works without Electron.');return;}
 if(action==='config'){console.log(JSON.stringify({mcpServers:{desktodo:{command:process.execPath,args:[path.resolve(__filename),'--data-dir',directory,'mcp']}}},null,2));return;}
 if(action==='mcp'){await require('../src/mcp/server.cjs').startMcp(directory);return;}
 if(!['list','create','update','remove','serve'].includes(action))throw Error('Unknown command: '+action);
 const client=await connect(directory);
 if(action==='serve'){console.error('DeskTodo local service ready');for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>client.close());return;}
 try{
  let command={type:'snapshot'};
  if(action==='create')command={type:'create',operationId:randomUUID(),task:{text:args.join(' ')}};
  if(action==='update'||action==='remove'){const input=JSON.parse(args.join(' '));command={...input,type:action,operationId:input.operationId||randomUUID()};}
  console.log(JSON.stringify(await client.request(command),null,2));
 }finally{await client.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
