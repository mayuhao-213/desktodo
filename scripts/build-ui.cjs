const fs=require('node:fs');const path=require('node:path');const esbuild=require('esbuild');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const bundle=await esbuild.build({entryPoints:[path.join(root,'src/host/mcp-app.js')],bundle:true,write:false,format:'iife',target:'es2022',minify:true,legalComments:'inline'});
 const escapeScript=text=>text.replace(/<\/script/gi,'<\\/script');
 let html=fs.readFileSync(path.join(root,'src/renderer/index.html'),'utf8');
 html=html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]+>/,'');
 const css=fs.readFileSync(path.join(root,'src/renderer/styles.css'),'utf8')+'\nbody[data-host="mcp"]{height:600px;min-width:300px;}[hidden]{display:none!important;}';
 html=html.replace('<link rel="stylesheet" href="styles.css" />',()=>'<style>'+css+'</style>');
 html=html.replace('<script src="renderer.js"></script>',()=>'<script>'+escapeScript(bundle.outputFiles[0].text)+'</script>\n<script>'+escapeScript(fs.readFileSync(path.join(root,'src/renderer/renderer.js'),'utf8'))+'</script>');
 fs.writeFileSync(path.join(root,'src/host/panel.html'),html);
 console.log('Built self-contained MCP Apps panel from the shared desktop UI.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
