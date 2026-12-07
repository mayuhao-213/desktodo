const path=require('node:path');const os=require('node:os');
function profileDirectory(override=process.env.DESKTODO_USER_DATA) {
 if(override){if(!path.isAbsolute(override))throw Error('DESKTODO_USER_DATA must be an absolute path');return override;}
 const base=process.platform==='darwin'?path.join(os.homedir(),'Library','Application Support'):process.platform==='win32'?(process.env.APPDATA||path.join(os.homedir(),'AppData','Roaming')):(process.env.XDG_CONFIG_HOME||path.join(os.homedir(),'.config'));
 return path.join(base,'DeskTodo');
}
module.exports={profileDirectory};
