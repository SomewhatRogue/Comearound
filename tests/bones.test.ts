/** Bones (client/bones.ts): paid once a field, for fields you played, and what they buy. */
import { describe, expect, it } from 'vitest';
import { Bones } from '../src/client/bones';
import { legId } from '../src/shared/route';
import type { FieldScore, PrivateView, PublicView } from '../src/shared/protocol';
import { SLOTS, WARDROBE, cleanWear, inSlot, packWear, unpackWear } from '../src/shared/wardrobe';

const JULY = new Date(2026, 6, 4);
const me = { you: 'p1' } as PrivateView;
const score = (penned: number, total = 12, more: Partial<FieldScore> = {}): FieldScore => ({ team: null, penned, total, timeBonus: 0, calmBonus: 0, goatBonus: 0, lost: 0, lostPenalty: 0, cleanBonus: 0, score: 0, ...more });
const view = (phase: PublicView['phase'], scores: FieldScore[], more: Partial<PublicView> = {}, spectator = false) =>
  ({ phase, mode: 'trials', course: 'gentle', fieldId: 'meadow', fieldIdx: scores.length, fieldScores: scores.map((s) => [s]), dogs: [{ id: 'p1', team: 0, spectator }], ...more }) as unknown as PublicView;

describe('bones', () => {
  it('pays once for a field you played, however many times it looks', () => {
    const b = new Bones(JULY);
    const n = b.n;
    b.watch(view('playing', []), me);
    for (let i = 0; i < 5; i++) b.watch(view('fieldEnd', [score(12)]), me);
    expect(b.last).toBe(17);
    expect(b.n).toBe(n + 17);
    b.watch(view('playing', [score(12)]), me);
    b.watch(view('results', [score(12), score(4)]), me);
    expect(b.run).toBe(21);
  });
  it('pays nothing for scores already on the board, or while watching', () => {
    const b = new Bones(JULY);
    const n = b.n;
    b.watch(view('fieldEnd', [score(12)]), me);
    b.watch(view('playing', [score(12)], {}, true), me);
    b.watch(view('fieldEnd', [score(12), score(12)]), me);
    // Thrown back to your own lobby, then into the friend's game again.
    b.watch(view('playing', [score(12), score(12)]), me);
    b.watch(view('lobby', []), me);
    b.watch(view('fieldEnd', [score(12), score(12), score(12)]), me);
    expect(b.n).toBe(n);
  });
  it('catches up if you looked away for the card', () => {
    const b = new Bones(JULY);
    b.watch(view('playing', []), me);
    b.watch(view('playing', [score(10)]), me);
    expect(b.last).toBe(10);
  });
  it('pays more the further a drove goes', () => {
    const at = (leg: number) => {
      const b = new Bones(JULY);
      const f = { course: 'drove', fieldId: legId('drove', 7, leg), fieldIdx: leg } as Partial<PublicView>;
      b.watch(view('playing', [], f), me);
      b.watch(view('fieldEnd', [score(20, 25)], f), me);
      return b.last;
    };
    expect(at(6)).toBeGreaterThan(at(0));
  });
  it('buys what it can afford, once', () => {
    const b = new Bones(JULY);
    expect(b.buy('wizard')).toBe(false);
    expect(b.buy('crown')).toBe(false);
    expect(b.buy('straw')).toBe(true);
    expect(b.buy('straw')).toBe(false);
    expect(b.n).toBe(15);
    expect(b.mine({ hat: 'straw', neck: 'scarf' })).toEqual({ hat: 'straw' });
  });
  it('unlocks what you have to earn, and says so once', () => {
    const b = new Bones(JULY);
    const said: string[] = [];
    b.onUnlock = (i) => said.push(i.id);
    for (let i = 0; i < 20; i++) b.feat('fox');
    b.feat('gates', 5, true);
    expect(b.has('crown')).toBe(false);
    b.feat('gates', 12, true);
    expect(said).toEqual(['foxears', 'crown']);
  });
  it('gives the Santa hat away in December', () => {
    expect(new Bones(JULY).has('santa')).toBe(false);
    expect(new Bones(new Date(2026, 11, 24)).has('santa')).toBe(true);
  });
});

describe('the wardrobe on the wire', () => {
  it('every item survives the trip, and nonsense does not', () => {
    for (const i of WARDROBE) expect(unpackWear(packWear({ [i.slot]: i.id }))).toEqual({ [i.slot]: i.id });
    for (const s of SLOTS) expect(inSlot(s).length).toBeLessThan(32);
    expect(cleanWear({ hat: 'scarf', neck: 'scarf', back: 7, trail: '<b>' })).toEqual({ neck: 'scarf' });
  });
});
