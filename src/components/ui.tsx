import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ArtworkEntry, Candidate, ServerConfig } from '../../shared/types';
import { api, museumImg } from '../lib/api';
import { frTypo } from '../../shared/typo';

// ---------- Icônes (traits simples, 24 px) ----------
const paths: Record<string, ReactNode> = {
  home: <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" />,
  map: <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14" />,
  scan: (
    <>
      <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  grid: <path d="M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  share: <path d="M12 15V4m0 0L8 8m4-4 4 4M6 11H5v9h14v-9h-1" />,
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  image: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="m3 16 5-5 5 5 3-3 5 5" />
    </>
  ),
  flip: <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" />,
  send: <path d="M4 12 20 4l-6 16-3-7-7-1z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <circle cx="9" cy="9" r="1" fill="currentColor" />
      <circle cx="15" cy="15" r="1" fill="currentColor" />
      <circle cx="15" cy="9" r="1" fill="currentColor" />
      <circle cx="9" cy="15" r="1" fill="currentColor" />
    </>
  ),
  locate: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </>
  ),
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
};

export function Icon({ name, size = 24, label }: { name: keyof typeof paths | string; size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {paths[name]}
    </svg>
  );
}

// ---------- Sceau Cartel (marque des œuvres de la collection, toujours sur blanc) ----------
export function SealMark({ size = 14, color = 'var(--carmine)', title }: { size?: number; color?: string; title?: string }) {
  return (
    // Marque ARTCOL : le A du logo, blanc sur carmin, dans son cadre (vert foncé, blanc en mode sombre).
    <svg width={Math.round(size * 26 / 32)} height={size} viewBox="0 0 26 32" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect width="26" height="32" style={{ fill: 'var(--logo-frame)' }} />
      <rect x="2.2" y="2.2" width="21.6" height="27.6" fill={color} />
      <path transform="translate(-2.9 0.3)" fill="#fff" d="M8.07 24v-.25l.63-.23c.33-.13.59-.29.77-.47.18-.2.33-.48.45-.83L15.07 7.45h2.13l5.07 14.88c.13.37.28.65.45.85.17.18.43.34.78.47l.3.1V24h-6.35v-.25l.38-.13c.35-.13.56-.32.62-.55.08-.25.08-.54-.02-.87l-1.18-3.6h-5.55l-1.2 3.53c-.12.37-.16.66-.13.87.05.22.25.39.6.52l.55.23V24H8.07Zm3.8-5.9h5.23l-2.53-7.78-2.7 7.78Z" />
    </svg>
  );
}

// ---------- Configuration serveur partagée ----------
const ConfigCtx = createContext<{ config: ServerConfig | null; error: string | null; reload: () => void }>({
  config: null,
  error: null,
  reload: () => {}
});

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ServerConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    api
      .config()
      .then((c) => {
        setConfig(c);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [n]);
  const value = useMemo(() => ({ config, error, reload: () => setN((x) => x + 1) }), [config, error]);
  return <ConfigCtx.Provider value={value}>{children}</ConfigCtx.Provider>;
}

export const useConfig = () => useContext(ConfigCtx);

// ---------- Toast ----------
const ToastCtx = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <ToastCtx.Provider value={setMsg}>
      {children}
      <div aria-live="polite">{msg && <div className="toast">{msg}</div>}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- Cartel ----------
export function Cartel({ entry, saved }: { entry: Pick<ArtworkEntry, 'artist' | 'title' | 'date' | 'technique' | 'dimensions' | 'institution' | 'inventory' | 'movement'> & { artistBio?: string | null }; saved?: boolean }) {
  const rows: [string, string | null | undefined][] = [
    ['Technique', entry.technique],
    ['Dimensions', frDecimals(entry.dimensions)],
    ['Mouvement', entry.movement],
    ['Conservation', entry.institution],
    ['Inventaire', entry.inventory]
  ];
  // Le tampon s'imprime seulement quand l'œuvre vient d'être ajoutée, pas à l'ouverture d'une fiche déjà gardée.
  const savedAtMount = useRef(saved);
  const stampNow = saved && !savedAtMount.current;
  return (
    <div className="cartel" aria-label="Cartel de l’œuvre">
      <div className="artist">{entry.artist}</div>
      {entry.artistBio && entry.artistBio.trim().toLowerCase() !== (entry.artist ?? '').trim().toLowerCase() && <div className="artist-bio">{frTypo(entry.artistBio)}</div>}
      <h1 className="work-title">
        {frTypo(entry.title)}
        {entry.date ? <span style={{ fontStyle: 'normal' }}>, {frTypo(lowerFirst(entry.date))}</span> : null}
      </h1>
      {rows.some(([, v]) => v) && (
        <dl>
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd className={k === 'Dimensions' || k === 'Inventaire' ? 'mono' : undefined}>{frTypo(v)}</dd>
              </div>
            ))}
        </dl>
      )}
      {saved && (
        <span className={`seal-mark${stampNow ? ' stamp-in' : ''}`}>
          <SealMark size={22} title="Dans votre collection" />
        </span>
      )}
    </div>
  );
}

// ---------- Confiance ----------
export function Meter({ c }: { c: Pick<Candidate, 'confidence' | 'confidenceLabel'> }) {
  return (
    <div className="meter" data-level={c.confidenceLabel}>
      <span className="meter-bar" aria-hidden>
        <i style={{ width: `${Math.round(c.confidence * 100)}%` }} />
      </span>
      <span>
        Confiance {c.confidenceLabel} <span className="num t-faint">({Math.round(c.confidence * 100)} %)</span>
      </span>
    </div>
  );
}

export function Notice({ kind = 'warn', title, children }: { kind?: 'warn' | 'info' | 'error'; title?: string; children?: ReactNode }) {
  return (
    <div className={`notice ${kind === 'warn' ? '' : kind}`} role={kind === 'error' ? 'alert' : undefined}>
      {title && <strong>{title}</strong>}
      {children}
    </div>
  );
}

export function BackLink({ to = -1 as any, label = 'Retour' }: { to?: string | number; label?: string }) {
  const nav = useNavigate();
  if (typeof to === 'number')
    return (
      <button
        type="button"
        className="back"
        // Ouverte directement (lien partagé, app relancée), la page n'a pas d'historique : retour à l'accueil.
        onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav('/'))}
      >
        <Icon name="back" size={20} /> {label}
      </button>
    );
  return (
    <Link className="back" to={to}>
      <Icon name="back" size={20} /> {label}
    </Link>
  );
}

export function WorkTile({
  to,
  href,
  img,
  artist,
  title,
  date,
  saved,
  contain
}: {
  to?: string;
  href?: string;
  img?: string;
  artist?: string;
  title?: string;
  date?: string | null;
  saved?: boolean;
  contain?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const src = museumImg(img);
  const inner = (
    <>
      <div className={`work-frame ${contain ? 'contain' : ''}`}>
        {src && !broken ? (
          <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />
        ) : (
          <span className="t-small" style={{ color: 'var(--wall-ink-2)' }}>Image indisponible</span>
        )}
      </div>
      {saved && (
        <span className="seal-mark">
          <SealMark size={18} title="Dans votre collection" />
        </span>
      )}
      <div className="work-label">
        {artist && <span className="artist">{artist}</span>}
        <span className="work-title">{title || 'Sans titre'}</span>
        {date && <span className="t-muted">{date}</span>}
      </div>
    </>
  );
  if (to)
    return (
      <Link className="work" to={to}>
        {inner}
      </Link>
    );
  return (
    <a className="work" href={href} target="_blank" rel="noreferrer">
      {inner}
    </a>
  );
}

export function DemoRibbon() {
  const { config } = useConfig();
  if (!config?.demo) return null;
  return <aside className="demo-ribbon" aria-label="Mode démonstration">Mode démonstration : les résultats sont simulés</aside>;
}

/** « Vers 1830 » après une virgule devient « vers 1830 » (sauf sigle ou nom propre en capitales). */
function lowerFirst(s: string) {
  return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) && /^(Vers|Avant|Après|Début|Fin|Milieu|Entre)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

/** Dimensions : virgule décimale française (25.4 × 37.6 cm devient 25,4 × 37,6 cm). */
function frDecimals(s?: string | null) {
  return s ? s.replace(/(\d)\.(\d)/g, '$1,$2') : s;
}
