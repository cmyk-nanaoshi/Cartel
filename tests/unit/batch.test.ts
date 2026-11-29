import { describe, expect, it } from 'vitest';
import { pairLabels } from '../../src/pages/BatchImport';

const res = (isArtwork: boolean, label: any = null) => ({ vision: { isArtwork, label } }) as any;
const lab = (title: string) => ({ title, artist: 'Gideon Appah' });

describe('import de plusieurs photos', () => {
  it('rattache chaque cartel à l’œuvre photographiée juste avant ou juste après', () => {
    const t = 1_700_000_000_000;
    const items = [
      { id: 1, takenAt: t, res: res(true) },
      { id: 2, takenAt: t + 20_000, res: res(false, lab('A')) },
      { id: 3, takenAt: t + 120_000, res: res(true) },
      { id: 4, takenAt: t + 130_000, res: res(false, lab('B')) },
      { id: 5, takenAt: t + 3_600_000, res: res(true) }
    ];
    const { labels, cartels } = pairLabels(items);
    expect(labels.get(1)?.title).toBe('A');
    expect(labels.get(3)?.title).toBe('B');
    expect(labels.has(5)).toBe(false);
    expect([...cartels]).toEqual([2, 4]);
  });

  it('garde le cartel visible sur la photo de l’œuvre', () => {
    const items = [{ id: 1, takenAt: 0, res: res(true, lab('Sur la photo')) }, { id: 2, takenAt: 1000, res: res(false, lab('Autre')) }];
    expect(pairLabels(items).labels.get(1)?.title).toBe('Sur la photo');
  });
});
