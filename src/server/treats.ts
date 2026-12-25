/**
 * Treats at work (shared/treats.ts says what they are): the pick between legs of The Drove, picnic
 * baskets on the road, and what happens when a dog uses one. What each powerup changes is read where
 * it matters: dogs.ts (boots, wind, bark, sausage), flock.ts (paws, squeaky, stare), fox.ts, goat.ts.
 */
import { MAX_USES, PERK, PERKS, TREATS, TRICK, TRICKS, isTrick, offerFor, type Perk, type Treat, type Trick } from '../shared/treats';
import { MOOD } from '../shared/valley';
import { activeDogs, sayAll, type Dog, type Room } from './state';

export const has = (d: Dog, p: Perk): boolean => d.perks.includes(p);
/** Nothing in hand. */
export const noTreats = (): Pick<Dog, 'perks' | 'trick' | 'uses' | 'picked' | 'offered' | 'lureT' | 'sausageT' | 'rolledT' | 'used' | 'lastTrick'> => ({ perks: [], trick: null, uses: 0, picked: null, offered: null, lureT: 0, sausageT: 0, rolledT: 0, used: 0, lastTrick: null });
const TIN = 2;
/** Once everybody has chosen, this long to read the card. */
const CHOSEN_SEC = 3;

/** A fresh run: nobody has anything. */
export function startTreats(room: Room): void {
  [room.gone, room.back] = [[], []];
  for (const d of room.dogs.values()) Object.assign(d, { perks: [], trick: null, uses: 0, picked: null, offered: null, lureT: 0, sausageT: 0, rolledT: 0 });
}

/** A new field: whatever was going on has worn off, and there may be a basket about. */
export function layBasket(room: Room): void {
  room.basket = !!room.field.drive?.basket;
  for (const d of room.dogs.values()) Object.assign(d, { picked: null, offered: null, lureT: 0, sausageT: 0, rolledT: 0 });
}

function give(room: Room, d: Dog, t: Treat): void {
  if (t === 'tin') {
    // The two who went most recently.
    room.back.push(...room.gone.splice(-TIN));
  } else if (isTrick(t)) {
    d.uses = Math.min(MAX_USES, (d.trick === t ? d.uses : 0) + TREATS[t].uses!);
    d.trick = t;
  } else if (!has(d, t as Perk)) d.perks.push(t as Perk);
}

const people = (room: Room) => activeDogs(room).filter((d) => !d.bot && !d.token.startsWith('bot-'));

export function pick(room: Room, d: Dog, t: Treat): void {
  if (!room.resting || d.spectator || d.picked || !d.offered?.includes(t)) return;
  give(room, d, t);
  d.picked = t;
}

/** A rest has begun: who's gone for good so far, and the bots help themselves. */
export function startRest(room: Room, left: number[]): void {
  room.resting = true;
  room.gone.push(...left);
  for (const d of activeDogs(room)) {
    [d.picked, d.offered] = [null, offerFor(room.seed, room.fieldIdx, d.id, d.perks, room.gone.length)];
    const perk = d.bot || d.token.startsWith('bot-') ? d.offered!.find((t) => (PERKS as Treat[]).includes(t)) : undefined;
    if (perk) pick(room, d, perk);
  }
}

export function tickRest(room: Room): void {
  if (!room.resting) return;
  const here = people(room).filter((d) => d.connected);
  if (here.length && here.every((d) => d.picked)) room.timeLeft = Math.min(room.timeLeft, CHOSEN_SEC);
  if (room.timeLeft > 0) return;
  // Couldn't decide: the first one it is.
  for (const d of people(room)) if (!d.picked && d.offered) pick(room, d, d.offered[0]);
  room.resting = false;
}

/** Use it. */
export function useTrick(room: Room, d: Dog): void {
  if (!d.trick || d.uses <= 0 || d.spectator || d.frozen > 0 || room.phase !== 'playing') return;
  const t: Trick = d.trick;
  if (t === 'squeaky') d.lureT = TRICK.lure;
  if (t === 'sausage') Object.assign(d, { sausageT: TRICK.sausageSec, winded: false, stamina: 999 });
  if (t === 'rolled') d.rolledT = TRICK.rolledSec;
  if (t === 'stare') for (const s of room.sheep) {
    if (s.lost || s.mood === MOOD.waiting || s.mood === MOOD.carried || s.mood === MOOD.swept || Math.hypot(s.x - d.x, s.z - d.z) > TRICK.stareRange) continue;
    Object.assign(s, { heldT: TRICK.stareSec, startle: 0 });
  }
  d.used++;
  d.lastTrick = t;
  if (--d.uses <= 0) d.trick = null;
}

export function tickTreats(room: Room, dt: number): void {
  const b = room.basket ? room.field.drive?.basket : undefined;
  for (const d of room.dogs.values()) {
    for (const k of ['lureT', 'sausageT', 'rolledT'] as const) d[k] = Math.max(0, d[k] - dt);
    if (!b || !room.basket || d.spectator || d.bot || Math.hypot(d.x - b.x, d.z - b.z) > PERK.basket) continue;
    room.basket = false;
    const t = d.trick && room.rng.next() < 0.5 ? d.trick : room.rng.pick(TRICKS);
    give(room, d, t);
    sayAll(room, `${d.look.name} found a picnic! ${TREATS[t].name}, ${TREATS[t].uses} goes.`);
    room.emit(d.id, { kind: 'got', treat: t });
  }
}

/** The way a squeaky toy pulls: toward the nearest dog who's just squeaked one, stopping short of its feet. */
export function lure(s: { x: number; z: number }, dogs: Dog[]): { d: Dog; ax: number; az: number } | null {
  const d = dogs.filter((q) => q.lureT > 0 && Math.hypot(q.x - s.x, q.z - s.z) < TRICK.lureRange).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
  if (!d) return null;
  const [dx, dz] = [d.x - s.x, d.z - s.z];
  const l = Math.hypot(dx, dz) || 1;
  const k = l > 2.6 ? 7 : -1.5;
  return { d, ax: (dx / l) * k, az: (dz / l) * k };
}
