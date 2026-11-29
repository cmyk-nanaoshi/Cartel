// Heure de prise de vue (DateTimeOriginal) lue dans l'en-tête EXIF d'un JPEG. null si absente.

export async function photoTakenAt(file: Blob): Promise<number | null> {
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return null;
    let off = 2;
    while (off + 4 < buf.byteLength) {
      const marker = buf.getUint16(off);
      const len = buf.getUint16(off + 2);
      if (marker === 0xffe1 && buf.getUint32(off + 4) === 0x45786966) return readTiff(buf, off + 10);
      if ((marker & 0xff00) !== 0xff00) return null;
      off += 2 + len;
    }
  } catch {
    /* fichier illisible : pas de date */
  }
  return null;
}

function readTiff(v: DataView, start: number): number | null {
  const le = v.getUint16(start) === 0x4949;
  const u16 = (o: number) => v.getUint16(start + o, le);
  const u32 = (o: number) => v.getUint32(start + o, le);
  const find = (ifd: number, tag: number) => {
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === tag) return e;
    }
    return -1;
  };
  const ifd0 = u32(4);
  const exifPtr = find(ifd0, 0x8769);
  const candidates: number[] = [];
  if (exifPtr >= 0) {
    const sub = u32(exifPtr + 8);
    candidates.push(find(sub, 0x9003), find(sub, 0x9004));
  }
  candidates.push(find(ifd0, 0x0132));
  for (const e of candidates) {
    if (e < 0) continue;
    const at = u32(e + 8);
    let s = '';
    for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(start + at + i));
    const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
  }
  return null;
}
