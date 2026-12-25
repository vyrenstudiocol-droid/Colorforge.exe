export {};

declare global {
  interface Window {
    colorforge: {
      openImageDialog: () => Promise<{ name: string; bytes: Uint8Array } | null>;
      tiffToPng: (bytes: Uint8Array) => Promise<Uint8Array>;
      saveFile: (opts: {
        defaultName: string;
        extension: string;
        label: string;
        data: string;
        encoding: 'utf8' | 'base64';
      }) => Promise<string | null>;
      windowControl: (action: 'minimize' | 'maximize' | 'close') => void;
      appInfo: () => Promise<{ name: string; version: string }>;
    };
  }
}
