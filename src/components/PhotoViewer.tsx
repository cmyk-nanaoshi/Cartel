import { useEffect, useRef, useState } from 'react';

// Photo en plein écran : pincer ou toucher deux fois pour zoomer, glisser pour se déplacer.

type View = { s: number; x: number; y: number };
const MAX = 5;

export function PhotoViewer({ src, caption, onClose, onAdjust }: { src: string; caption?: string; onClose: () => void; onAdjust?: () => void }) {
  const [v, setV] = useState<View>({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ v: View; d: number; cx: number; cy: number } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const clamp = (n: View): View => (n.s <= 1 ? { s: 1, x: 0, y: 0 } : { ...n, s: Math.min(MAX, n.s) });

  function begin() {
    const p = [...pts.current.values()];
    const cx = p.reduce((a, b) => a + b.x, 0) / p.length;
    const cy = p.reduce((a, b) => a + b.y, 0) / p.length;
    const d = p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
    start.current = { v, d, cx, cy };
  }

  function down(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const ox = e.clientX - r.left - r.width / 2;
        const oy = e.clientY - r.top - r.height / 2;
        setV(v.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 3, x: -ox * 2, y: -oy * 2 });
        lastTap.current = 0;
        return;
      }
      lastTap.current = now;
    }
    begin();
  }

  function move(e: React.PointerEvent) {
    if (!pts.current.has(e.pointerId) || !start.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pts.current.values()];
    const st = start.current;
    const cx = p.reduce((a, b) => a + b.x, 0) / p.length;
    const cy = p.reduce((a, b) => a + b.y, 0) / p.length;
    if (p.length > 1 && st.d > 0) {
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      const s = Math.min(MAX, Math.max(1, (st.v.s * d) / st.d));
      setV({ s, x: st.v.x + (cx - st.cx), y: st.v.y + (cy - st.cy) });
    } else if (st.v.s > 1) {
      setV({ ...st.v, x: st.v.x + (cx - st.cx), y: st.v.y + (cy - st.cy) });
    }
  }

  function up(e: React.PointerEvent) {
    pts.current.delete(e.pointerId);
    setV((cur) => clamp(cur));
    if (pts.current.size) begin();
    else start.current = null;
  }

  function wheel(e: React.WheelEvent) {
    setV((cur) => clamp({ ...cur, s: cur.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15) }));
  }

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label="Photo agrandie">
      <div className="viewer-bar">
        <button type="button" className="viewer-btn" onClick={onClose}>
          Fermer
        </button>
        {v.s > 1.05 ? <span className="viewer-zoom">× {Math.round(v.s * 10) / 10}</span> : <span />}
        {onAdjust ? (
          <button type="button" className="viewer-btn" onClick={onAdjust}>
            Ajuster
          </button>
        ) : (
          <span />
        )}
      </div>
      <div className="viewer-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
        <img src={src} alt="Votre photo" draggable={false} style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})` }} />
      </div>
      {caption && v.s <= 1.05 && <p className="viewer-caption">{caption}</p>}
    </div>
  );
}
