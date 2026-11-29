import { describe, expect, it } from 'vitest';
import { apply, homography, outputSize } from '../../src/lib/perspective';

describe('redressement', () => {
  it('envoie chaque coin du rectangle sur le coin de l’œuvre', () => {
    const rect = [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 500 },
      { x: 0, y: 500 }
    ];
    const quad = [
      { x: 344, y: 597 },
      { x: 836, y: 604 },
      { x: 811, y: 1219 },
      { x: 357, y: 1216 }
    ];
    const h = homography(rect, quad);
    rect.forEach((p, i) => {
      const q = apply(h, p);
      expect(q.x).toBeCloseTo(quad[i].x, 6);
      expect(q.y).toBeCloseTo(quad[i].y, 6);
    });
  });

  it('garde les proportions de l’œuvre et respecte la taille maximale', () => {
    const quad = [
      { x: 0, y: 0 },
      { x: 800, y: 0 },
      { x: 800, y: 1000 },
      { x: 0, y: 1000 }
    ];
    expect(outputSize(quad, 500)).toEqual({ w: 400, h: 500 });
    expect(outputSize(quad, 4000)).toEqual({ w: 800, h: 1000 });
  });
});
