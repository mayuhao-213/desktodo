const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=path.join(root,'dist-plugin');
 fs.mkdirSync(path.join(out,'bin'),{recursive:true});fs.mkdirSync(path.join(out,'host'),{recursive:true});
 const result=await esbuild.build({entryPoints:[path.join(root,'bin/desktodo.cjs')],outfile:path.join(out,'bin/desktodo.cjs'),bundle:true,platform:'node',format:'cjs',target:'node20',minify:true,metafile:true,legalComments:'inline'});
 fs.chmodSync(path.join(out,'bin/desktodo.cjs'),0o755);
 // The bundled server's __dirname is bin/, so its relative UI resource resolves here.
 fs.copyFileSync(path.join(root,'src/host/panel.html'),path.join(out,'host/panel.html'));
 for(const name of ['plugin.json','mcp.json','LICENSE','README.md','ASSETS.md'])fs.copyFileSync(path.join(root,name),path.join(out,name));
 fs.cpSync(path.join(root,'docs'),path.join(out,'docs'),{recursive:true});
 fs.cpSync(path.join(root,'skills'),path.join(out,'skills'),{recursive:true});
 const packages=new Set();
 for(const input of Object.keys(result.metafile.inputs)){
  const matches=[...input.matchAll(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/g)];
  const match=matches.at(-1);
  if(match)packages.add(input.slice(0,match.index+match[0].length));
 }
 const notices=[];
 for(const name of [...packages].sort()){
  const dir=path.resolve(root,name),meta=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
  const license=fs.readdirSync(dir).find(f=>/^licen[cs]e(?:\.(?:md|txt))?$/i.test(f));
  if(!license)throw Error('Review missing license text for '+name);
  notices.push(`${meta.name} ${meta.version} (${meta.license})\n${fs.readFileSync(path.join(dir,license),'utf8')}`);
 }
 fs.writeFileSync(path.join(out,'THIRD-PARTY-NOTICES.txt'),notices.join('\n\n---\n\n'));
 console.log(JSON.stringify({plugin:out,bundledPackages:[...packages].sort(),runtime:'Node.js >=20; no npm installation or Electron required'}));
})().catch(e=>{console.error(e);process.exitCode=1;});
