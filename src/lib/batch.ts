// Photos choisies ensemble dans la photothèque, en attente sur l'écran d'import.
let pending: File[] = [];
export const setBatch = (files: File[]) => (pending = files);
export const takeBatch = () => {
  const f = pending;
  pending = [];
  return f;
};
