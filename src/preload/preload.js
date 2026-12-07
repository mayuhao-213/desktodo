const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('todoAPI', {
  // 数据
  load: async () => (await ipcRenderer.invoke('todos:snapshot')).tasks,
  snapshot: () => ipcRenderer.invoke('todos:snapshot'),
  command: (command) => ipcRenderer.invoke('todos:command', command),
  onChange: (cb) => {
    const listener = (_event, snapshot) => cb(snapshot);
    ipcRenderer.on('todos:changed', listener);
    return () => ipcRenderer.removeListener('todos:changed', listener);
  },
  // 面板
  setPin: (pinned) => ipcRenderer.invoke('window:setPin', pinned),
  hidePanel: () => ipcRenderer.send('panel:hide'),
  // 悬浮球
  togglePanel: () => ipcRenderer.send('panel:toggle'),
  dragStart: () => ipcRenderer.send('widget:dragStart'),
  dragEnd: () => ipcRenderer.send('widget:dragEnd'),
  onSummary: (cb) => ipcRenderer.on('summary:update', (_e, s) => cb(s))
});
