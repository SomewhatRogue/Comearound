/**
 * The flock. Each sheep grazes toward its own patch, sticks with its neighbours, and moves away
 * from dogs. How far away a dog can be and still move it depends on the dog:
 * - walking or sprinting dogs push hard and make sheep nervous
 * - a crouched dog can get close; facing sheep while crouched (the eye) eases them away, calmly
 * - a dog lying down calms everything around it
 * - a bark kicks every sheep in earshot away fast and makes them panic
 * Penned sheep are calmer, so a held pen stays held.
 */
import { currentAt, distToSeg, gateOf, inMud, inPen, jumpableHalf, outOfField, type FieldDef } from '../shared/field';
import { DOG, FOUND_AT, GOAT, HAZARD, SHEEP, WEATHER } from '../shared/tuning';
import { MOOD, castOf, leftAt, nextWay, rightAt } from '../shared/valley';
import { habit, insideDrive } from './cast';
import { hazardForces } from './hazards';
import { foxPush } from './fox';
import { tickSwept, tickWade } from './river';
import { trafficPush } from './traffic';
import { isDown } from './dogs';
import { inLineup } from './lobby';
import { clampLen, collide, separate } from './physics';
import { sayAll, type Dog, type Room, type Sheep } from './state';
import { PERK, TRICK } from '../shared/treats';
import { has, lure } from './treats';

/** Soft paws: how much closer a dog can come than usual. */
const SOFT = { walk: 0.62, sprint: 0.5 };

export function spawnFlock(room: Room): Sheep[] {
  const out: Sheep[] = [];
  let id = 1;
  room.field.flocks.forEach((f, k) => {
    // The Drove: whoever got home last time sets off this time.
    const ids = f.ids ?? (k === 0 ? room.carry : null);
    for (let i = 0; i < (ids?.length ?? f.n); i++) {
      const a = room.rng.next() * Math.PI * 2;
      const r = f.stray ? 0 : Math.sqrt(room.rng.next()) * Math.max(2.5, Math.sqrt(ids?.length ?? 0) * 0.75);
      const x = f.x + Math.cos(a) * r;
      const z = f.z + Math.sin(a) * r;
      out.push({ id: ids?.[i] ?? id++, x, z, vx: 0, vz: 0, rot: room.rng.range(-3, 3), fear: 0, startle: 0, team: f.team, wx: x, wz: z, wanderT: room.rng.range(0, 4), lost: false, ...(f.stray ? { mood: MOOD.waiting } : {}) });
    }
  });
  return out;
}

/** Does this sheep count as penned: inside a pen that scores for its team. */
export function isPenned(field: FieldDef, s: { x: number; z: number; team: 0 | 1 | null }): boolean {
  return field.pens.some((p) => (p.team === null || p.team === s.team) && inPen(p, s.x, s.z));
}

export function tickFlock(room: Room, dt: number): void {
  // Dogs standing in the lobby's row are only waiting: the sheep pay them no attention.
  const dogs = [...room.dogs.values()].filter((d) => !d.spectator && !inLineup(room, d));
  const flock = room.sheep;
  const before = flock.map((s) => ({ x: s.x, z: s.z }));
  const pennedNow = flock.map((s) => isPenned(room.field, s));
  for (const s of flock) {
    if (s.lost || s.mood === MOOD.carried) continue;
    if (s.mood === MOOD.swept) {
      tickSwept(room, s, dt);
      continue;
    }
    if (s.mood === MOOD.waiting) {
      waitToBeFound(room, s, dogs, dt);
      continue;
    }
    const penned = pennedNow[flock.indexOf(s)];
    s.heldT = Math.max(0, (s.heldT ?? 0) - dt);
    const toy = lure(s, dogs);
    const hb = habit(room, s, dogs, penned, dt);
    const calm = penned ? SHEEP.pennedCalm : 1;
    let ax = 0;
    let az = 0;
    let push = 0;

    // Neighbours: stay together, don't crowd, move the same way.
    let cx = 0, cz = 0, n = 0, vx = 0, vz = 0;
    let near: { x: number; z: number } | null = null;
    let nearD = Infinity;
    for (const o of flock) {
      // Sheep on the other side of a pen fence aren't company.
      if (o === s || o.lost || pennedNow[flock.indexOf(o)] !== penned) continue;
      const dx = o.x - s.x;
      const dz = o.z - s.z;
      const d = Math.hypot(dx, dz);
      // Button trotting after a dog isn't going anywhere the others should follow (cast.ts).
      const company = o.mood !== MOOD.following && !away(o);
      if (company && d < nearD) [near, nearD] = [o, d];
      if (company && d < SHEEP.cohesion) {
        cx += o.x; cz += o.z; vx += o.vx; vz += o.vz; n++;
      }
      if (d < SHEEP.separation && d > 1e-4) {
        ax -= (dx / d) * (SHEEP.separation - d) * 6;
        az -= (dz / d) * (SHEEP.separation - d) * 6;
      }
    }
    if (n) {
      // Frightened sheep bunch up tighter.
      const pull = (0.6 + 1.4 * s.fear) * hb.company;
      ax += (cx / n - s.x) * pull + (vx / n - s.vx) * 0.5 * hb.company;
      az += (cz / n - s.z) * pull + (vz / n - s.vz) * 0.5 * hb.company;
    } else if (!penned) {
      // A sheep on its own wants to be back with the others. If the others are all penned, it
      // heads for the way in (it still runs from dogs, so it can be steered).
      if (!near) {
        const home = room.field.pens.find((p) => p.team === null || p.team === s.team);
        if (home) {
          const g = gateOf(home);
          near = { x: g.x + g.ox * 2, z: g.z + g.oz * 2 };
          nearD = Math.hypot(near.x - s.x, near.z - s.z) || 1;
        }
      }
      // Left a long way behind on the drive: come on up the lane, rather than straight at a wall.
      const up = room.field.drive && near && nearD > 10 && near.z < s.z - 6 ? nextWay(room.field.drive, s.z) : null;
      if (up) [near, nearD] = [up, Math.hypot(up.x - s.x, up.z - s.z) || 1];
      if (near && nearD > 1) {
        ax += ((near.x - s.x) / nearD) * SHEEP.lonely * hb.company;
        az += ((near.z - s.z) / nearD) * SHEEP.lonely * hb.company;
      }
    }

    // Follow the leaders: near an open gate with sheep already inside, the rest want in too.
    if (!penned) {
      for (const p of room.field.pens) {
        if (p.team !== null && p.team !== s.team) continue;
        const g = gateOf(p);
        const gd = Math.hypot(s.x - g.x, s.z - g.z);
        if (gd < SHEEP.followRange && flock.some((o, k) => pennedNow[k] && o.team === s.team && inPen(p, o.x, o.z))) {
          // Off to the side of the opening: line up on the gate first, then go in.
          const lat = Math.abs((s.x - g.x) * g.oz - (s.z - g.z) * g.ox);
          const aim = lat > p.gateW / 2 - 0.4 ? { x: g.x + g.ox * 1.2, z: g.z + g.oz * 1.2 } : p;
          const [tx, tz] = [aim.x - s.x, aim.z - s.z];
          const tl = Math.hypot(tx, tz) || 1;
          ax += (tx / tl) * SHEEP.follow;
          az += (tz / tl) * SHEEP.follow;
        }
      }
    }

    // Dogs.
    if (toy) [ax, az, push] = [ax + toy.ax, az + toy.az, 0.6];
    for (const d of dogs) {
      // You don't run from a squeaky toy.
      if (d.lureT > 0 && toy) continue;
      const soft = has(d, 'paws');
      const dx = s.x - d.x;
      const dz = s.z - d.z;
      const dist = Math.hypot(dx, dz) || 1e-3;
      const down = isDown(d);
      if (down && dist < DOG.calmRadius) s.fear = Math.max(0, s.fear - 0.6 * dt);
      const flight = (down ? SHEEP.flight.down : SHEEP.flight[d.posture]) * calm * (d.posture === 'sprint' ? Math.max(hb.flight, 0.6) : hb.flight) * (soft && d.posture !== 'crouch' ? SOFT[d.posture] : 1) * (d.rolledT > 0 ? 1.2 : 1);
      if (dist < flight) {
        const k = 1 - dist / flight;
        const strength = d.posture === 'sprint' ? (soft ? 5 : 9) : d.posture === 'crouch' ? 4 : 6.5;
        ax += (dx / dist) * k * strength;
        az += (dz / dist) * k * strength;
        push = Math.max(push, k);
        if (d.posture !== 'crouch') s.fear = Math.min(1, s.fear + k * (d.posture === 'sprint' ? 1.6 : 0.7) * (soft ? 0.3 : 1) * dt);
      }
      // The eye: crouched and facing them, a dog moves sheep without scaring them.
      if (d.posture === 'crouch' && hb.flight > 0 && dist < DOG.eyeRange) {
        const fx = Math.sin(d.rot);
        const fz = Math.cos(d.rot);
        const cos = (fx * -dx + fz * -dz) / dist;
        if (cos < -Math.cos(DOG.eyeCone)) {
          const k = 1 - dist / DOG.eyeRange;
          ax += (dx / dist) * DOG.eyePush * (0.5 + k);
          az += (dz / dist) * DOG.eyePush * (0.5 + k);
          push = Math.max(push, 0.35);
        }
      }
    }

    // Goats, brambles, the wind, frights (hazards.ts).
    const hf = hazardForces(room, s, dogs, penned, dt, hb.spook);
    ax += hf.ax;
    az += hf.az;
    push = Math.max(push, hf.push);
    // Her own ideas (named sheep, cast.ts), the fox, and the traffic.
    ax += hb.ax;
    az += hb.az;
    if (hb.ax || hb.az) push = Math.max(push, 0.12);
    const fx = foxPush(room, s);
    ax += fx.ax;
    az += fx.az;
    push = Math.max(push, fx.push);
    const tr = trafficPush(room, s);
    az += tr.az;
    push = Math.max(push, tr.push);

    // Barks and bleats: a kick away and a fright.
    for (const nz of room.noises) {
      const dx = s.x - nz.x;
      const dz = s.z - nz.z;
      const d = Math.hypot(dx, dz) || 1e-3;
      if (nz.kind === 'thunder') {
        // (Not with a steady dog beside them.)
        if (dogs.some((q) => has(q, 'steady') && Math.hypot(q.x - s.x, q.z - s.z) < PERK.steady)) continue;
        // Lightning: everyone panics and runs from where it struck, pen or no pen.
        if (d < WEATHER.strikeRadius) {
          const k = WEATHER.strikeKick * (1 - d / WEATHER.strikeRadius) * (penned ? 0.5 : 1) + 1.5;
          s.vx += (dx / d) * k;
          s.vz += (dz / d) * k;
          s.startle = 1;
          s.fear = 1;
        }
        continue;
      }
      const r = nz.kind === 'bark' ? SHEEP.barkRadius * (nz.far ?? 1) : GOAT.bleatRadius;
      if (d > r) continue;
      const kick = (nz.kind === 'bark' ? SHEEP.barkKick : GOAT.bleatKick) * (1 - d / r) * Math.min(1, calm * (nz.power ?? 1)) * (nz.kind === 'bark' ? hb.kick : 1);
      s.vx += (dx / d) * kick;
      s.vz += (dz / d) * kick;
      if (nz.kind === 'bark' && !hb.kick) continue;
      s.startle = Math.max(s.startle, 1 - d / r);
      s.fear = Math.min(1, s.fear + (nz.kind === 'bark' ? 0.8 : 1) * (1 - d / r) * Math.min(1, calm * (nz.power ?? 1)));
    }

    // Graze: drift toward a patch of grass near where the flock is, or around the pen when penned.
    s.wanderT -= dt;
    if (s.wanderT <= 0) {
      s.wanderT = room.rng.range(3, 7);
      const pen = penned ? room.field.pens.find((p) => inPen(p, s.x, s.z)) : null;
      [s.wx, s.wz] = pen ? [pen.x + room.rng.range(-pen.w / 3, pen.w / 3), pen.z + room.rng.range(-pen.d / 3, pen.d / 3)] : [s.x + room.rng.range(-2.5, 2.5), s.z + room.rng.range(-2.5, 2.5)];
      // Grass by the outer fence is no better than anywhere: graze a little way in from it.
      if (!pen) [s.wx, s.wz] = [clampIn(s.wx, room.field.w / 2 - 2.2), clampIn(s.wz, room.field.d / 2 - 2.2)];
      if (!pen) [s.wx, s.wz] = insideDrive(room, s.wx, s.wz, s);
    }

    // Off the walls: a sheep left up against a hard edge for a couple of seconds eases back out
    // into the open, so a flock driven onto the fence can be got off it again. Not while a dog
    // is driving it (push), and never out of a pen.
    const wall = penned ? null : nearestWall(room.field, s.x, s.z);
    s.wallT = wall && wall.d < 1.4 && push < 0.3 ? (s.wallT ?? 0) + dt : Math.max(0, (s.wallT ?? 0) - dt * 2);
    if (wall && s.wallT > SHEEP.wallSettle) {
      const k = Math.min(1, (s.wallT - SHEEP.wallSettle) / 2) * SHEEP.wallEase;
      ax += wall.nx * k;
      az += wall.nz * k;
    }
    // A fright keeps them running for a moment after the noise.
    s.startle = Math.max(0, s.startle - dt * 0.8);
    push = Math.max(push, s.startle * 0.8);
    if (push < 0.05) {
      const gx = s.wx - s.x;
      const gz = s.wz - s.z;
      const gd = Math.hypot(gx, gz);
      if (gd > 0.3) {
        ax += (gx / gd) * 1.2;
        az += (gz / gd) * 1.2;
      }
    }

    // Pushed straight at a rock, a tree or a bale: slip round it rather than stand there pinned.
    for (const o of room.field.obstacles) {
      if (o.kind === 'pond' || o.kind === 'bramble') continue;
      const [dx, dz] = [o.x - s.x, o.z - s.z];
      const d = Math.hypot(dx, dz) || 1e-3;
      const edge = d - o.r - SHEEP.radius;
      const into = (ax * dx + az * dz) / d;
      if (edge > 0.9 || into <= 0) continue;
      const [nx, nz] = [dx / d, dz / d];
      const side = Math.abs(ax * nz - az * nx) > 0.05 * into ? Math.sign(ax * nz - az * nx) : s.id % 2 ? 1 : -1;
      const k = into * (1 - Math.max(0, edge) / 0.9);
      ax += -nx * k * 0.8 + nz * side * k * 1.1;
      az += -nz * k * 0.8 - nx * side * k * 1.1;
    }

    // The same with a log or a low wall across the way: along it, to whichever end is nearer.
    for (const l of room.field.lowFences ?? []) {
      const [ex, ez] = [l.b[0] - l.a[0], l.b[1] - l.a[1]];
      const len = Math.hypot(ex, ez) || 1;
      const t = Math.max(0, Math.min(1, ((s.x - l.a[0]) * ex + (s.z - l.a[1]) * ez) / (len * len)));
      const [dx, dz] = [l.a[0] + ex * t - s.x, l.a[1] + ez * t - s.z];
      const d = Math.hypot(dx, dz) || 1e-3;
      const into = (ax * dx + az * dz) / d;
      if (d > jumpableHalf(l) + SHEEP.radius + 0.7 || into <= 0) continue;
      const along = (ax * ex + az * ez) / len;
      const way = (Math.abs(along) > 0.6 * into ? Math.sign(along) : t > 0.5 ? 1 : -1) * into * 1.1;
      ax += (ex / len) * way - (dx / d) * into * 0.5;
      az += (ez / len) * way - (dz / d) * into * 0.5;
    }

    // Stared at: not a hoof moves (unless she's stood in a river).
    if (s.heldT > 0 && !currentAt(room.field, s.x, s.z)) [ax, az, push, s.startle, s.vx, s.vz, s.fear] = [0, 0, 0, 0, s.vx * Math.exp(-dt * 9), s.vz * Math.exp(-dt * 9), Math.max(0, s.fear - dt)];
    // Integrate: scared sheep run, calm sheep amble.
    s.vx = (s.vx + ax * dt) * Math.exp(-dt * (push > 0 ? 1.2 : 2.4));
    s.vz = (s.vz + az * dt) * Math.exp(-dt * (push > 0 ? 1.2 : 2.4));
    const max = Math.max(hb.speed, toy ? 1 : 0) * (push > 0 || s.fear > 0.3 ? SHEEP.flee * (0.6 + 0.4 * Math.max(s.fear, push)) : SHEEP.graze * 2) * (inMud(room.field, s.x, s.z) ? HAZARD.mudSlow : 1);
    [s.vx, s.vz] = clampLen(s.vx, s.vz, max);
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (room.phase === 'playing') tickWade(room, s, dt);
    if (s.mood === MOOD.swept as number) continue;
    const [hx, hz] = [s.x, s.z];
    [s.x, s.z] = collide(room.field, s.x, s.z, SHEEP.radius, { from: before[flock.indexOf(s)], leak: true, closed: room.closedPens, shut: room.shut });
    // Hitting a fence stops you going into it (no pressing on through it forever).
    const [cx2, cz2] = [s.x - hx, s.z - hz];
    const cl = Math.hypot(cx2, cz2);
    if (cl > 1e-5) {
      const into = (s.vx * cx2 + s.vz * cz2) / cl;
      if (into < 0) [s.vx, s.vz] = [s.vx - (into * cx2) / cl, s.vz - (into * cz2) / cl];
    }
    if (Math.hypot(s.vx, s.vz) > 0.15) s.rot = Math.atan2(s.vx, s.vz);
    s.fear = Math.max(0, s.fear - 0.12 * dt);
  }
  const live = flock.filter((s) => !s.lost && s.mood !== MOOD.carried && s.mood !== MOOD.swept);
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) separate(live[i], live[j], SHEEP.radius * 2);
  // Sheep give way to dogs entirely (a dog can stand in a gap and block it).
  // (Dogs waiting in the lobby's row included: sheep don't fear them, but don't walk through them.)
  const bodies = [...room.dogs.values()].filter((d) => !d.spectator);
  for (const s of live) for (const d of bodies) separate(s, d, SHEEP.radius + DOG.radius, 1);
  // Being shoved never puts a sheep through a fence.
  flock.forEach((s, i) => {
    if (s.lost || s.mood === MOOD.carried || s.mood === MOOD.swept) return;
    [s.x, s.z] = collide(room.field, s.x, s.z, SHEEP.radius, { from: before[i], leak: true, closed: room.closedPens, shut: room.shut });
    // Out through a gap in the fence: gone.
    if (outOfField(room.field, s.x, s.z, 1.2)) {
      s.lost = true;
      if (room.phase === 'playing') for (const d of dogs) room.emit(d.id, { kind: 'toast', text: 'A sheep got out through the broken fence!' });
    }
  });
}

/** Not with the flock: a stray nobody's found yet, or one a fox has hold of, or one going down the river. */
export const away = (s: Sheep): boolean => s.mood === MOOD.waiting || s.mood === MOOD.carried || s.mood === MOOD.swept;

/** A stray stands about where she got to until a dog comes for her. Then she's one of yours. */
function waitToBeFound(room: Room, s: Sheep, dogs: Dog[], dt: number): void {
  s.wanderT -= dt;
  if (s.wanderT <= 0) [s.wanderT, s.rot] = [room.rng.range(2, 5), s.rot + room.rng.range(-1.2, 1.2)];
  // A keen nose, or a squeak, and she comes to you.
  const by = dogs.find((d) => Math.hypot(d.x - s.x, d.z - s.z) < (d.lureT > 0 ? TRICK.lureRange : has(d, 'nose') ? PERK.found : FOUND_AT));
  if (!by || room.phase !== 'playing') return;
  Object.assign(s, { mood: MOOD.none, quirkT: 0, fear: 0, wx: s.x, wz: s.z });
  room.emit(by.id, { kind: 'feat', what: 'stray' });
  sayAll(room, `${by.look.name} found ${castOf(s.id)?.name ?? 'a lost sheep'}! ${castOf(s.id)?.line ?? 'One more for the flock.'}`);
}

const clampIn = (v: number, m: number) => Math.max(-m, Math.min(m, v));

/** The nearest hard edge a sheep could be pressed against, and the way back out into the field. */
function nearestWall(f: FieldDef, x: number, z: number): { d: number; nx: number; nz: number } | null {
  const edges = [
    { d: f.w / 2 - x, nx: -1, nz: 0 }, { d: f.w / 2 + x, nx: 1, nz: 0 },
    { d: f.d / 2 - z, nx: 0, nz: -1 }, { d: f.d / 2 + z, nx: 0, nz: 1 },
  ];
  // The valley's walls stand in for the outer fence.
  if (f.drive) {
    const [l, r] = [x - leftAt(f.drive, z), rightAt(f.drive, z) - x];
    edges.push({ d: l, nx: 1, nz: 0 }, { d: r, nx: -1, nz: 0 });
  }
  let best = edges.reduce((a, b) => (b.d < a.d ? b : a));
  // The outside of a pen.
  for (const p of f.pens) {
    const ox = Math.abs(x - p.x) - p.w / 2;
    const oz = Math.abs(z - p.z) - p.d / 2;
    if (ox < 0 && oz < 0) continue;
    const d = Math.hypot(Math.max(ox, 0), Math.max(oz, 0));
    if (d < best.d) best = ox > oz ? { d, nx: Math.sign(x - p.x), nz: 0 } : { d, nx: 0, nz: Math.sign(z - p.z) };
  }
  // Low fences, either side.
  for (const l of f.lowFences ?? []) {
    const q = { ax: l.a[0], az: l.a[1], bx: l.b[0], bz: l.b[1] };
    const d = distToSeg(x, z, q);
    if (d >= best.d) continue;
    const ex = q.bx - q.ax;
    const ez = q.bz - q.az;
    const len = Math.hypot(ex, ez) || 1;
    const side = Math.sign(ex * (z - q.az) - ez * (x - q.ax)) || 1;
    best = { d, nx: (-ez / len) * side, nz: (ex / len) * side };
  }
  return best.d < 3 ? best : null;
}
