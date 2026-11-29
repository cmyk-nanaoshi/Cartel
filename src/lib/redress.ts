import { api } from './api';
import { db } from './db';
import { straighten, type Pt } from './perspective';

// Après l'ajout à la collection : on cherche les coins de l'œuvre et on enregistre une photo vue de face.
// La photo d'origine est gardée. Sans coins (sculpture, installation), la photo reste telle quelle.

export async function autoStraighten(id: string) {
  const item = await db.artworks.get(id);
  if (!item?.photo || item.photoOriginal) return;
  try {
    const { corners } = await api.corners(item.photo);
    if (!corners) return;
    await applyCorners(id, corners, item.photo);
  } catch {
    // Hors ligne ou service indisponible : la photo reste telle quelle.
  }
}

export async function applyCorners(id: string, corners: Pt[], original?: Blob) {
  const item = await db.artworks.get(id);
  const src = original ?? item?.photoOriginal ?? item?.photo;
  if (!item || !src) return;
  const photo = await straighten(src, corners);
  await db.artworks.update(id, { photo, photoOriginal: src, corners, updatedAt: Date.now() });
}

export async function resetStraighten(id: string) {
  const item = await db.artworks.get(id);
  if (!item?.photoOriginal) return;
  await db.artworks.update(id, { photo: item.photoOriginal, photoOriginal: undefined, corners: undefined, updatedAt: Date.now() });
}
