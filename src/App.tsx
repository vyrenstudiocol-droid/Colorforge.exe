import { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar, type Section } from './components/Sidebar';
import { ImagePanel, type SessionImage, type ProcessStatus } from './components/ImagePanel';
import { PaletteCard, ShadesCard, GradientsCard, DetailsCard } from './components/PalettePanels';
import { ColorModal } from './components/ColorModal';
import { Icon } from './components/Icons';
import { loadImage, type ImageFormat, type LoadedImage } from './services/imageLoader';
import { runExtraction, type ExtractJob } from './services/extractClient';
import { buildAnalysis, type AnalysisResult } from './services/analysis';
import { copyText } from './services/clipboard';
import { toClipboardText, toJson, toCss, toSvg, toAse } from './core/export.ts';
import type { ExtractedColor } from './core/extract.ts';

interface Toast { id: number; text: string; tone: 'ok' | 'error' | 'info' }
interface SessionEntry { id: string; image: LoadedImage }

const MAX_SESSION = 6;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export default function App() {
  const [section, setSection] = useState<Section>('inicio');
  const [format, setFormat] = useState<ImageFormat>('auto');
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [session, setSession] = useState<SessionEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [status, setStatus] = useState<ProcessStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [selected, setSelected] = useState<ExtractedColor | null>(null);
  const [modalColor, setModalColor] = useState<ExtractedColor | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [appInfo, setAppInfo] = useState<{ name: string; version: string } | null>(null);

  const jobRef = useRef<ExtractJob | null>(null);
  const requestRef = useRef(0);
  const toastId = useRef(0);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  useEffect(() => {
    window.colorforge?.appInfo().then(setAppInfo).catch(() => setAppInfo(null));
  }, []);

  /** Runs extraction for an image and stores the result. Stale results are ignored. */
  const analyze = useCallback((img: LoadedImage) => {
    jobRef.current?.cancel();
    const req = ++requestRef.current;
    setStatus('processing');
    setProgress(0);
    const job = runExtraction(img.pixels, img.width, img.height, (p) => {
      if (req === requestRef.current) setProgress(p);
    });
    jobRef.current = job;
    job.promise
      .then((palette) => {
        if (req !== requestRef.current) return;
        if (palette.colors.length === 0) {
          setStatus('error');
          toast('La imagen no tiene píxeles visibles para analizar.', 'error');
          return;
        }
        setAnalysis(buildAnalysis(palette));
        setSelected(null);
        setProgress(1);
        setStatus('done');
        toast('Paleta extraída correctamente.', 'ok');
      })
      .catch((err: Error) => {
        if (req !== requestRef.current) return;
        setStatus('error');
        toast(err.message, 'error');
      });
  }, [toast]);

  const ingest = useCallback(async (name: string, bytes: Uint8Array) => {
    setStatus('loading');
    try {
      const loaded = await loadImage(name, bytes, format);
      const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setImage(loaded);
      setActiveId(id);
      setSession((prev) => {
        const next = [{ id, image: loaded }, ...prev];
        for (const dropped of next.slice(MAX_SESSION)) URL.revokeObjectURL(dropped.image.previewUrl);
        return next.slice(0, MAX_SESSION);
      });
      analyze(loaded);
    } catch (err) {
      setStatus('error');
      toast(err instanceof Error ? err.message : 'No se pudo cargar la imagen.', 'error');
    }
  }, [format, analyze, toast]);

  const browse = async () => {
    if (!window.colorforge) {
      toast('Abre ColorForge como aplicación de escritorio para cargar archivos.', 'error');
      return;
    }
    try {
      const picked = await window.colorforge.openImageDialog();
      if (picked) await ingest(picked.name, picked.bytes);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo abrir el archivo.', 'error');
    }
  };

  const onFile = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await ingest(file.name, bytes);
  };

  const removeImage = () => {
    jobRef.current?.cancel();
    requestRef.current++;
    setImage(null);
    setActiveId(null);
    setAnalysis(null);
    setSelected(null);
    setStatus('idle');
  };

  const selectSession = (id: string) => {
    const entry = session.find((s) => s.id === id);
    if (!entry) return;
    setImage(entry.image);
    setActiveId(id);
    analyze(entry.image);
  };

  const extract = () => {
    if (!image) {
      toast('Carga una imagen antes de extraer la paleta.', 'error');
      return;
    }
    analyze(image);
  };

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    toast(ok ? `${label} copiado al portapapeles.` : 'No se pudo copiar.', ok ? 'ok' : 'error');
  };

  const copyAll = () => {
    if (!analysis) return;
    const text = toClipboardText({
      palette: analysis.palette,
      shades: analysis.shades,
      gradients: analysis.gradients,
      sourceName: image?.name,
    });
    void copy(text, 'Información cromática');
  };

  const exportPalette = async (kind: 'json' | 'css' | 'svg' | 'ase') => {
    if (!analysis || !window.colorforge) {
      toast('Primero extrae una paleta.', 'error');
      return;
    }
    const base = (image?.name ?? 'paleta').replace(/\.[^.]+$/, '');
    const bundle = { palette: analysis.palette, shades: analysis.shades, gradients: analysis.gradients, sourceName: image?.name };
    const spec = {
      json: { data: toJson(bundle), encoding: 'utf8' as const, extension: 'json', label: 'JSON' },
      css: { data: toCss(bundle), encoding: 'utf8' as const, extension: 'css', label: 'CSS' },
      svg: { data: toSvg(analysis.palette.colors), encoding: 'utf8' as const, extension: 'svg', label: 'SVG' },
      ase: { data: bytesToBase64(toAse(analysis.palette.colors)), encoding: 'base64' as const, extension: 'ase', label: 'Adobe Swatch Exchange' },
    }[kind];
    try {
      const path = await window.colorforge.saveFile({
        defaultName: `${base}.${spec.extension}`,
        extension: spec.extension,
        label: spec.label,
        data: spec.data,
        encoding: spec.encoding,
      });
      if (path) toast(`Exportado en ${spec.label}.`, 'ok');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo exportar.', 'error');
    }
  };

  // Escape closes the fullscreen preview.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFullscreen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const sessionImages: SessionImage[] = session.map((s) => ({
    id: s.id, name: s.image.name, previewUrl: s.image.previewUrl,
  }));

  const selectColor = (c: ExtractedColor) => {
    setSelected(c);
    setModalColor(c);
  };

  return (
    <div className="app">
      <Sidebar
        active={section}
        onChange={setSection}
        onPro={() => toast('Próximamente.', 'info')}
      />

      <main className="main">
        <header className="topbar">
          <div className="drag-region" />
          <p className="tagline">
            <Icon name="sparkle" size={14} />
            Analiza cualquier imagen y obtén su paleta cromática completa.
          </p>
          <div className="win-controls">
            <button onClick={() => window.colorforge?.windowControl('minimize')} aria-label="Minimizar"><Icon name="min" size={14} /></button>
            <button onClick={() => window.colorforge?.windowControl('maximize')} aria-label="Maximizar"><Icon name="max" size={13} /></button>
            <button className="close" onClick={() => window.colorforge?.windowControl('close')} aria-label="Cerrar"><Icon name="close" size={14} /></button>
          </div>
        </header>

        {section === 'inicio' && (
          <div className="home">
            <h1 className="hero">
              Extrae, descubre<br />y diseña en <span className="accent-word">color</span>.
            </h1>

            <div className="columns">
              <ImagePanel
                image={image}
                sessionImages={sessionImages}
                activeId={activeId}
                status={status}
                progress={progress}
                format={format}
                onFormat={setFormat}
                onFile={onFile}
                onBrowse={browse}
                onRemove={removeImage}
                onFullscreen={() => setFullscreen(true)}
                onExtract={extract}
                onSelectSession={selectSession}
                onOpenSettings={() => setSection('ajustes')}
              />

              <div className="right-col">
                <PaletteCard
                  palette={analysis?.palette ?? null}
                  selectedId={selected?.id ?? null}
                  onSelect={selectColor}
                  onCopyAll={copyAll}
                />
                <ShadesCard
                  palette={analysis?.palette ?? null}
                  shades={analysis?.shades ?? {}}
                  selected={selected}
                  onCopy={(hex) => copy(hex, hex)}
                />
                <GradientsCard
                  gradients={analysis?.gradients ?? []}
                  onCopy={(css) => copy(css, 'Degradado')}
                />
                <DetailsCard
                  palette={analysis?.palette ?? null}
                  selectedId={selected?.id ?? null}
                  previewUrl={image?.previewUrl ?? null}
                  onSelect={selectColor}
                />
              </div>
            </div>
          </div>
        )}

        {section === 'ajustes' && (
          <div className="page">
            <h1 className="page-title">Ajustes</h1>
            <div className="card">
              <div className="card-head">
                <div className="card-title"><Icon name="gear" size={20} /><span>Exportar paleta actual</span></div>
              </div>
              <p className="muted">Los archivos contienen solo los colores extraídos de la imagen cargada.</p>
              <div className="export-row">
                <button className="pill-btn" disabled={!analysis} onClick={() => exportPalette('ase')}>ASE</button>
                <button className="pill-btn" disabled={!analysis} onClick={() => exportPalette('json')}>JSON</button>
                <button className="pill-btn" disabled={!analysis} onClick={() => exportPalette('css')}>CSS</button>
                <button className="pill-btn" disabled={!analysis} onClick={() => exportPalette('svg')}>SVG</button>
              </div>
            </div>
            <div className="card">
              <div className="card-title"><span>Pendiente para la siguiente fase</span></div>
              <p className="muted">Exportación PNG, formatos de color por defecto, almacenamiento local e historial persistente.</p>
            </div>
          </div>
        )}

        {section === 'historial' && (
          <div className="page">
            <h1 className="page-title">Historial</h1>
            <div className="card">
              <p className="muted">El historial persistente con SQLite llega en la siguiente fase.</p>
            </div>
          </div>
        )}

        {section === 'favoritos' && (
          <div className="page">
            <h1 className="page-title">Favoritos</h1>
            <div className="card">
              <p className="muted">Guardar colores y paletas completas llega en la siguiente fase.</p>
            </div>
          </div>
        )}

        {section === 'acerca' && (
          <div className="page">
            <h1 className="page-title">Acerca de</h1>
            <div className="card">
              <div className="card-title"><span>{appInfo?.name ?? 'ColorForge'}</span></div>
              <p className="muted">Versión {appInfo?.version ?? '1.0.0'}</p>
              <p>ColorForge extrae la paleta cromática real de cualquier imagen: colores dominantes, secundarios, de acento y neutros, con sus porcentajes, tonalidades y degradados. Todo el análisis se hace en tu equipo, sin conexión a internet.</p>
            </div>
          </div>
        )}
      </main>

      {modalColor && analysis && analysis.shades[modalColor.id] && (
        <ColorModal
          color={modalColor}
          palette={analysis.palette}
          shades={analysis.shades[modalColor.id]}
          onClose={() => setModalColor(null)}
          onCopy={(text, label) => copy(text, label)}
        />
      )}

      {fullscreen && image && (
        <div className="lightbox" onClick={() => setFullscreen(false)}>
          <img src={image.previewUrl} alt={image.name} />
          <button className="icon-btn lightbox-close" aria-label="Cerrar vista ampliada"><Icon name="close" size={18} /></button>
        </div>
      )}

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>
        ))}
      </div>
    </div>
  );
}
