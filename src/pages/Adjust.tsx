import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { applyCorners } from '../lib/redress';
import { DEFAULT_CORNERS, straighten, type Pt } from '../lib/perspective';

// Ajuster le redressement : on déplace les quatre coins de l'œuvre sur la photo d'origine.

export function Adjust() {
  const { key = '' } = useParams();
  const nav = useNavigate();
  const item = useLiveQuery(() => db.artworks.get(key), [key]);
  const src = item?.photoOriginal ?? item?.photo;
  const url = useMemo(() => (src ? URL.createObjectURL(src) : undefined), [src]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const [c, setC] = useState<Pt[] | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(4 / 3);

  useEffect(() => {
    if (item && !c) setC(item.corners ?? DEFAULT_CORNERS);
  }, [item, c]);

  // Aperçu redressé, recalculé quand on lâche un coin.
  useEffect(() => {
    if (!src || !c || drag !== null) return;
    let alive = true;
    let u: string | undefined;
    straighten(src, c, 240)
      .then((b) => {
        if (!alive) return;
        u = URL.createObjectURL(b);
        setPreview(u);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [src, c, drag]);

  function pos(e: React.PointerEvent) {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }

  async function save() {
    if (!c) return;
    setBusy(true);
    await applyCorners(key, c);
    nav(-1);
  }

  if (!item || !url || !c) return <main className="adjust" />;

  const poly = c.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
  const active = drag !== null ? c[drag] : c[0];

  return (
    <main className="adjust">
      <div className="adjust-stage">
        <div
          ref={box}
          className="adjust-photo"
          style={{ aspectRatio: String(ratio), width: `min(100%, calc(60dvh * ${ratio}))` }}
          onPointerMove={(e) => drag !== null && setC(c.map((p, i) => (i === drag ? pos(e) : p)))}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
        >
          <img src={url} alt="Photo d’origine" draggable={false} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polygon points={poly} />
          </svg>
          {c.map((p, i) => (
            <button
              key={i}
              type="button"
              className="adjust-handle"
              aria-label={['Coin haut gauche', 'Coin haut droit', 'Coin bas droit', 'Coin bas gauche'][i]}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              onPointerDown={(e) => {
                e.currentTarget.parentElement!.setPointerCapture(e.pointerId);
                setDrag(i);
              }}
            />
          ))}
        </div>
      </div>
      <div className="adjust-tools">
        <div
          className="adjust-loupe"
          aria-hidden="true"
          style={{ backgroundImage: `url(${url})`, backgroundSize: '400% 400%', backgroundPosition: `${active.x * 100}% ${active.y * 100}%` }}
        />
        {preview && <img className="adjust-preview" src={preview} alt="Aperçu redressé" />}
      </div>
      <div className="adjust-actions">
        <button type="button" className="btn btn-block adjust-save" onClick={save} disabled={busy}>
          Enregistrer
        </button>
        <button type="button" className="linkbtn adjust-cancel" onClick={() => nav(-1)}>
          Annuler
        </button>
      </div>
    </main>
  );
}
