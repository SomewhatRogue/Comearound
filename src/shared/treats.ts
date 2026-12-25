/**
 * Treats: what a dog can pick at a rest in The Drove, or sniff out of a picnic basket on any road.
 * Powerups last the run. The others have charges and a button. Rules only; server/treats.ts does the
 * doing, and both sides work out the three on offer from the same numbers.
 */
import { Rng } from './rng';

export type Perk = 'boots' | 'bark' | 'wind' | 'paws' | 'nose' | 'guard' | 'steady';
export type Trick = 'squeaky' | 'stare' | 'sausage' | 'rolled';
/** The Biscuit Tin works the moment it's picked. */
export type Treat = Perk | Trick | 'tin';

export const PERKS: Perk[] = ['boots', 'bark', 'wind', 'paws', 'nose', 'guard', 'steady'];
export const TRICKS: Trick[] = ['squeaky', 'stare', 'sausage', 'rolled'];

export const TREATS: Record<Treat, { name: string; say: string; uses?: number }> = {
  boots: { name: 'Good Boots', say: 'Mud and water never slow you, and no river can shift you.' },
  bark: { name: 'Big Bark', say: 'Your bark carries half as far again, and comes back sooner.' },
  wind: { name: 'Second Wind', say: 'You get your breath back twice as fast.' },
  paws: { name: 'Soft Paws', say: 'Run right up to them. Sheep hardly mind.' },
  nose: { name: 'Keen Nose', say: 'Strays come to you from much further off, and foxes in hiding show on the map.' },
  guard: { name: 'Guard Dog', say: 'Foxes give you a very wide berth.' },
  steady: { name: 'Steady On', say: 'Thunder does not bother you, or any sheep beside you.' },
  squeaky: { name: 'Squeaky Toy', say: 'Squeak it, and every sheep nearby comes to you.', uses: 3 },
  stare: { name: 'The Stare', say: 'One look, and every sheep nearby stands stock still.', uses: 3 },
  sausage: { name: 'Sausage', say: 'Eat it: flat out for eight seconds, and never puffed.', uses: 2 },
  rolled: { name: 'Something Dead', say: 'Roll in it. Foxes and goats want nothing to do with you.', uses: 2 },
  tin: { name: 'Biscuit Tin', say: 'Rattle it, and two you lost come trotting back.' },
};
export const isTrick = (t: Treat | null | undefined): t is Trick => (TRICKS as string[]).includes(t ?? '');

/** How long and how far they work. */
export const TRICK = { lure: 5, lureRange: 17, stareSec: 6, stareRange: 14, sausageSec: 8, sausageSpeed: 1.18, rolledSec: 20, rolledRange: 17 };
export const PERK = { barkRange: 1.5, barkSooner: 0.6, wind: 2, found: 9, guard: 15, steady: 9, basket: 1.7 };
/** Enough charges to be going on with, never more than this. */
export const MAX_USES = 6;

/** The three this dog is offered after leg `n`: one to use, the rest powerups it hasn't got. `gone`: how many sheep the run has lost. */
export function offerFor(seed: number, n: number, dog: string, has: Perk[], gone: number): Treat[] {
  let h = 2166136261;
  for (const c of `${seed}:${n}:${dog}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rng = new Rng((h >>> 0) % 2147483647);
  const perks: Treat[] = rng.shuffle(PERKS.filter((p) => !has.includes(p)));
  const tricks: Treat[] = rng.shuffle([...TRICKS]);
  // The tin turns up when there's somebody to come back for it.
  const tin = gone >= 2 && rng.next() < Math.min(0.75, 0.25 + gone * 0.08);
  const out: Treat[] = tin ? ['tin'] : [];
  out.push(...perks.slice(0, 2 - out.length), tricks[0]);
  for (const t of tricks.slice(1)) if (out.length < 3) out.push(t);
  return rng.shuffle(out);
}

/** For the wire: powerups as one number. */
export const packPerks = (p: Perk[]): number => p.reduce((n, k) => n | (1 << PERKS.indexOf(k)), 0);
export const unpackPerks = (n: number): Perk[] => PERKS.filter((_, i) => n & (1 << i));
