// Bridge between the page and the desktop shell (main.js).
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  getClip: () => ipcRenderer.invoke('clip:get'),
  chooseClip: () => ipcRenderer.invoke('clip:choose'),
  setClipFile: (file) => ipcRenderer.invoke('clip:set-path', webUtils.getPathForFile(file)),
  setIgnoreMouse: (ignore) => ipcRenderer.send('mouse:ignore', !!ignore),
  dragStart: () => ipcRenderer.send('drag:start'),
  dragEnd: () => ipcRenderer.send('drag:end'),
  showMenu: () => ipcRenderer.send('menu:show'),
  onCursor: (cb) => ipcRenderer.on('cursor', (_e, p) => cb(p)),
  onCommand: (cb) => ipcRenderer.on('command', (_e, cmd, data) => cb(cmd, data)),
});
