import { app, BrowserWindow, ipcMain, dialog, protocol, net } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

/*
 * The renderer is served through a privileged app:// scheme instead of file://.
 * Chromium blocks ES module scripts loaded from file://, and the Vite build
 * emits module scripts. A custom scheme avoids that and keeps module workers working.
 */
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const DIST_DIR = path.join(__dirname, '..', 'dist');

const MAX_IMAGE_BYTES = 250 * 1024 * 1024;
const IS_DEV = process.env.COLORFORGE_DEV === '1';
let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1080,
    minHeight: 700,
    frame: false,
    backgroundColor: '#07060c',
    title: 'ColorForge',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (IS_DEV) {
    void mainWindow.loadURL('http://localhost:5173');
  } else {
    void mainWindow.loadURL('app://colorforge/index.html');
  }
  mainWindow.on('closed', () => { mainWindow = null; });
}

/** Opens a native image picker and returns the raw bytes. */
ipcMain.handle('dialog:openImage', async () => {
  if (!mainWindow) return null;
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tif', 'tiff'] }],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  const filePath = res.filePaths[0];
  const stat = await fs.stat(filePath);
  if (stat.size > MAX_IMAGE_BYTES) {
    throw new Error('La imagen supera el límite de 250 MB.');
  }
  const buf = await fs.readFile(filePath);
  return { name: path.basename(filePath), bytes: new Uint8Array(buf) };
});

/** Converts TIFF (not decodable by Chromium) to PNG using Sharp. */
ipcMain.handle('image:tiffToPng', async (_event, bytes: Uint8Array) => {
  const png = await sharp(Buffer.from(bytes))
    .rotate()
    .toColorspace('srgb')
    .png()
    .toBuffer();
  return new Uint8Array(png);
});

/** Saves text or base64 content through a native save dialog. */
ipcMain.handle('file:save', async (_event, opts: {
  defaultName: string;
  extension: string;
  label: string;
  data: string;
  encoding: 'utf8' | 'base64';
}) => {
  if (!mainWindow) return null;
  const res = await dialog.showSaveDialog(mainWindow, {
    defaultPath: opts.defaultName,
    filters: [{ name: opts.label, extensions: [opts.extension] }],
  });
  if (res.canceled || !res.filePath) return null;
  await fs.writeFile(res.filePath, Buffer.from(opts.data, opts.encoding));
  return res.filePath;
});

ipcMain.on('win:control', (_event, action: 'minimize' | 'maximize' | 'close') => {
  if (!mainWindow) return;
  if (action === 'minimize') mainWindow.minimize();
  if (action === 'maximize') {
    mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
  }
  if (action === 'close') mainWindow.close();
});

ipcMain.handle('app:info', () => ({ name: app.getName(), version: app.getVersion() }));

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.normalize(path.join(DIST_DIR, rel));
    if (!filePath.startsWith(DIST_DIR)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
