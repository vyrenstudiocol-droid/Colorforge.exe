/**
 * Real color extraction from pixel data.
 *
 * Pipeline:
 *  1. Sample pixels (stride-based, skipping transparent ones).
 *  2. Quantize into a 5-bit-per-channel histogram (32 768 bins) to keep
 *     memory and CPU bounded for very large images.
 *  3. Run weighted k-means++ on the occupied bins (seeded, deterministic).
 *  4. Merge near-duplicate clusters.
 *  5. Assign roles: dominant, secondary, accent, neutral.
 *
 * Percentages are the share of sampled, opaque pixels that fall into each cluster.
 */
import type { RGB, HSL } from './color.ts';
import { rgbToHex, rgbToHsl, distanceSq, clampByte } from './color.ts';

export type ColorRole = 'dominant' | 'secondary' | 'accent' | 'neutral';

export interface ExtractedColor {
  id: string;
  rgb: RGB;
  hex: string;
  hsl: HSL;
  /** Share of the sampled image, 0-100, rounded to one decimal. */
  percent: number;
  /** Roles this color plays. Empty array for plain palette colors. */
  roles: ColorRole[];
}

export interface Palette {
  /** All extracted colors, sorted by percent descending. */
  colors: ExtractedColor[];
  dominant?: ExtractedColor;
  secondary?: ExtractedColor;
  accent?: ExtractedColor;
  neutral?: ExtractedColor;
  sampledPixels: number;
}

export interface ExtractOptions {
  /** Target number of clusters before merging. Default 12. */
  clusterCount?: number;
  /** Maximum pixels sampled from the image. Default 150 000. */
  maxSamples?: number;
  /** Saturation (0-100) below which a color counts as neutral. Default 12. */
  neutralSaturation?: number;
  /** Seed for k-means++ so results are reproducible. Default 42. */
  seed?: number;
  /** Progress callback, value 0-1. */
  onProgress?: (value: number) => void;
}

interface Bin { r: number; g: number; b: number; count: number }
interface Cluster { r: number; g: number; b: number; count: number }

/** Small deterministic PRNG (mulberry32). */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds a 5-bit histogram from RGBA data, skipping transparent pixels. */
export function buildHistogram(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  maxSamples: number,
): { bins: Bin[]; sampled: number } {
  const total = width * height;
  const stride = Math.max(1, Math.floor(Math.sqrt(total / maxSamples)));
  const sumR = new Float64Array(32768);
  const sumG = new Float64Array(32768);
  const sumB = new Float64Array(32768);
  const counts = new Uint32Array(32768);
  let sampled = 0;

  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      sumR[key] += r;
      sumG[key] += g;
      sumB[key] += b;
      counts[key] += 1;
      sampled += 1;
    }
  }

  const bins: Bin[] = [];
  for (let k = 0; k < 32768; k++) {
    const c = counts[k];
    if (c === 0) continue;
    bins.push({ r: sumR[k] / c, g: sumG[k] / c, b: sumB[k] / c, count: c });
  }
  return { bins, sampled };
}

/** Weighted k-means++ over histogram bins. */
export function kMeans(bins: Bin[], k: number, seed: number, onIter?: (p: number) => void): Cluster[] {
  if (bins.length <= k) {
    return bins.map((b) => ({ ...b }));
  }
  const rng = createRng(seed);

  // k-means++ seeding, weighted by count * squared distance.
  const centers: Cluster[] = [];
  const totalWeight = bins.reduce((s, b) => s + b.count, 0);
  let pick = rng() * totalWeight;
  let first = bins[0];
  for (const b of bins) {
    pick -= b.count;
    if (pick <= 0) { first = b; break; }
  }
  centers.push({ ...first, count: 0 });

  const minDist = new Float64Array(bins.length).fill(Infinity);
  while (centers.length < k) {
    const last = centers[centers.length - 1];
    let sum = 0;
    for (let i = 0; i < bins.length; i++) {
      const d = distanceSq(bins[i], last) * bins[i].count;
      if (d < minDist[i]) minDist[i] = d;
      sum += minDist[i];
    }
    if (sum === 0) break;
    let target = rng() * sum;
    let chosen = bins.length - 1;
    for (let i = 0; i < bins.length; i++) {
      target -= minDist[i];
      if (target <= 0) { chosen = i; break; }
    }
    centers.push({ ...bins[chosen], count: 0 });
  }

  // Lloyd iterations.
  const maxIter = 20;
  for (let iter = 0; iter < maxIter; iter++) {
    const acc = centers.map(() => ({ r: 0, g: 0, b: 0, count: 0 }));
    for (const bin of bins) {
      let best = 0, bestD = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = distanceSq(bin, centers[c]);
        if (d < bestD) { bestD = d; best = c; }
      }
      const a = acc[best];
      a.r += bin.r * bin.count;
      a.g += bin.g * bin.count;
      a.b += bin.b * bin.count;
      a.count += bin.count;
    }
    let moved = 0;
    for (let c = 0; c < centers.length; c++) {
      const a = acc[c];
      if (a.count === 0) continue;
      const nr = a.r / a.count, ng = a.g / a.count, nb = a.b / a.count;
      moved += Math.abs(nr - centers[c].r) + Math.abs(ng - centers[c].g) + Math.abs(nb - centers[c].b);
      centers[c] = { r: nr, g: ng, b: nb, count: a.count };
    }
    onIter?.((iter + 1) / maxIter);
    if (moved < 0.5) break;
  }
  return centers.filter((c) => c.count > 0);
}

/** Merges clusters whose colors are visually almost identical. */
function mergeClose(clusters: Cluster[], threshold: number): Cluster[] {
  const sorted = [...clusters].sort((a, b) => b.count - a.count);
  const result: Cluster[] = [];
  for (const c of sorted) {
    const target = result.find((r) => distanceSq(r, c) < threshold * threshold);
    if (target) {
      const total = target.count + c.count;
      target.r = (target.r * target.count + c.r * c.count) / total;
      target.g = (target.g * target.count + c.g * c.count) / total;
      target.b = (target.b * target.count + c.b * c.count) / total;
      target.count = total;
    } else {
      result.push({ ...c });
    }
  }
  return result;
}

/** Main entry point. Works on RGBA data as returned by canvas getImageData. */
export function extractPalette(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: ExtractOptions = {},
): Palette {
  const {
    clusterCount = 12,
    maxSamples = 150_000,
    neutralSaturation = 12,
    seed = 42,
    onProgress,
  } = options;

  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    throw new Error('Datos de imagen no válidos');
  }

  const { bins, sampled } = buildHistogram(data, width, height, maxSamples);
  onProgress?.(0.3);

  if (sampled === 0) {
    return { colors: [], sampledPixels: 0 };
  }

  const clusters = kMeans(bins, clusterCount, seed, (p) => onProgress?.(0.3 + p * 0.6));
  const merged = mergeClose(clusters, 24);
  const totalCount = merged.reduce((s, c) => s + c.count, 0);

  const colors: ExtractedColor[] = merged
    .map((c, i) => {
      const rgb: RGB = { r: clampByte(c.r), g: clampByte(c.g), b: clampByte(c.b) };
      return {
        id: `c${i}`,
        rgb,
        hex: rgbToHex(rgb),
        hsl: rgbToHsl(rgb),
        percent: Math.round((c.count / totalCount) * 1000) / 10,
        roles: [] as ColorRole[],
      };
    })
    .sort((a, b) => b.percent - a.percent);

  // Role assignment.
  // A color is neutral when its HSL saturation is low, or when its RGB chroma
  // (max minus min channel) is tiny. Chroma catches near-black and near-white
  // colors where HSL saturation is unreliable.
  const isNeutral = (c: ExtractedColor) => {
    const chroma = Math.max(c.rgb.r, c.rgb.g, c.rgb.b) - Math.min(c.rgb.r, c.rgb.g, c.rgb.b);
    return c.hsl.s < neutralSaturation || chroma <= 10;
  };
  const used = new Set<string>();
  const take = (c: ExtractedColor | undefined, role: ColorRole) => {
    if (!c) return undefined;
    used.add(c.id);
    c.roles.push(role);
    return c;
  };

  const dominant = take(colors[0], 'dominant');

  const remaining = () => colors.filter((c) => !used.has(c.id));
  const secondary = take(remaining().find((c) => !isNeutral(c)), 'secondary');

  // Accent: the most saturated remaining chromatic color with mid-to-high lightness.
  const accentCandidates = remaining()
    .filter((c) => !isNeutral(c))
    .sort((a, b) => b.hsl.s * (1 - Math.abs(b.hsl.l - 55) / 100) - a.hsl.s * (1 - Math.abs(a.hsl.l - 55) / 100));
  const accent = take(accentCandidates[0], 'accent');

  // Neutral: prefer an unused achromatic cluster. If the image is mostly neutral,
  // the dominant color can also carry the neutral role.
  const neutralColor = remaining().find(isNeutral) ?? colors.find(isNeutral);
  let neutral: ExtractedColor | undefined;
  if (neutralColor) {
    if (!neutralColor.roles.includes('neutral')) neutralColor.roles.push('neutral');
    neutral = neutralColor;
  }

  return { colors, dominant, secondary, accent, neutral, sampledPixels: sampled };
}
