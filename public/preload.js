import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('electron', {
  // You can add IPC methods here if needed
  // Example: invoke: (channel, args) => ipcRenderer.invoke(channel, args)
});
