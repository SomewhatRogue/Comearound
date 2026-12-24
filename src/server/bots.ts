/**
 * Herding bots. The classic sheepdog plan: get behind a group of sheep (on the far side from where
 * it should go), spread out to cover its flanks, then creep in crouched, giving it the eye, so it
 * drifts toward the gate. The open sheep are split into groups; each group gets the nearest free
 * bots (a lone sheep gets one, a big group up to three). Once half the flock is in, the bot nearest
 * the gate keeps it. Spare bots hang back wide so they don't chase sheep round the field.
 * Bots bark rarely (it costs calm points and annoys the goat).
 * In versus, one bot per team may go raiding: it trots through the other team's flock.
 */
import { bridgeEnds, crossesWater, gateOf, inPen, pondSdf, type FieldDef, type Pen } from '../shared/field';
import { MOOD, castOf, inside, nextWay } from '../shared/valley';
import { DOG, GATE, SHEEP } from '../shared/tuning';
import { bark } from './dogs';
import { away, isPenned } from './flock';
import { atGate } from './gate';
import { vanDue } from './traffic';
import { activeDogs, type Dog, type Room, type Sheep } from './state';

/** Sheep closer than this to each other count as one group. */
const LINK = 4.5;

type P = { x: number; z: number };
interface Group { sheep: Sheep[]; c: P; spread: number; dogs: Dog[] }

export function makeBrain(flank: number, raider = false): Dog['bot'] {
  return { flank, barkCd: 4 + flank, raider, lastX: 0, lastZ: 0, stuckT: 0, flipT: 0 };
}

export function tickBot(room: Room, d: Dog, dt: number): void {
  const b = (d.bot ?? d.auto)!;
  const wanted = Math.hypot(d.dx, d.dz) > 0.1 && d.posture !== 'crouch';
  d.dx = d.dz = 0;
  d.wantSprint = d.wantCrouch = false;
  if (room.phase !== 'playing' || d.frozen > 0) return;
  b.barkCd -= dt;
  b.flipT = Math.max(0, b.flipT - dt);
  // Wedged against a fence while trying to walk round? Go round the other way for a bit.
  if (Math.hypot(d.x - b.lastX, d.z - b.lastZ) > 0.6) [b.lastX, b.lastZ, b.stuckT] = [d.x, d.z, 0];
  else if (wanted && (b.stuckT += dt) > 1.5) [b.flipT, b.stuckT] = [3, 0];
  const team = room.mode === 'versus' ? d.team : null;
  if (b.raider && raid(room, d, team, dt)) return;

  // Sorting fields have a pen per colour: each group of sheep goes to its own colour's pen.
  const penOf = (t: 0 | 1 | null) => room.field.pens.find((p) => p.team === null || p.team === t) ?? room.field.pens[0];
  const pen = penOf(room.field.sort ? null : d.team);
  const g = gateOf(pen);
  const mine = room.sheep.filter((s) => !s.lost && s.mood !== MOOD.waiting && (team === null || s.team === team));
  // Strays nobody has found are for players to find.
  const open = mine.filter((s) => !isPenned(room.field, s) && !away(s));
  const mates = activeDogs(room).filter((o) => (o.bot ?? o.auto) && o.team === d.team && !(o.bot ?? o.auto)!.raider);

  // A fox has somebody: the nearest dog goes for it, shouting.
  const fox = room.foxes.find((f) => f.mood === 'drag' && nearestTo(mates, f.x, f.z) === d);
  if (fox) {
    const far = steerTo(d, fox.x, fox.z);
    if (far < 30) {
      d.wantSprint = far > 3 && d.stamina > 5;
      if (far < 7.5 && b.barkCd <= 0 && bark(room, d)) b.barkCd = 3;
      return;
    }
  }

  // The gate keeper: lies down beside the gate, outside, on the side away from the incoming sheep.
  const single = room.mode === 'versus' || room.field.pens.length === 1;
  // Whoever takes the job keeps it: two dogs swapping it back and forth block the gate between them.
  const guard = single && open.length > 0 && open.length < mine.length / 2 && mates.length > 1;
  const keeper = guard ? mates.find((o) => (o.bot ?? o.auto)!.keeping) ?? nearestTo(mates, g.x + g.ox * 2.4, g.z + g.oz * 2.4) : undefined;
  b.keeping = keeper === d;
  if (!open.length || keeper === d) {
    if (!open.length && !single) return;
    const k = open.length ? sideOf(open, g) : b.flank;
    // Tucked against the fence beside the opening, so incoming sheep pass it.
    const off = pen.gateW / 2 + 1;
    if (steerTo(d, g.x + g.ox * 0.9 - g.oz * k * off, g.z + g.oz * 0.9 + g.ox * k * off) < 0.6) {
      d.wantCrouch = true;
      d.rot = Math.atan2(-g.ox, -g.oz);
    }
    return;
  }

  // The goat is standing in our gateway: the nearest bot eases it aside, crouched and staring.
  const goat = room.goats.find((q) => q.mood === 'block' && room.field.pens.some((p) => Math.hypot(q.x - gateOf(p).x, q.z - gateOf(p).z) < 2.5));
  if (goat && nearestTo(mates, goat.x, goat.z) === d) {
    const side = (goat.x - g.x) * -g.oz + (goat.z - g.z) * g.ox >= 0 ? -1 : 1;
    const [sx, sz] = [goat.x - g.oz * side * 1.8 + g.ox * 0.6, goat.z + g.ox * side * 1.8 + g.oz * 0.6];
    if (steerTo(d, sx, sz) < 0.7) {
      steerTo(d, goat.x, goat.z);
      d.wantCrouch = true;
    }
    return;
  }

  // Button can't be pushed, and she isn't work: she trots along behind whoever's nearest. So she
  // never counts as part of the flock, unless she's been left behind, and then one bot goes back.
  const lamb = room.field.drive ? open.find((s) => castOf(s.id)?.habit === 'lamb') : undefined;
  const flock = lamb ? open.filter((s) => s !== lamb) : open;
  // The gate's shut and they're all stood at it: one goes round to open it (giving you the chance first).
  const runner = runnerOf(room, mates);
  if (runner === d) return runJumps(room, d);
  const fetcher = lamb ? fetcherOf(room, lamb, flock, mates.filter((o) => o !== keeper && o !== runner)) : undefined;
  if (lamb && fetcher === d) return lead(room, d, lamb, flock, g);

  const byColour = room.field.sort ? [0, 1].map((t) => groupsOf(open.filter((s) => s.team === t))).flat().sort((a, z) => z.sheep.length - a.sheep.length) : groupsOf(flock);
  const groups = assign(byColour, mates.filter((o) => o !== keeper && o !== fetcher && o !== runner));
  const mineG = groups.find((gr) => gr.dogs.includes(d));
  if (!mineG) {
    // Spare: hang back wide behind the biggest group, crouched.
    const big = groups[0];
    if (!big) return;
    const [hx, hz] = behind(room.field, big.c, unit(pen.x - big.c.x, pen.z - big.c.z), big.spread + 8, b.flank * 5);
    if (steerTo(d, hx, hz) < 0.8) d.wantCrouch = true;
    return;
  }

  const { c, spread } = mineG;
  const i = mineG.dogs.indexOf(d);
  const n = mineG.dogs.length;
  const flank = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
  const myPen = room.field.sort ? penOf(mineG.sheep[0].team) : quotaPens(room, groups).get(mineG) ?? pen;
  // The post van's about due, and they're not on the road yet: lie down and let it go by.
  const road = room.field.drive?.roads.find((r) => r.kind === 'van' && c.z > r.z && c.z - r.z < spread + 9);
  if (road && vanDue(room, road.z) && !mineG.sheep.some((s) => Math.abs(s.z - road.z) < 3.2)) return void (d.wantCrouch = true);
  // Stood at a shut gate: settle behind them and mind them.
  if (atGate(room, c.z)) {
    const [hx, hz] = behind(room.field, c, [0, -1], spread + 4.5, flank * 5);
    if (flankTo(d, hx, hz, c, spread + 4.5, false), Math.hypot(hx - d.x, hz - d.z) < 1.4) [d.dx, d.dz, d.wantCrouch] = [0, 0, true];
    return;
  }
  // The Long Drive: along the valley a stretch at a time, then into the fold.
  const next = room.field.drive ? nextWay(room.field.drive, c.z) : null;
  const target = viaBridge(room.field, c, next ?? approach(myPen, c));
  let u = unit(target.x - c.x, target.z - c.z);
  // In place, pushing, and they're not budging (pinned on something): try from one side, then the other.
  if (Math.hypot(c.x - (b.groupX ?? 99), c.z - (b.groupZ ?? 99)) > 0.8) [b.groupX, b.groupZ, b.pinnedT] = [c.x, c.z, 0];
  else if (d.posture === 'crouch') b.pinnedT = (b.pinnedT ?? 0) + dt;
  if ((b.pinnedT ?? 0) > 3.5) [b.angleT, b.angle, b.pinnedT] = [3, -(b.angle ?? -1.1), 0];
  if ((b.angleT = Math.max(0, (b.angleT ?? 0) - dt)) > 0) {
    const [cs, sn] = [Math.cos(b.angle!), Math.sin(b.angle!)];
    u = [u[0] * cs - u[1] * sn, u[0] * sn + u[1] * cs];
  }
  const fan = flank * (spread * 0.9 + 1.2);
  const [px, pz] = behind(room.field, c, u, spread + 3, fan);
  const [qx, qz] = behind(room.field, c, u, spread + 1.4, fan * 0.8);
  const far = Math.hypot(px - d.x, pz - d.z);
  const close = Math.hypot(qx - d.x, qz - d.z);

  if (far > 2 && !(d.posture === 'crouch' && close < 3.5)) {
    // The outrun: swing wide so the walk round doesn't push the sheep the wrong way.
    flankTo(d, px, pz, c, spread + SHEEP.flight.walk + 0.3, b.flipT > 0);
    d.wantSprint = far > 12 && d.stamina > 30 && Math.hypot(c.x - d.x, c.z - d.z) > spread + SHEEP.flight.sprint + 1;
  } else {
    // In position: keep a steady distance behind the group, crouched, giving it the eye.
    // As the sheep ease away the spot moves forward, so the dog follows them in.
    steerTo(d, qx, qz);
    d.wantCrouch = true;
    if (close < 0.3) d.rot = Math.atan2(c.x - d.x, c.z - d.z);
  }

  // Bark now and then, only from right behind a group that's still far from the pen, so the
  // scatter goes the right way (and the goat is listening, and barks cost calm points).
  const lined = d.posture === 'crouch' && close < 1.2;
  if (lined && b.barkCd <= 0 && Math.hypot(myPen.x - c.x, myPen.z - c.z) > 10 && room.rng.next() < 0.08 * dt) {
    bark(room, d);
    b.barkCd = 10;
  }
}

/** Who's going round to open the gate: whoever's nearest the jumps, once the flock's been stood there a bit. */
function runnerOf(room: Room, bots: Dog[]): Dog | undefined {
  const g = room.shut ? room.field.drive?.gate : undefined;
  const you = activeDogs(room).some((o) => !o.bot && !o.auto && o.connected);
  const due = !!g && room.waitT > (you ? GATE.botAfterYou : GATE.botAfter);
  const who = due ? bots.find((o) => (o.bot ?? o.auto)!.running) ?? nearestTo(bots, g.run.x, g.run.from) : undefined;
  for (const o of bots) (o.bot ?? o.auto)!.running = o === who;
  return who;
}

/** Over the jumps, out the far end, and back to the bell. */
function runJumps(room: Room, d: Dog): void {
  const { run, bell } = room.field.drive!.gate!;
  const side = Math.sign(bell.x - run.x);
  const across = (d.x - run.x) * side;
  // Through, and round the end of the strip's wall to the bell.
  if (d.z < bell.z + 0.6 && across > run.half + 0.9) steerTo(d, bell.x, bell.z);
  else if (d.z < run.to - 0.7) steerTo(d, run.x + side * (run.half + 1.7), run.to - 1.5);
  else if (across > run.half || d.z > run.from + 2.4) steerTo(d, run.x, run.from + 1.9);
  // In the strip: get on the middle line, then straight up it.
  else if (Math.abs(across) > 0.4) steerTo(d, run.x, d.z - 0.5);
  else steerTo(d, run.x, run.to - 1.6);
}

/** Which bot is seeing to Button: nobody while she's with the flock or a player, else the nearest (who then finishes the job). */
function fetcherOf(room: Room, lamb: Sheep, flock: Sheep[], bots: Dog[]): Dog | undefined {
  const on = bots.find((o) => (o.bot ?? o.auto)!.fetching);
  const gap = Math.min(...flock.map((s) => Math.hypot(s.x - lamb.x, s.z - lamb.z)));
  const minded = activeDogs(room).some((o) => !o.bot && !o.auto && Math.hypot(o.x - lamb.x, o.z - lamb.z) < 8);
  const lost = flock.length > 0 ? !minded && gap > (on ? 5 : 13) : true;
  const who = lost ? on ?? nearestTo(bots, lamb.x, lamb.z) : undefined;
  for (const o of bots) (o.bot ?? o.auto)!.fetching = o === who;
  return who;
}

/** Go and get Button, then walk on with her trotting behind: back to the flock, or home if they're all in. */
function lead(room: Room, d: Dog, lamb: Sheep, flock: Sheep[], g: { x: number; z: number; ox: number; oz: number }): void {
  if (Math.hypot(lamb.x - d.x, lamb.z - d.z) > 3.6) return void steerTo(d, lamb.x, lamb.z);
  const to = flock.length ? centroid(flock) : { x: g.x + g.ox * 0.6, z: g.z + g.oz * 0.6 };
  // The next bend from where the dog is, not from where she is: she's always a step behind, and
  // waiting at a bend for her to pass it first means waiting for ever.
  const on = to.z < d.z - 6 ? nextWay(room.field.drive!, d.z) ?? to : to;
  const go = viaBridge(room.field, lamb, on);
  steerTo(d, go.x, go.z);
}

/** Versus raider: trot circles through the other team's flock, with the odd bark. */
function raid(room: Room, d: Dog, team: 0 | 1 | null, dt: number): boolean {
  const theirs = room.sheep.filter((s) => s.team !== team && s.team !== null && !isPenned(room.field, s));
  if (!theirs.length) return false;
  const c = centroid(theirs);
  const a = room.clock * 0.8 + Number(d.id.slice(1));
  steerTo(d, c.x + Math.cos(a) * 2, c.z + Math.sin(a) * 2);
  d.wantSprint = d.stamina > 40;
  if (d.bot!.barkCd <= 0 && Math.hypot(c.x - d.x, c.z - d.z) < 4 && room.rng.next() < 0.5 * dt) {
    bark(room, d);
    d.bot!.barkCd = 6;
  }
  return true;
}

/** Split sheep into groups: anyone within LINK of a member joins. Biggest first. */
function groupsOf(sheep: Sheep[]): Group[] {
  const left = new Set(sheep);
  const out: Group[] = [];
  for (const seed of sheep) {
    if (!left.has(seed)) continue;
    left.delete(seed);
    const members = [seed];
    for (let k = 0; k < members.length; k++) {
      for (const o of left) {
        if (Math.hypot(o.x - members[k].x, o.z - members[k].z) < LINK) {
          left.delete(o);
          members.push(o);
        }
      }
    }
    const c = centroid(members);
    out.push({ sheep: members, c, spread: Math.min(6, Math.max(1, ...members.map((s) => Math.hypot(s.x - c.x, s.z - c.z)))), dogs: [] });
  }
  return out.sort((a, b) => b.sheep.length - a.sheep.length);
}

/** Every group gets its nearest free bot (biggest group first), then big groups get more. */
function assign(groups: Group[], bots: Dog[]): Group[] {
  const free = new Set(bots);
  const cap = (gr: Group) => (gr.sheep.length <= 2 ? 1 : gr.sheep.length <= 5 ? 2 : 3);
  for (let round = 0; round < 3 && free.size; round++) {
    for (const gr of groups) {
      if (!free.size || gr.dogs.length >= cap(gr) || gr.dogs.length > round) continue;
      const d = nearestTo([...free], gr.c.x, gr.c.z)!;
      free.delete(d);
      gr.dogs.push(d);
    }
  }
  // Keep each group's dogs in a stable order so flanks don't swap every tick.
  for (const gr of groups) gr.dogs.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  return groups;
}

function steerTo(d: Dog, x: number, z: number): number {
  const dx = x - d.x;
  const dz = z - d.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.3) [d.dx, d.dz] = [0, 0];
  else [d.dx, d.dz] = [dx / dist, dz / dist];
  return dist;
}

/**
 * Get to (x, z) the way a sheepdog does: never straight through the group, but round it on a
 * wide arc (come-bye or away, whichever is shorter), outside its flight zone R.
 */
function flankTo(d: Dog, x: number, z: number, c: P, R: number, flip: boolean): void {
  const r = Math.hypot(d.x - c.x, d.z - c.z);
  const ad = Math.atan2(d.z - c.z, d.x - c.x);
  const ap = Math.atan2(z - c.z, x - c.x);
  let diff = ap - ad;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (!flip && (Math.abs(diff) < 0.35 || r > R + 4)) {
    goAround(d, x, z, c, R - 2);
    return;
  }
  // Round the arc: tangent in the shorter direction (or the other way, if that one is blocked),
  // plus a nudge back out to radius R.
  const sgn = Math.sign(diff) * (flip ? -1 : 1) || 1;
  const [rx, rz] = [(d.x - c.x) / (r || 1), (d.z - c.z) / (r || 1)];
  const [tx, tz] = [-rz * sgn, rx * sgn];
  const out = Math.max(-1, Math.min(1.5, (R - r) / 1.5));
  [d.dx, d.dz] = unit(tx + rx * out, tz + rz * out);
}

/** Walk to (x, z) without cutting through the group at c with radius r. */
function goAround(d: Dog, x: number, z: number, c: P, r: number): number {
  const dist = steerTo(d, x, z);
  const tx = c.x - d.x;
  const tz = c.z - d.z;
  const along = tx * d.dx + tz * d.dz;
  const perp = Math.abs(tx * d.dz - tz * d.dx);
  if (along > 0 && along < dist && perp < r + 2) {
    const side = tx * d.dz - tz * d.dx > 0 ? 1 : -1;
    [d.dx, d.dz] = unit(d.dx * 0.4 + d.dz * side, d.dz * 0.4 - d.dx * side);
  }
  return dist;
}

/**
 * The spot behind the group (opposite where it should go), fanned out by flank. When that spot
 * is outside the fence or in the pen (the group is against it), swing round until it fits:
 * pushing sheep along a fence is how you get them out of a corner.
 */
function behind(f: FieldDef, h: P, [ux, uz]: [number, number], back: number, fan: number): [number, number] {
  const m = 1.2;
  for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [vx, vz] = [ux * c - uz * s, ux * s + uz * c];
    const x = h.x - vx * back - vz * fan;
    const z = h.z - vz * back + vx * fan;
    if (Math.abs(x) < f.w / 2 - m && Math.abs(z) < f.d / 2 - m && standable(f, x, z)) return [x, z];
  }
  return [h.x - ux * back, h.z - uz * back];
}

/** Can a dog stand here: not in a pen, a pond or a tree. */
function standable(f: FieldDef, x: number, z: number): boolean {
  const r = DOG.radius + 0.3;
  if (f.drive && inside(f.drive, x, z) < r) return false;
  if (f.pens.some((p) => Math.abs(x - p.x) < p.w / 2 + r && Math.abs(z - p.z) < p.d / 2 + r)) return false;
  return pondSdf(f, x, z) >= r && !f.obstacles.some((o) => o.kind !== 'pond' && Math.hypot(x - o.x, z - o.z) < o.r + r);
}

/**
 * Where to drive a group next: round the pen's corner if it is beside or behind the pen, then out
 * in front of the gate, then straight in.
 */
function approach(pen: Pen, c: P): P {
  const g = gateOf(pen);
  const front = { x: g.x + g.ox * 3, z: g.z + g.oz * 3 };
  const out = (c.x - pen.x) * g.ox + (c.z - pen.z) * g.oz;
  const [sx, sz] = [-g.oz, g.ox];
  const side = (c.x - pen.x) * sx + (c.z - pen.z) * sz;
  const halfOut = (g.ox ? pen.w : pen.d) / 2;
  const halfSide = (g.ox ? pen.d : pen.w) / 2;
  if (out < halfOut + 1 && Math.abs(side) < halfSide + 3 && crosses(c, front, pen, 1)) {
    const sgn = side >= 0 ? 1 : -1;
    const along = out < -halfOut + 1 ? 0 : halfOut + 2.5;
    return { x: pen.x + sx * sgn * (halfSide + 3.5) + g.ox * along, z: pen.z + sz * sgn * (halfSide + 3.5) + g.oz * along };
  }
  const lined = Math.abs(side) < pen.gateW * 0.6 && out > 0;
  return lined || Math.hypot(front.x - c.x, front.z - c.z) < 1.5 ? { x: pen.x, z: pen.z } : front;
}

/** Does the straight line a to b pass through the pen (grown by m)? Slab test. */
function crosses(a: P, b: P, pen: Pen, m: number): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [p, q, lo, hi] of [[a.x, b.x, pen.x - pen.w / 2 - m, pen.x + pen.w / 2 + m], [a.z, b.z, pen.z - pen.d / 2 - m, pen.z + pen.d / 2 + m]]) {
    const dd = q - p;
    if (Math.abs(dd) < 1e-9) {
      if (p < lo || p > hi) return false;
      continue;
    }
    let [ta, tb] = [(lo - p) / dd, (hi - p) / dd];
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Challenge fields: which pen each group should go to. Biggest groups first, each to the nearest
 * pen that still has room for it (or, failing that, the pen with the most room left).
 */
function quotaPens(room: Room, groups: Group[]): Map<Group, Pen> {
  const out = new Map<Group, Pen>();
  if (!room.field.pens.some((p) => p.quota !== undefined)) return out;
  const left = new Map(room.field.pens.map((p) => [p, (p.quota ?? 0) - room.sheep.filter((s) => !s.lost && inPen(p, s.x, s.z)).length]));
  for (const gr of groups) {
    const open = [...left.entries()].filter(([, n]) => n > 0);
    if (!open.length) break;
    const fits = open.filter(([, n]) => n >= gr.sheep.length);
    const pool = fits.length ? fits : open.sort((a, z) => z[1] - a[1]).slice(0, 1);
    const [p] = pool.sort((a, z) => Math.hypot(a[0].x - gr.c.x, a[0].z - gr.c.z) - Math.hypot(z[0].x - gr.c.x, z[0].z - gr.c.z))[0];
    out.set(gr, p);
    left.set(p, left.get(p)! - gr.sheep.length);
  }
  return out;
}

/** If the way to `target` crosses a stream, go by the best bridge: to its near end, then over. */
function viaBridge(f: FieldDef, c: P, target: P): P {
  if (!f.streams?.length || !crossesWater(f, c, target)) return target;
  let best: { score: number; go: P } | null = null;
  for (const s of f.streams) {
    for (const br of s.bridges) {
      // A ford: in at the top of it, because you come out further down.
      const e = bridgeEnds(s, br.ford ? { ...br, x: br.x - Math.sign(s.current ?? 0) * 3 } : br);
      // Which end is on our bank?
      const [near, far] = crossesWater(f, c, e.a) ? [e.b, e.a] : [e.a, e.b];
      if (crossesWater(f, c, near)) continue;
      const score = Math.hypot(near.x - c.x, near.z - c.z) + Math.hypot(target.x - far.x, target.z - far.z);
      const atNear = Math.hypot(near.x - c.x, near.z - c.z) < 2.2;
      if (!best || score < best.score) best = { score, go: atNear ? far : near };
    }
  }
  return best?.go ?? target;
}

function centroid(s: P[]): P {
  return { x: s.reduce((a, o) => a + o.x, 0) / s.length, z: s.reduce((a, o) => a + o.z, 0) / s.length };
}

function nearestTo(dogs: Dog[], x: number, z: number): Dog | undefined {
  return dogs.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
}

function unit(x: number, z: number): [number, number] {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

/** Which side of the gate the open sheep mostly are on: the keeper waits on the other side. */
function sideOf(open: Sheep[], g: { x: number; z: number; ox: number; oz: number }): number {
  const s = open.reduce((n, o) => n + (o.x - g.x) * -g.oz + (o.z - g.z) * g.ox, 0);
  return s >= 0 ? -1 : 1;
}
