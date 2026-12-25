import { useEffect, useState } from 'react';
import { Icon } from './Icons';
import type { ExtractedColor, Palette } from '../core/extract.ts';
import type { ShadeScale } from '../core/shades.ts';
import { anchoredGradients } from '../services/analysis';
import { GradientsCard } from './PalettePanels';

interface ColorModalProps {
  color: ExtractedColor;
  palette: Palette;
  shades: ShadeScale;
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
}

export function ColorModal({ color, palette, shades, onClose, onCopy }: ColorModalProps) {
  const [anchored, setAnchored] = useState(() => anchoredGradients(palette, color.hex));

  useEffect(() => {
    setAnchored(anchoredGradients(palette, color.hex));
  }, [palette, color.hex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows: { label: string; value: string }[] = [
    { label: 'HEX', value: color.hex },
    { label: 'RGB', value: `${color.rgb.r}, ${color.rgb.g}, ${color.rgb.b}` },
    { label: 'HSL', value: `${color.hsl.h}°, ${color.hsl.s}%, ${color.hsl.l}%` },
    { label: 'Presencia', value: `${color.percent}%` },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Detalle de ${color.hex}`}>
        <div className="modal-head">
          <h2>Detalle del color</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="close" size={16} /></button>
        </div>

        <div className="modal-top">
          <div className="modal-swatch" style={{ background: color.hex }} />
          <div className="modal-values">
            {rows.map((r) => (
              <div key={r.label} className="value-row">
                <span className="value-label">{r.label}</span>
                <span className="value-text">{r.value}</span>
                {r.label !== 'Presencia' && (
                  <button className="pill-btn small" onClick={() => onCopy(r.label === 'RGB' ? `rgb(${r.value})` : r.label === 'HSL' ? `hsl(${color.hsl.h}, ${color.hsl.s}%, ${color.hsl.l}%)` : color.hex, r.label)}>
                    <Icon name="copy" size={12} /> Copiar
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <h3>Tonalidades (luminosidad)</h3>
        <div className="shade-strip">
          {shades.lightness.map((s) => (
            <button key={s.id} className="shade tall" style={{ background: s.hex }}
              title={`${s.hex} · ${s.rgbText} · ${s.hslText}`} onClick={() => onCopy(s.hex, s.label)} />
          ))}
        </div>
        <div className="shade-labels">
          {shades.lightness.map((s) => <span key={s.id}>{s.hex}</span>)}
        </div>

        <h3>Variaciones de saturación</h3>
        <div className="shade-strip">
          {shades.saturation.map((s) => (
            <button key={s.id} className="shade tall" style={{ background: s.hex }}
              title={`${s.label}: ${s.hex}`} onClick={() => onCopy(s.hex, s.label)} />
          ))}
        </div>

        <h3>Degradados con este color</h3>
        <GradientsCard gradients={anchored} pageSize={4}
          onCopy={(css) => onCopy(css, 'CSS del degradado')} />
      </div>
    </div>
  );
}
