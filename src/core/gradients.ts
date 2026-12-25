/** CSS gradient generation from extracted palette colors. */
export type GradientKind = 'linear' | 'radial';
export type GradientType = 'two' | 'three' | 'multi';

export interface Gradient {
  id: string;
  kind: GradientKind;
  type: GradientType;
  /** Angle in degrees for linear gradients. Undefined for radial. */
  angle?: number;
  stops: string[];
  css: string;
}

export const GRADIENT_ANGLES = [90, 135, 45, 180] as const;

function buildCss(kind: GradientKind, stops: string[], angle?: number): string {
  const step = 100 / (stops.length - 1);
  const parts = stops.map((hex, i) => `${hex} ${Math.round(i * step)}%`).join(', ');
  return kind === 'linear'
    ? `linear-gradient(${angle}deg, ${parts})`
    : `radial-gradient(circle, ${parts})`;
}

/**
 * Generates gradient combinations from palette colors (ordered by relevance).
 * anchorHex, when given, is forced as the first stop of every combination
 * so users can build gradients from a color they picked.
 * Returns the full deterministic list; the UI paginates with "Ver más".
 */
export function generateGradients(
  colors: { hex: string }[],
  anchorHex?: string,
  limit = 48,
): Gradient[] {
  let hexes = colors.map((c) => c.hex);
  if (anchorHex) {
    const a = anchorHex.toUpperCase();
    hexes = [a, ...hexes.filter((h) => h !== a)];
  }
  hexes = [...new Set(hexes)];
  if (hexes.length < 2) return [];

  const out: Gradient[] = [];
  const push = (g: Omit<Gradient, 'id' | 'css'>) => {
    out.push({ ...g, id: `g${out.length}`, css: buildCss(g.kind, g.stops, g.angle) });
  };

  // Two-color pairs, linear, rotating angles.
  for (let i = 0; i < hexes.length; i++) {
    for (let j = i + 1; j < hexes.length; j++) {
      const angle = GRADIENT_ANGLES[out.length % GRADIENT_ANGLES.length];
      push({ kind: 'linear', type: 'two', angle, stops: [hexes[i], hexes[j]] });
    }
  }
  // Three-color triples, linear.
  for (let i = 0; i + 2 < hexes.length; i++) {
    const angle = GRADIENT_ANGLES[out.length % GRADIENT_ANGLES.length];
    push({ kind: 'linear', type: 'three', angle, stops: [hexes[i], hexes[i + 1], hexes[i + 2]] });
  }
  // Multicolor, linear with all colors (max 6 stops).
  if (hexes.length >= 4) {
    push({ kind: 'linear', type: 'multi', angle: 90, stops: hexes.slice(0, 6) });
  }
  // Radial variants of the first pairs and triples.
  for (let i = 0; i + 1 < hexes.length && out.length < limit; i += 2) {
    push({ kind: 'radial', type: 'two', stops: [hexes[i], hexes[i + 1]] });
  }
  if (hexes.length >= 3) {
    push({ kind: 'radial', type: 'three', stops: hexes.slice(0, 3) });
  }
  return out.slice(0, limit);
}

