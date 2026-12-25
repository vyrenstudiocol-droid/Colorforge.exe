import { useEffect, useMemo, useRef } from 'react';
import { hslToRgb } from '../core/color.ts';
import type { ExtractedColor } from '../core/extract.ts';

interface ColorWheelProps {
  colors: ExtractedColor[];
  selectedId: string | null;
  onPick: (id: string) => void;
}

const SIZE = 180;

/** Hue (angle) and saturation (radius) plane, with the palette colors plotted on it. */
export function ColorWheel({ colors, selectedId, onPick }: ColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(SIZE, SIZE);
    const c = SIZE / 2;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const dx = x + 0.5 - c, dy = c - (y + 0.5);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const i = (y * SIZE + x) * 4;
        if (dist > c) { img.data[i + 3] = 0; continue; }
        const hue = (Math.atan2(dy, dx) * 180) / Math.PI;
        const sat = (dist / c) * 100;
        const rgb = hslToRgb({ h: (hue + 360) % 360, s: sat, l: 55 });
        img.data[i] = rgb.r;
        img.data[i + 1] = rgb.g;
        img.data[i + 2] = rgb.b;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, []);

  const markers = useMemo(() => colors.map((col) => {
    const rad = (col.hsl.h * Math.PI) / 180;
    const r = (col.hsl.s / 100) * 50;
    return {
      id: col.id,
      left: 50 + r * Math.cos(rad),
      top: 50 - r * Math.sin(rad),
      size: 10 + Math.min(14, col.percent * 0.5),
      hex: col.hex,
    };
  }), [colors]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (colors.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    let best = colors[0].id, bestD = Infinity;
    for (const m of markers) {
      const d = (m.left - px) ** 2 + (m.top - py) ** 2;
      if (d < bestD) { bestD = d; best = m.id; }
    }
    onPick(best);
  };

  return (
    <div className="wheel" onClick={handleClick} role="presentation">
      <canvas ref={canvasRef} width={SIZE} height={SIZE} className="wheel-canvas" />
      {markers.map((m) => (
        <span
          key={m.id}
          className={`wheel-dot ${selectedId === m.id ? 'selected' : ''}`}
          style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size, background: m.hex }}
          title={m.hex}
        />
      ))}
    </div>
  );
}
