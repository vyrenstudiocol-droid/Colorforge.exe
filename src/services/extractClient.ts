import type { Palette } from '../core/extract.ts';

export interface ExtractJob {
  promise: Promise<Palette>;
  cancel: () => void;
}

/**
 * Runs extraction in a Web Worker so the UI thread never blocks.
 * A copy of the pixel buffer is transferred to the worker.
 */
export function runExtraction(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  onProgress: (value: number) => void,
): ExtractJob {
  const worker = new Worker(new URL('../workers/extract.worker.ts', import.meta.url));
  let settled = false;

  const promise = new Promise<Palette>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as
        | { type: 'progress'; value: number }
        | { type: 'done'; palette: Palette }
        | { type: 'error'; message: string };
      if (msg.type === 'progress') onProgress(msg.value);
      if (msg.type === 'done') {
        settled = true;
        worker.terminate();
        resolve(msg.palette);
      }
      if (msg.type === 'error') {
        settled = true;
        worker.terminate();
        reject(new Error(msg.message));
      }
    };
    worker.onerror = (event) => {
      settled = true;
      worker.terminate();
      reject(new Error(event.message || 'Error en el procesamiento de la imagen.'));
    };
    // Copy before transferring so the source image can be analyzed again.
    const copy = pixels.slice();
    worker.postMessage({ pixels: copy, width, height }, [copy.buffer]);
  });

  return {
    promise,
    cancel: () => {
      if (!settled) {
        worker.terminate();
        settled = true;
      }
    },
  };
}
