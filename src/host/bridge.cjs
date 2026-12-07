const path=require('node:path');
/** Host owns the page lifecycle and its renderer isolation. Pass a connected runtime client. */
function createHostBridge(client,controls={}){
 return {
  snapshot:()=>client.request({type:'snapshot'}),
  load:async()=>(await client.request({type:'snapshot'})).tasks,
  command:command=>client.request(command),
  onChange:callback=>client.subscribe(callback),
  setPin:controls.setPin||(()=>{}),
  hidePanel:controls.hidePanel||(()=>{})
 };
}
module.exports={createHostBridge,panelPath:path.resolve(__dirname,'../renderer/index.html')};
