import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rgbToHex, hexToRgb, rgbToHsl, hslToRgb, luminance } from './color.ts';

test('hex round trip', () => {
  assert.equal(rgbToHex({ r: 106, g: 27, b: 185 }), '#6A1BB9');
  assert.deepEqual(hexToRgb('#6A1BB9'), { r: 106, g: 27, b: 185 });
  assert.deepEqual(hexToRgb('fff'), { r: 255, g: 255, b: 255 });
});

test('invalid hex throws', () => {
  assert.throws(() => hexToRgb('#GGGGGG'));
});

test('rgb to hsl known values', () => {
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 128, g: 128, b: 128 }), { h: 0, s: 0, l: 50.2 });
});

test('hsl to rgb is inverse within rounding', () => {
  for (const c of [{ r: 200, g: 40, b: 90 }, { r: 10, g: 220, b: 130 }, { r: 33, g: 33, b: 33 }]) {
    const back = hslToRgb(rgbToHsl(c));
    assert.ok(Math.abs(back.r - c.r) <= 2);
    assert.ok(Math.abs(back.g - c.g) <= 2);
    assert.ok(Math.abs(back.b - c.b) <= 2);
  }
});

test('luminance ordering', () => {
  assert.ok(luminance({ r: 255, g: 255, b: 255 }) > luminance({ r: 0, g: 0, b: 0 }));
});
