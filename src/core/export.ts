/** Serializers for palette data: clipboard text, JSON, CSS, SVG, ASE. */
import type { Palette, ExtractedColor } from './extract.ts';
import type { ShadeScale } from './shades.ts';
import type { Gradient } from './gradients.ts';

export interface ExportBundle {
  palette: Palette;
  shades: Record<string, ShadeScale>;
  gradients: Gradient[];
  sourceName?: string;
}

const ROLE_LABELS: Record<string, string> = {
  dominant: 'Dominante',
  secondary: 'Secundario',
  accent: 'Acento',
  neutral: 'Neutro',
};

/** Structured plain text for the clipboard ("Copiar Todo"). */
export function toClipboardText(b: ExportBundle): string {
  const lines: string[] = [];
  lines.push('ColorForge - Paleta extraída');
  if (b.sourceName) lines.push(`Imagen: ${b.sourceName}`);
  lines.push(`Píxeles analizados: ${b.palette.sampledPixels}`);
  lines.push('');
  lines.push('== Colores principales ==');
  for (const c of b.palette.colors) {
    const roles = c.roles.map((r) => ROLE_LABELS[r]).join(', ') || 'Paleta';
    lines.push(`- ${roles}: ${c.hex} | RGB ${c.rgb.r}, ${c.rgb.g}, ${c.rgb.b} | HSL ${c.hsl.h}, ${c.hsl.s}%, ${c.hsl.l}% | ${c.percent}%`);
  }
  lines.push('');
  lines.push('== Tonalidades ==');
  for (const c of b.palette.colors) {
    const scale = b.shades[c.id];
    if (!scale) continue;
    lines.push(`[${c.hex}]`);
    for (const s of scale.lightness) {
      lines.push(`  ${s.label}: ${s.hex} | ${s.rgbText} | ${s.hslText}`);
    }
  }
  lines.push('');
  lines.push('== Degradados ==');
  b.gradients.forEach((g, i) => lines.push(`${i + 1}. ${g.css}`));
  return lines.join('\n');
}

export function toJson(b: ExportBundle): string {
  return JSON.stringify({
    generator: 'ColorForge',
    source: b.sourceName ?? null,
    sampledPixels: b.palette.sampledPixels,
    colors: b.palette.colors.map((c) => ({
      hex: c.hex, rgb: c.rgb, hsl: c.hsl, percent: c.percent, roles: c.roles,
    })),
    shades: Object.fromEntries(
      Object.entries(b.shades).map(([id, scale]) => [
        id,
        scale.lightness.map((s) => ({ label: s.label, hex: s.hex, rgb: s.rgb, hsl: s.hsl })),
      ]),
    ),
    gradients: b.gradients.map((g) => ({ kind: g.kind, type: g.type, angle: g.angle ?? null, stops: g.stops, css: g.css })),
  }, null, 2);
}

export function toCss(b: ExportBundle): string {
  const lines: string[] = [':root {'];
  b.palette.colors.forEach((c, i) => {
    lines.push(`  --color-${i + 1}: ${c.hex};`);
  });
  b.gradients.forEach((g, i) => lines.push(`  --gradient-${i + 1}: ${g.css};`));
  lines.push('}');
  return lines.join('\n');
}

/** SVG with one swatch per color, labeled with its HEX. */
export function toSvg(colors: ExtractedColor[]): string {
  const size = 120, gap = 0, h = 160;
  const w = colors.length * size;
  const rects = colors.map((c, i) => {
    const x = i * size + gap;
    const textColor = c.hsl.l > 60 ? '#000000' : '#FFFFFF';
    return `<rect x="${x}" y="0" width="${size}" height="${h}" fill="${c.hex}"/>` +
      `<text x="${x + size / 2}" y="${h - 14}" font-family="Arial, sans-serif" font-size="13" text-anchor="middle" fill="${textColor}">${c.hex}</text>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${rects}</svg>`;
}

/**
 * Adobe Swatch Exchange (ASE) binary file, version 1.0.
 * Each color is a global RGB entry with a name. Big-endian throughout.
 */
export function toAse(colors: ExtractedColor[]): Uint8Array {
  const bytes: number[] = [];
  const u16 = (v: number) => bytes.push((v >>> 8) & 0xff, v & 0xff);
  const u32 = (v: number) => bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  const f32 = (v: number) => {
    const dv = new DataView(new ArrayBuffer(4));
    dv.setFloat32(0, v, false);
    for (let i = 0; i < 4; i++) bytes.push(dv.getUint8(i));
  };

  // Header: "ASEF", version 1.0, block count.
  bytes.push(0x41, 0x53, 0x45, 0x46);
  u16(1); u16(0);
  u32(colors.length);

  for (const c of colors) {
    const name = c.hex;
    const body: number[] = [];
    const bodyU16 = (v: number) => body.push((v >>> 8) & 0xff, v & 0xff);
    // Name length includes the terminating null, then UTF-16BE characters.
    bodyU16(name.length + 1);
    for (let i = 0; i < name.length; i++) bodyU16(name.charCodeAt(i));
    bodyU16(0);
    // Color model "RGB ".
    body.push(0x52, 0x47, 0x42, 0x20);
    for (const v of [c.rgb.r / 255, c.rgb.g / 255, c.rgb.b / 255]) {
      const dv = new DataView(new ArrayBuffer(4));
      dv.setFloat32(0, v, false);
      for (let i = 0; i < 4; i++) body.push(dv.getUint8(i));
    }
    // Color type 0 = global.
    bodyU16(0);

    u16(0x0001);
    u32(body.length);
    bytes.push(...body);
  }
  return new Uint8Array(bytes);
}
