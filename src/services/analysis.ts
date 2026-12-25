import type { Palette } from '../core/extract.ts';
import { generateShades, type ShadeScale } from '../core/shades.ts';
import { generateGradients, type Gradient } from '../core/gradients.ts';

export interface AnalysisResult {
  palette: Palette;
  /** Tonal scales keyed by extracted color id. */
  shades: Record<string, ShadeScale>;
  gradients: Gradient[];
  anchorHex?: string;
}

/** Derives tonal scales and gradients from an extracted palette. */
export function buildAnalysis(palette: Palette, anchorHex?: string): AnalysisResult {
  const shades: Record<string, ShadeScale> = {};
  for (const color of palette.colors) {
    shades[color.id] = generateShades(color.rgb);
  }
  const gradients = generateGradients(palette.colors, anchorHex);
  return { palette, shades, gradients, anchorHex };
}

/** Builds a gradient list anchored on a specific color (used from the color detail view). */
export function anchoredGradients(palette: Palette, hex: string): Gradient[] {
  return generateGradients(palette.colors, hex.toUpperCase());
}

