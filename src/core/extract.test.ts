import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractPalette } from './extract.ts';
import { generateShades } from './shades.ts';
import { generateGradients } from './gradients.ts';
import { toClipboardText, toJson, toCss, toAse } from './export.ts';

/** Builds RGBA data: vertical bands of solid colors with given fractions. */
function bands(parts: Array<[number, number, number, number]>, width = 200, height = 200): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  let y0 = 0;
  for (const [r, g, b, frac] of parts) {
    const rows = Math.round(frac * height);
    for (let y = y0; y < Math.min(height, y0 + rows); y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
      }
    }
    y0 += rows;
  }
  // Fill any remainder with the last color.
  const last = parts[parts.length - 1];
  for (let y = y0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data[i] = last[0]; data[i + 1] = last[1]; data[i + 2] = last[2]; data[i + 3] = 255;
    }
  }
  return data;
}

test('percentages reflect real pixel proportions', () => {
  const data = bands([[106, 27, 185, 0.5], [240, 130, 40, 0.3], [245, 245, 245, 0.2]]);
  const p = extractPalette(data, 200, 200, { seed: 1 });
  assert.equal(p.colors.length, 3);
  assert.equal(p.dominant?.hex, '#6A1BB9');
  assert.ok(Math.abs(p.dominant!.percent - 50) < 1);
  assert.ok(Math.abs(p.colors.reduce((s, c) => s + c.percent, 0) - 100) < 0.5);
});

test('roles: dominant, secondary (chromatic), accent (saturated), neutral (gray)', () => {
  const data = bands([[106, 27, 185, 0.5], [240, 130, 40, 0.3], [245, 245, 245, 0.2]]);
  const p = extractPalette(data, 200, 200, { seed: 1 });
  assert.equal(p.neutral?.hex, '#F5F5F5');
  assert.ok(p.secondary && p.secondary.hex !== p.dominant!.hex);
  assert.ok(p.secondary!.hsl.s >= 12);
});

test('transparent pixels are ignored', () => {
  const data = bands([[255, 0, 0, 1]]);
  for (let i = 3; i < data.length; i += 4) data[i] = 0;
  const p = extractPalette(data, 200, 200, { seed: 1 });
  assert.equal(p.colors.length, 0);
  assert.equal(p.sampledPixels, 0);
});

test('extraction is deterministic for a given seed', () => {
  const data = bands([[10, 200, 120, 0.4], [90, 20, 220, 0.6]]);
  const a = extractPalette(data, 200, 200, { seed: 7 }).colors.map((c) => c.hex);
  const b = extractPalette(data, 200, 200, { seed: 7 }).colors.map((c) => c.hex);
  assert.deepEqual(a, b);
});

test('shades include base and are ordered dark to light', () => {
  const s = generateShades({ r: 106, g: 27, b: 185 });
  assert.equal(s.lightness.length, 12);
  for (let i = 1; i < s.lightness.length; i++) {
    assert.ok(s.lightness[i].hsl.l >= s.lightness[i - 1].hsl.l);
  }
  assert.ok(s.lightness.some((x) => x.label === 'Base'));
  assert.equal(s.saturation.length, 5);
});

test('gradients use real palette colors and anchor works', () => {
  const colors = [{ hex: '#6A1BB9' }, { hex: '#F06292' }, { hex: '#FFB74D' }];
  const g = generateGradients(colors, '#FFB74D');
  assert.ok(g.length > 0);
  assert.ok(g.every((x) => x.stops.every((h) => colors.some((c) => c.hex === h))));
  assert.equal(g[0].stops[0], '#FFB74D');
  assert.ok(g[0].css.startsWith('linear-gradient('));
});

test('exports contain extracted values', () => {
  const data = bands([[106, 27, 185, 0.6], [240, 130, 40, 0.4]]);
  const palette = extractPalette(data, 200, 200, { seed: 3 });
  const shades: Record<string, ReturnType<typeof generateShades>> = {};
  for (const c of palette.colors) shades[c.id] = generateShades(c.rgb);
  const gradients = generateGradients(palette.colors);
  const bundle = { palette, shades, gradients, sourceName: 'test.png' };

  assert.match(toClipboardText(bundle), /#6A1BB9/);
  assert.equal(JSON.parse(toJson(bundle)).colors.length, palette.colors.length);
  assert.match(toCss(bundle), /--color-1: #/);
  const ase = toAse(palette.colors);
  assert.equal(String.fromCharCode(...ase.slice(0, 4)), 'ASEF');
  assert.equal((ase[8] << 24 | ase[9] << 16 | ase[10] << 8 | ase[11]) >>> 0, palette.colors.length);
});

test('near-black dominant is classified as neutral, not chromatic', () => {
  const data = bands([[7, 6, 9, 0.6], [200, 60, 120, 0.4]]);
  const p = extractPalette(data, 200, 200, { seed: 5 });
  assert.equal(p.dominant?.hex, '#070609');
  assert.equal(p.neutral?.hex, '#070609');
  assert.equal(p.secondary?.hex, '#C83C78');
});
