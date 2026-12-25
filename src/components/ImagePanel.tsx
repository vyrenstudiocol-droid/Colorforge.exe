import { useRef, useState, type DragEvent } from 'react';
import { Icon } from './Icons';
import { FORMAT_OPTIONS, type ImageFormat, type LoadedImage } from '../services/imageLoader';

export interface SessionImage { id: string; name: string; previewUrl: string }

export type ProcessStatus = 'idle' | 'loading' | 'processing' | 'done' | 'error';

interface ImagePanelProps {
  image: LoadedImage | null;
  sessionImages: SessionImage[];
  activeId: string | null;
  status: ProcessStatus;
  progress: number;
  format: ImageFormat;
  onFormat: (f: ImageFormat) => void;
  onFile: (file: File) => void;
  onBrowse: () => void;
  onRemove: () => void;
  onFullscreen: () => void;
  onExtract: () => void;
  onSelectSession: (id: string) => void;
  onOpenSettings: () => void;
}

export function ImagePanel(props: ImagePanelProps) {
  const { image, status, progress } = props;
  const [dragging, setDragging] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const busy = status === 'loading' || status === 'processing';

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) props.onFile(file);
  };

  const buttonLabel =
    status === 'loading' ? 'Cargando imagen…' :
    status === 'processing' ? `Analizando… ${Math.round(progress * 100)}%` :
    'Extraer Paleta';

  return (
    <section className="image-col">
      <div
        className={`image-frame ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {image ? (
          <>
            <img className="image-preview" src={image.previewUrl} alt={image.name} />
            <div className="image-badge">
              <Icon name="image" size={15} />
              <span>Imagen cargada</span>
              <span className="check"><Icon name="check" size={13} /></span>
            </div>
            <div className="image-tools">
              <button className="icon-btn" title="Ver en pantalla ampliada" onClick={props.onFullscreen}>
                <Icon name="expand" size={16} />
              </button>
              <button className="icon-btn" title="Eliminar imagen" onClick={props.onRemove}>
                <Icon name="trash" size={16} />
              </button>
            </div>
            <button className="replace-btn" onClick={props.onBrowse} disabled={busy}>
              Reemplazar imagen
            </button>
          </>
        ) : (
          <button className="drop-empty" onClick={props.onBrowse} disabled={busy}>
            <Icon name="image" size={34} />
            <span className="drop-title">Arrastra tu imagen aquí</span>
            <span className="drop-sub">o haz clic para explorar</span>
            <span className="drop-formats">JPG · PNG · WEBP · BMP · TIFF</span>
          </button>
        )}
        {dragging && <div className="drop-overlay">Suelta la imagen para analizarla</div>}
      </div>

      <div className="strip" ref={stripRef}>
        {props.sessionImages.length === 0 && (
          <span className="strip-empty">Las imágenes que cargues aparecerán aquí.</span>
        )}
        {props.sessionImages.map((img) => (
          <button
            key={img.id}
            className={`thumb ${props.activeId === img.id ? 'active' : ''}`}
            onClick={() => props.onSelectSession(img.id)}
            title={img.name}
          >
            <img src={img.previewUrl} alt={img.name} />
          </button>
        ))}
      </div>

      <div className="action-bar">
        <label className="format-select" title="Formato de imagen">
          <Icon name="image" size={16} />
          <span className="format-label">Formato:</span>
          <select
            value={props.format}
            onChange={(e) => props.onFormat(e.target.value as ImageFormat)}
            aria-label="Formato de imagen"
          >
            {FORMAT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>

        <button className="extract-btn" onClick={props.onExtract} disabled={busy || !image}>
          <Icon name="sparkle" size={18} />
          <span>{buttonLabel}</span>
          {status === 'processing' && (
            <span className="progress"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span>
          )}
        </button>

        <button className="icon-btn square" title="Ajustes de análisis" onClick={props.onOpenSettings}>
          <Icon name="sliders" size={18} />
        </button>
      </div>
    </section>
  );
}
