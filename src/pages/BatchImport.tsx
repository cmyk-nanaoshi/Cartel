import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EntryRequest, IdentifyResponse, LabelFields } from '../../shared/types';
import { entryKey } from '../../shared/slug';
import { api } from '../lib/api';
import { db, type SavedArtwork } from '../lib/db';
import { preparePhoto } from '../lib/image';
import { photoTakenAt } from '../lib/exif';
import { takeBatch } from '../lib/batch';
import { autoStraighten } from '../lib/redress';
import { localEntry } from './ManualEntry';
import { TopBar } from '../components/Chrome';
import { useToast } from '../components/ui';

// Import de plusieurs photos : chaque photo est analysée, les cartels sont rattachés à l'œuvre
// photographiée juste avant ou juste après, puis tout s'ajoute à la collection d'un coup.

type Item = {
  id: number;
  file: File;
  url: string;
  takenAt: number;
  state: 'attente' | 'analyse' | 'fini' | 'erreur';
  upload?: Blob;
  res?: IdentifyResponse;
  keep: boolean;
};

const PAIR_WINDOW = 5 * 60 * 1000;

const isLabelPhoto = (r?: IdentifyResponse) => !!r && !r.vision.isArtwork && !!(r.vision.label?.title || r.vision.label?.artist);

/** Cartel rattaché à chaque photo d'œuvre : le sien s'il est visible, sinon la photo de cartel la plus proche dans le temps. */
export function pairLabels<T extends { id: number; takenAt: number; res?: IdentifyResponse }>(items: T[]) {
  const labels = new Map<number, LabelFields>();
  const used = new Set<number>();
  const works = items.filter((i) => i.res && !isLabelPhoto(i.res));
  for (const w of works) if (w.res?.vision.label) labels.set(w.id, w.res.vision.label);
  const cartels = items.filter((i) => isLabelPhoto(i.res));
  for (const c of cartels) {
    let best: T | undefined;
    for (const w of works) {
      if (labels.has(w.id)) continue;
      const d = Math.abs(w.takenAt - c.takenAt);
      if (d <= PAIR_WINDOW && (!best || d < Math.abs(best.takenAt - c.takenAt))) best = w;
    }
    if (best) {
      labels.set(best.id, c.res!.vision.label!);
      used.add(c.id);
    }
  }
  return { labels, cartels: new Set(cartels.map((c) => c.id)), used };
}

function candidateOf(res: IdentifyResponse | undefined, label?: LabelFields): EntryRequest['candidate'] | null {
  const c = res?.candidates?.[0];
  if (c && (res!.status === 'identified' || c.verified)) return { key: c.key, title: c.title, artist: c.artist, date: c.date, records: c.records };
  if (label?.title && label?.artist) return { key: entryKey(label.artist, label.title), title: label.title, artist: label.artist, date: label.date, records: [] };
  return null;
}

export function BatchImport() {
  const nav = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [adding, setAdding] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const files = takeBatch();
    if (!files.length) return nav('/', { replace: true });
    (async () => {
      const list: Item[] = await Promise.all(
        files.map(async (file, id) => ({
          id,
          file,
          url: URL.createObjectURL(file),
          takenAt: (await photoTakenAt(file)) ?? file.lastModified ?? Date.now(),
          state: 'attente' as const,
          keep: true
        }))
      );
      list.sort((a, b) => a.takenAt - b.takenAt);
      setItems(list);
      const patch = (id: number, p: Partial<Item>) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i)));
      let next = 0;
      const worker = async () => {
        while (next < list.length) {
          const it = list[next++];
          patch(it.id, { state: 'analyse' });
          try {
            const { upload, analysis } = await preparePhoto(it.file);
            const res = await api.identify(analysis);
            patch(it.id, { state: 'fini', upload, res });
          } catch {
            patch(it.id, { state: 'erreur' });
          }
        }
      };
      await Promise.all([worker(), worker()]);
    })();
  }, [nav]);

  useEffect(() => () => items.forEach((i) => URL.revokeObjectURL(i.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const done = items.length > 0 && items.every((i) => i.state === 'fini' || i.state === 'erreur');
  const { labels, cartels } = pairLabels(items);
  const works = items.filter((i) => !cartels.has(i.id) && i.state !== 'erreur');
  const chosen = works.filter((i) => i.keep);

  async function addAll() {
    setAdding(true);
    let n = 0;
    for (const it of chosen) {
      const label = labels.get(it.id);
      const cand = candidateOf(it.res, label);
      const now = Date.now();
      const key = cand?.key ?? `perso-${now.toString(36)}-${it.id}`;
      if (await db.artworks.get(key)) continue;
      let entry = localEntry({ artist: label?.artist ?? '', title: label?.title ?? '', date: label?.date ?? '', technique: [label?.medium, label?.dimensions].filter(Boolean).join(', '), place: label?.institution ?? '' }, key);
      if (cand) {
        try {
          entry = await api.entry({ candidate: cand, vision: it.res?.vision, label: label ?? undefined });
        } catch {
          entry = { ...entry, title: cand.title, artist: cand.artist, date: cand.date };
        }
      }
      const item: SavedArtwork = { id: key, entry, photo: it.upload, notes: '', tags: [], collectionIds: [], label, takenAt: it.takenAt, createdAt: now, updatedAt: now };
      await db.artworks.put(item);
      void autoStraighten(key);
      n++;
    }
    toast(n > 1 ? `${n} œuvres ajoutées à votre collection` : n === 1 ? 'Ajoutée à votre collection' : 'Déjà dans votre collection');
    nav('/collection', { replace: true });
  }

  const line = (it: Item) => {
    if (it.state === 'attente' || it.state === 'analyse') return { a: 'Analyse…', b: '' };
    if (it.state === 'erreur') return { a: 'Photo illisible', b: '' };
    if (cartels.has(it.id)) return { a: 'Cartel', b: '' };
    const label = labels.get(it.id);
    const c = candidateOf(it.res, label);
    return c ? { a: c.artist, b: c.title } : { a: label?.artist ?? 'Non reconnue', b: label?.title ?? 'Sans titre' };
  };

  return (
    <main>
      <TopBar back="Viseur" backTo="/" menu={false} />
      <div className="page stack-16" style={{ paddingTop: 8, paddingBottom: 24 }}>
        <h1 className="t-title">{items.length} photos</h1>
        <ul className="list-plain">
          {items.map((it) => {
            const l = line(it);
            const isWork = it.state === 'fini' && !cartels.has(it.id);
            return (
              <li key={it.id} className="batch-row">
                <img src={it.url} alt="" />
                <div>
                  <div className="artist">{l.a}</div>
                  {l.b && <div className="work-title">{l.b}</div>}
                </div>
                {isWork ? (
                  <input type="checkbox" aria-label="Ajouter cette œuvre" checked={it.keep} onChange={(e) => setItems((cur) => cur.map((i) => (i.id === it.id ? { ...i, keep: e.target.checked } : i)))} />
                ) : it.state === 'analyse' ? (
                  <span className="spinner" />
                ) : (
                  <span />
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="actionbar">
        <button className="btn btn-block" onClick={addAll} disabled={!done || adding || !chosen.length}>
          {adding ? <span className="spinner" /> : null}
          {chosen.length > 1 ? `Ajouter les ${chosen.length} œuvres` : 'Ajouter à ma collection'}
        </button>
      </div>
    </main>
  );
}
