import { Icon, type IconName } from './Icons';

export type Section = 'inicio' | 'historial' | 'favoritos' | 'ajustes' | 'acerca';

const ITEMS: { id: Section; label: string; icon: IconName }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'home' },
  { id: 'historial', label: 'Historial', icon: 'history' },
  { id: 'favoritos', label: 'Favoritos', icon: 'star' },
  { id: 'ajustes', label: 'Ajustes', icon: 'gear' },
  { id: 'acerca', label: 'Acerca de', icon: 'info' },
];

interface SidebarProps {
  active: Section;
  onChange: (s: Section) => void;
  onPro: () => void;
}

export function Sidebar({ active, onChange, onPro }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#b68cff" strokeWidth="1.4" aria-hidden="true">
          <path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
          <circle cx="12" cy="12" r="2" fill="#b68cff" />
        </svg>
        <div>
          <div className="brand-name">ColorForge</div>
          <div className="brand-tag">EXTRACT · EXPLORE · CREATE</div>
        </div>
      </div>

      <nav className="nav">
        {ITEMS.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${active === item.id ? 'active' : ''}`}
            onClick={() => onChange(item.id)}
            aria-current={active === item.id ? 'page' : undefined}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="promo">
        <div className="promo-icon"><Icon name="sparkle" size={18} /></div>
        <div className="promo-title">Convierte<br />colores en ideas.</div>
        <p className="promo-text">Paletas, degradados<br />y más, en un solo lugar.</p>
        <button className="pro-btn" onClick={onPro}>
          <Icon name="crown" size={15} />
          <span>Actualizar Pro</span>
        </button>
      </div>
    </aside>
  );
}
