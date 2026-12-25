import { contextBridge, ipcRenderer } from 'electron';

/** Minimal, explicit API exposed to the renderer. No raw ipcRenderer access. */
contextBridge.exposeInMainWorld('colorforge', {
  openImageDialog: () =>
    ipcRenderer.invoke('dialog:openImage') as Promise<{ name: string; bytes: Uint8Array } | null>,
  tiffToPng: (bytes: Uint8Array) =>
    ipcRenderer.invoke('image:tiffToPng', bytes) as Promise<Uint8Array>,
  saveFile: (opts: {
    defaultName: string;
    extension: string;
    label: string;
    data: string;
    encoding: 'utf8' | 'base64';
  }) => ipcRenderer.invoke('file:save', opts) as Promise<string | null>,
  windowControl: (action: 'minimize' | 'maximize' | 'close') =>
    ipcRenderer.send('win:control', action),
  appInfo: () =>
    ipcRenderer.invoke('app:info') as Promise<{ name: string; version: string }>,
});
