const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktopTerminal', {
  write: (text) => ipcRenderer.send('terminal:input', 'write', text),
  resize: (cols, rows) =>
    ipcRenderer.send('terminal:input', 'resize', cols, rows),
  listen: (receive) => {
    ipcRenderer.on('terminal:output', (_event, type, value) => {
      receive(type, value, () =>
        ipcRenderer.send('terminal:input', 'ack', value?.length)
      );
    });
    ipcRenderer.send('terminal:initialized');
  },
});
