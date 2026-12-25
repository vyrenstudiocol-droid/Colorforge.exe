import { extractPalette } from '../core/extract.ts';
import type { Palette } from '../core/extract.ts';

interface ExtractRequest {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  clusterCount?: number;
}

type WorkerMessage =
  | { type: 'progress'; value: number }
  | { type: 'done'; palette: Palette }
  | { type: 'error'; message: string };

const ctx = self as unknown as {
  postMessage: (msg: WorkerMessage) => void;
  onmessage: ((event: MessageEvent<ExtractRequest>) => void) | null;
};

ctx.onmessage = (event) => {
  const { pixels, width, height, clusterCount } = event.data;
  try {
    const palette = extractPalette(pixels, width, height, {
      clusterCount,
      onProgress: (value) => ctx.postMessage({ type: 'progress', value }),
    });
    ctx.postMessage({ type: 'done', palette });
  } catch (err) {
    ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
