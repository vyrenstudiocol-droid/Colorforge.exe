import { useState } from 'react';
import { Icon } from './Icons';
import { ColorWheel } from './ColorWheel';
import type { ExtractedColor, Palette, ColorRole } from '../core/extract.ts';
import type { ShadeScale } from '../core/shades.ts';
import type { Gradient } from '../core/gradients.ts';

const ROLE_TITLES: Record<ColorRole, string> = {
  dominant: 'Color Dominante',
  secondary: 'Color Secundario',
  accent: 'Color de Acento',
  neutral: 'Color Neutro',
};

/* ---------- Paleta de colores ---------- */

interface PaletteCardProps {
  palette: Palette | null;
  selectedId: string | null;
  onSelect: (c: ExtractedColor) => void;
  onCopyAll: () => void;
}

export function PaletteCard({ palette, selectedId, onSelect, onCopyAll }: PaletteCardProps) {
  const colors = palette?.colors ?? [];
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title"><Icon name="palette" size={20} /><span>Paleta de Colores</span></div>
        <button className="pill-btn" onClick={onCopyAll} disabled={!palette}>
          <Icon name="copy" size={14} /> Copiar Todo
        </button>
      </div>
      <div className="swatch-row">
        {colors.length === 0 && <div className="empty-line">Aún no hay colores. Carga una imagen y pulsa Extraer Paleta.</div>}
        {colors.map((c) => (
          <button
            key={c.id}
            className={`swatch ${selectedId === c.id ? 'selected' : ''}`}
            style={{ background: c.hex }}
            title={`${c.hex} · ${c.percent}%`}
            onClick={() => onSelect(c)}
            aria-label={`Color ${c.hex}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------- Todas las tonalidades ---------- */

interface ShadesCardProps {
  palette: Palette | null;
  shades: Record<string, ShadeScale>;
  selected: ExtractedColor | null;
  onCopy: (hex: string) => void;
}

export function ShadesCard({ palette, shades, selected, onCopy }: ShadesCardProps) {
  const [open, setOpen] = useState(false);
  const focus = selected ?? palette?.colors[0] ?? null;
  const scale = focus ? shades[focus.id] : undefined;

  return (
    <div className="card">
      <button className="card-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="card-title-text">Todas las Tonalidades</span>
        <span className={`chev ${open ? 'open' : ''}`}><Icon name="chevron" size={18} /></span>
      </button>

      {scale && focus && (
        <div className="shade-strip" title={`Tonalidades de ${focus.hex}`}>
          {scale.lightness.map((s) => (
            <button
              key={s.id}
              className="shade"
              style={{ background: s.hex }}
              title={`${s.hex} · ${s.rgbText} · ${s.hslText}`}
              onClick={() => onCopy(s.hex)}
              aria-label={`Copiar ${s.hex}`}
            />
          ))}
        </div>
      )}

      {open && palette && (
        <div className="shade-list">
          {palette.colors.map((c) => {
            const sc = shades[c.id];
            if (!sc) return null;
            return (
              <div key={c.id} className="shade-row">
                <div className="shade-row-head">
                  <span className="dot" style={{ background: c.hex }} />
                  <span>{c.hex}</span>
                  <span className="muted">{c.percent}%</span>
                </div>
                <div className="shade-strip small">
                  {sc.lightness.map((s) => (
                    <button key={s.id} className="shade" style={{ background: s.hex }}
                      title={`${s.hex} · ${s.rgbText} · ${s.hslText}`} onClick={() => onCopy(s.hex)} />
                  ))}
                </div>
                <div className="shade-strip small">
                  {sc.saturation.map((s) => (
                    <button key={s.id} className="shade" style={{ background: s.hex }}
                      title={`Saturación ${s.label}: ${s.hex}`} onClick={() => onCopy(s.hex)} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Degradados ---------- */

interface GradientsCardProps {
  gradients: Gradient[];
  onCopy: (css: string) => void;
  pageSize?: number;
}

export function GradientsCard({ gradients, onCopy, pageSize = 4 }: GradientsCardProps) {
  const [pages, setPages] = useState(1);
  const total = gradients.length;
  const visible = gradients.slice(0, pages * pageSize);
  const canMore = visible.length < total;

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title"><Icon name="sparkle" size={20} /><span>Degradados</span></div>
        {total > pageSize && (
          <button className="link-btn" onClick={() => setPages((p) => (canMore ? p + 1 : 1))}>
            {canMore ? 'Ver más' : 'Ver menos'} <Icon name="arrow" size={14} />
          </button>
        )}
      </div>
      {total === 0 ? (
        <div className="empty-line">Se generarán al extraer una paleta con al menos dos colores.</div>
      ) : (
        <div className="grad-grid">
          {visible.map((g) => (
            <button
              key={g.id}
              className="grad"
              style={{ background: g.css }}
              title={`Copiar CSS: ${g.css}`}
              onClick={() => onCopy(`background: ${g.css};`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Detalles de la paleta ---------- */

interface DetailsCardProps {
  palette: Palette | null;
  selectedId: string | null;
  previewUrl: string | null;
  onSelect: (c: ExtractedColor) => void;
}

export function DetailsCard({ palette, selectedId, previewUrl, onSelect }: DetailsCardProps) {
  const roleEntries = palette
    ? (Object.keys(ROLE_TITLES) as ColorRole[])
        .map((role) => ({ role, color: palette[role] }))
        .filter((e): e is { role: ColorRole; color: ExtractedColor } => Boolean(e.color))
    : [];

  return (
    <div className="card details">
      <div className="card-head">
        <div className="card-title"><Icon name="bars" size={20} /><span>Detalles de la Paleta</span></div>
      </div>
      <div className="details-body">
        <div className="details-left">
          {palette && palette.colors.length > 0 ? (
            <ColorWheel colors={palette.colors} selectedId={selectedId} onPick={(id) => {
              const c = palette.colors.find((x) => x.id === id);
              if (c) onSelect(c);
            }} />
          ) : (
            <div className="wheel-empty" />
          )}
        </div>
        <ul className="legend">
          {roleEntries.map(({ role, color }) => (
            <li key={role} className="legend-row" onClick={() => onSelect(color)}>
              <span className="legend-dot" style={{ background: color.hex }} />
              <div>
                <div className="legend-title">{ROLE_TITLES[role]}</div>
                <div className="legend-hex">{color.hex}</div>
              </div>
              <span className="legend-pct">{color.percent}%</span>
            </li>
          ))}
        </ul>
        <div className="details-thumb">
          {previewUrl ? <img src={previewUrl} alt="Vista de la imagen analizada" /> : <div className="thumb-empty" />}
        </div>
      </div>
    </div>
  );
}
