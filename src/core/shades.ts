/** Tonal scales derived from one extracted color. */
import type { RGB, HSL } from './color.ts';
import { hslToRgb, rgbToHex, rgbToHsl, formatRgb, formatHsl } from './color.ts';

export interface Shade {
  id: string;
  label: string;
  hex: string;
  rgb: RGB;
  hsl: HSL;
  rgbText: string;
  hslText: string;
}

export interface ShadeScale {
  /** Lightness progression: dark to light, keeping hue and saturation. */
  lightness: Shade[];
  /** Saturation progression at the base lightness. */
  saturation: Shade[];
}

function makeShade(id: string, label: string, hsl: HSL): Shade {
  const rgb = hslToRgb(hsl);
  const normalized = rgbToHsl(rgb);
  return {
    id,
    label,
    hex: rgbToHex(rgb),
    rgb,
    hsl: normalized,
    rgbText: formatRgb(rgb),
    hslText: formatHsl(normalized),
  };
}

/**
 * Builds 11 lightness steps (dark to light) and 5 saturation steps.
 * The base color is always included in the lightness scale.
 */
export function generateShades(base: RGB): ShadeScale {
  const hsl = rgbToHsl(base);
  const lightSteps = [8, 18, 28, 38, 48, 58, 68, 78, 86, 93, 97];

  const lightness = lightSteps.map((l, i) =>
    makeShade(`l${i}`, `L ${l}%`, { h: hsl.h, s: hsl.s, l }),
  );
  // Insert the exact base color in order.
  const baseShade = makeShade('base', 'Base', hsl);
  const withBase = [...lightness, baseShade].sort((a, b) => a.hsl.l - b.hsl.l);

  const saturation = [0, 25, 50, 75, 100].map((s, i) =>
    makeShade(`s${i}`, `S ${s}%`, { h: hsl.h, s, l: hsl.l }),
  );

  return { lightness: withBase, saturation };
}
