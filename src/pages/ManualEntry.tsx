import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ArtworkEntry, LabelFields } from '../../shared/types';
import { db, type SavedArtwork } from '../lib/db';
import { autoStraighten } from '../lib/redress';
import { session, useSession } from '../lib/session';
import { TopBar } from '../components/Chrome';
import { useToast } from '../components/ui';

// « Remplir la fiche » (maquette du parcours carnet) : une œuvre peut entrer dans la collection
// même sans identification et sans tous les champs. Rien n'est obligatoire.

type Form = { artist: string; title: string; date: string; technique: string; place: string };

export function localEntry(f: Partial<Form>, key: string): ArtworkEntry {
  const v = (s?: string) => (s && s.trim() ? s.trim() : null);
  return {
    key,
    title: v(f.title) ?? 'Sans titre',
    artist: v(f.artist) ?? 'Artiste inconnu',
    date: v(f.date),
    objectKind: 'autre' as ArtworkEntry['objectKind'],
    movement: null,
    technique: v(f.technique),
    dimensions: null,
    institution: v(f.place),
    location: v(f.place),
    inventory: null,
    sections: [],
    sources: [],
    comparables: [],
    provider: 'manuel',
    model: null,
    demo: false,
    aiWritten: false,
    generatedAt: new Date().toISOString(),
    warnings: []
  };
}

function fromLabel(l?: LabelFields | null): Form {
  return {
    artist: l?.artist ?? '',
    title: l?.title ?? '',
    date: l?.date ?? '',
    technique: [l?.medium, l?.dimensions].filter(Boolean).join(', '),
    place: l?.institution ?? ''
  };
}

export function ManualEntry() {
  const s = useSession();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState<Form>(() => fromLabel(s.label ?? s.response?.vision?.label));
  const [busy, setBusy] = useState(false);
  const photo = s.photo ?? s.thumb;
  const url = useMemo(() => (photo ? URL.createObjectURL(photo) : undefined), [photo]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function create() {
    setBusy(true);
    const now = Date.now();
    const key = `perso-${now.toString(36)}`;
    const cur = session.get();
    const item: SavedArtwork = {
      id: key,
      entry: localEntry(f, key),
      photo: cur.photo ?? cur.thumb,
      notes: '',
      tags: [],
      collectionIds: [],
      geo: cur.geo,
      label: cur.label,
      createdAt: now,
      updatedAt: now
    };
    await db.artworks.put(item);
    toast('Ajoutée à votre collection');
    void autoStraighten(item.id);
    nav(`/oeuvre/${encodeURIComponent(key)}`, { replace: true, state: { fromScan: true } });
  }

  const field = (k: keyof Form, label: string, placeholder?: string) => (
    <label className="field">
      <span>{label}</span>
      <input className="input" value={f[k]} placeholder={placeholder} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <main>
      <TopBar back="Viseur" backTo="/" menu={false} />
      <div className="page stack-16" style={{ paddingTop: 8, paddingBottom: 24 }}>
        {url && (
          <figure className="photo-frame" style={{ maxHeight: 220 }}>
            <img src={url} alt="Votre photo" />
          </figure>
        )}
        <h1 className="t-title">Remplir la fiche</h1>
        {field('artist', 'Artiste')}
        {field('title', 'Titre de l’œuvre')}
        {field('date', 'Date', 'Par exemple vers 1831')}
        {field('technique', 'Technique et dimensions', 'Par exemple huile sur toile, 65 × 81 cm')}
        {field('place', 'Lieu')}
      </div>
      <div className="actionbar">
        <button className="btn btn-block" onClick={create} disabled={busy}>
          Créer la fiche
        </button>
      </div>
    </main>
  );
}
