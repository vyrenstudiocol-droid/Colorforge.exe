/**
 * Decodes an image and produces a bounded RGBA buffer for analysis.
 * Large images are downscaled so analysis stays fast; percentages are unaffected
 * because they are computed from the sampled proportions.
 */

export type ImageFormat = 'auto' | 'jpeg' | 'png' | 'webp' | 'bmp' | 'tiff';
export type DetectedFormat = Exclude<ImageFormat, 'auto'>;

export const FORMAT_OPTIONS: { value: ImageFormat; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'jpeg', label: 'JPG / JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WEBP' },
  { value: 'bmp', label: 'BMP' },
  { value: 'tiff', label: 'TIFF' },
];

export interface LoadedImage {
  name: string;
  format: DetectedFormat;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  previewUrl: string;
  pixels: Uint8ClampedArray;
}

/** Identifies the format from file signatures, not from the extension. */
export function detectFormat(bytes: Uint8Array): DetectedFormat | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) return 'bmp';
  if (b.length >= 4 && ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0x00) ||
      (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a))) return 'tiff';
  return null;
}

const MIME: Record<DetectedFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
};

export const SUPPORTED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tif', 'tiff'];

export async function loadImage(
  name: string,
  bytes: Uint8Array,
  selected: ImageFormat,
  maxSide = 1600,
): Promise<LoadedImage> {
  const format = detectFormat(bytes);
  if (!format) {
    throw new Error('El archivo no es una imagen compatible (JPG, PNG, WEBP, BMP o TIFF).');
  }
  if (selected !== 'auto' && selected !== format) {
    throw new Error(
      `El archivo es ${format.toUpperCase()}, pero el formato seleccionado es ${selected.toUpperCase()}.`,
    );
  }

  let decodeBytes: Uint8Array = bytes;
  let mime = MIME[format];
  if (format === 'tiff') {
    // Chromium cannot decode TIFF. The main process converts it with Sharp.
    decodeBytes = await window.colorforge.tiffToPng(bytes);
    mime = 'image/png';
  }

  const blob = new Blob([decodeBytes as BlobPart], { type: mime });
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const originalWidth = bitmap.width;
  const originalHeight = bitmap.height;

  const scale = Math.min(1, maxSide / Math.max(originalWidth, originalHeight));
  const width = Math.max(1, Math.round(originalWidth * scale));
  const height = Math.max(1, Math.round(originalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No se pudo crear el contexto de imagen.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const pixels = ctx.getImageData(0, 0, width, height).data;

  return {
    name,
    format,
    originalWidth,
    originalHeight,
    width,
    height,
    previewUrl: URL.createObjectURL(blob),
    pixels,
  };
}
