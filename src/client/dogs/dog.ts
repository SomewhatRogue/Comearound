/**
 * A dog, facing +z. The front half pivots at the middle of the back (rotation.x > 0 drops the head),
 * the head at the top of the neck, each leg at its shoulder or hip. One skin per moving part.
 */
import * as THREE from 'three';
import { COATS, EYES } from '../../shared/looks';
import type { Look } from '../../shared/protocol';
import { blobShadow, group, mat, type DogRig } from '../models';
import { BUILD, type Build, type DogBreed } from './breeds';
import { markings, type Markings } from './paint';
import { Sculpt, mix, mixRing, type Ring } from './sculpt';
import { dress } from './wear';

const DOWN = -Math.PI / 2;
const PINK = '#e88f92';

export function sculptDog(look: Look): DogRig {
  const base = BUILD[look.breed as DogBreed] ?? BUILD.collie;
  // Lean to chonk: rounder all over, on slightly shorter legs.
  const f = Math.max(-2, Math.min(2, look.build ?? 0));
  const fat = (g: [number, number, number], k: number): [number, number, number] => [g[0] * (1 + k * f), g[1] * (1 + k * 0.45 * f), g[2] * (1 + k * 1.05 * f)];
  const b: Build = { ...base, leg: base.leg * (1 - 0.03 * f), chest: fat(base.chest, 0.11), loin: fat(base.loin, 0.17), rump: fat(base.rump, 0.13), neck: [base.neck[0], base.neck[1], base.neck[2] * (1 + 0.08 * f)], bone: base.bone * (1 + 0.1 * f), hw: base.hw * (1 + 0.025 * f) };
  const coat = COATS.find((c) => c.id === look.coat) ?? COATS[0];
  const eye = EYES.find((e) => e.id === look.eyes) ?? EYES[0];
  const m = markings(coat, b);
  const drop = b.chest[2] * 0.34;
  const hip = b.leg + drop;

  const root = group('dog');
  const rig = group('rig');
  const [back, front, head, tail] = [group('back'), group('front'), group('head'), group('tail')];
  root.add(rig, blobShadow(0.42 * b.scale + 0.1));
  rig.add(back, front);
  const spots = coat.pattern === 'spots' ? coat.mask : null;
  const top = torso(front, back, b, m, look.collar, spots, coat.pattern === 'merle' || coat.pattern === 'roan' || coat.pattern === 'brindle');
  head.position.set(0, top.y, top.z);
  head.scale.setScalar(b.head);
  front.add(head);
  const ears = makeHead(head, b, m, eye.color, look.breed, spots);

  const legs: THREE.Group[] = [];
  for (const [side, hind] of [[-1, false], [1, false], [-1, true], [1, true]] as const) {
    const leg = group('leg');
    const w = hind ? b.rump[0] : b.chest[0];
    leg.position.set(side * (w * 0.93 - b.bone * 1.15), -drop, hind ? -b.half * 0.9 : b.half * 0.86);
    makeLeg(leg, b, m, hind, spots);
    leg.userData.radius = b.bone * 0.95;
    (hind ? back : front).add(leg);
    legs.push(leg);
  }
  tail.position.set(0, b.rump[1] * 0.55 - (b.slope ?? 0), -b.half * 1.2);
  // Lifted first, then swung side to side.
  tail.rotation.order = 'YXZ';
  makeTail(tail, b, m);
  back.add(tail);

  rig.scale.setScalar(b.scale);
  rig.position.y = hip * b.scale;
  const made: DogRig = { root, rig, front, back, head, tail, legs, ears, hip: hip * b.scale, leg: b.leg, frame: { leg: b.leg, drop, hip, fz: b.half * 0.86, bz: b.half * 0.9, rumpZ: b.half * 1.2, rumpDeep: b.rump[2] * (b.fur === 'shag' ? 1.25 : 0.96), chestDeep: b.chest[2] * (b.fur === 'shag' ? 1.1 : 0.98), hangs: ['plume', 'bushy', 'sabre', 'otter', 'whip'].includes(b.tail) } };
  const [sl, mw, mh] = b.snout;
  dress(made, {
    top: b.fur === 'curly' ? 0.186 : b.fur === 'shag' ? 0.15 : 0.118 * b.hh + 0.008, topZ: b.fur === 'shag' ? 0.02 : 0.008, hw: b.hw,
    eye: { x: b.hw * 0.53, y: 0.027, z: 0.112, r: b.eye },
    nose: { y: -0.034 + mh * 0.42, z: 0.146 + sl + (sl < 0.05 ? 0.02 : 0.03), r: Math.max(0.024, mw * 0.42) },
    lip: { y: -0.034 - mh * 0.02, z: 0.146 + sl + (sl < 0.05 ? 0.024 : 0.026), w: mw * 0.8 },
    neck: top.collar, front: top.front, back: top.back, puff: b.fur === 'shag' ? 1.22 : b.fur === 'curly' ? 1.3 : b.fur === 'plush' ? 1.08 : 1.03,
  }, look);
  return made;
}

const ring = (z: number, [w, up, dn]: [number, number, number], y = 0, a = 0): Ring => ({ z, y, w, up, dn, a });

/** Twice the rings, for coats with fine markings. */
const finer = (r: Ring[]): Ring[] => r.flatMap((q, i) => (i ? [mixRing(r[i - 1], q, 0.5), q] : [q]));

/** Both halves of the body, and the collar. Returns where the head sits. */
function torso(front: THREE.Group, back: THREE.Group, b: Build, m: Markings, collar: string, spots: string | null, fine: boolean): { y: number; z: number; collar: Ring; front: Ring[]; back: Ring[] } {
  const { chest, loin, rump, half } = b;
  const long = b.fur === 'long';
  const puff = b.fur === 'plush' ? 1.12 : long ? 1.08 : b.fur === 'shag' ? 1.05 : b.fur === 'curly' ? 1.18 : 1;
  const mid = ring(0, loin);
  const [len, lift, thick] = b.neck;
  const tilt = (lift * Math.PI) / 180;
  const foot = ring(half * 1.02, [chest[0] * 0.9 * puff, chest[1] * 0.92, chest[2] * 0.98], chest[1] * 0.24, tilt * 0.55);
  const y = foot.y + Math.sin(tilt) * (len + 0.07);
  const z = foot.z + Math.cos(tilt) * (len + 0.05);
  const nape: Ring = { y, z, w: thick * (puff > 1 ? 1.1 : 1), up: thick * 0.98, dn: thick * 1.05 * puff, a: tilt * 0.9 };
  const throat = mixRing(foot, nape, 0.55);
  throat.w = mix(foot.w, nape.w, 0.68) * (puff > 1 ? 1.06 : 1);
  throat.dn = mix(foot.dn, nape.dn, 0.6);
  const rings = [mid, ring(half * 0.42, [mix(loin[0], chest[0], 0.75), mix(loin[1], chest[1], 0.7), mix(loin[2], chest[2], 0.72)]), ring(half * 0.8, chest, 0.005), foot, throat, nape];
  const s = new Sculpt();
  s.loft(fine ? finer(rings) : rings, m.front, { sides: fine ? 20 : 12, start: loin[0] * 0.75, end: thick * 0.5 });

  // The collar: a snug band round the neck, with a brass tag at the throat.
  const at = mixRing(throat, nape, 0.42);
  const n = [Math.sin(at.a!), Math.cos(at.a!)];
  const band = (o: number, k: number): Ring => ({ ...at, y: at.y + n[0] * o, z: at.z + n[1] * o, w: (at.w + 0.013) * k, up: (at.up + 0.013) * k, dn: (at.dn + 0.013) * k });
  s.loft([band(-0.03, 0.97), band(-0.022, 1), band(0.022, 1), band(0.03, 0.97)], collar, { sides: 16 });
  const low = at.dn + 0.03;
  s.ball(0, at.y - Math.cos(at.a!) * low - 0.018, at.z + Math.sin(at.a!) * low + 0.006, 0.032, 0.032, 0.012, '#e9b83c', 10);

  // Longer fur: a shirt front in fat locks.
  if (long || b.fur === 'plush') {
    const k = long ? 1 : 0.72;
    for (const [x, o, l] of [[0, 0, 1], [-0.05, 0.03, 0.85], [0.05, 0.03, 0.85]]) s.lock([x, foot.y - chest[2] * 0.3 + o, foot.z + chest[2] * 0.22], [x * 1.2, -1, 0.12], 0.2 * k * l, 0.062, 0.06, m.bib);
  }

  const r = new Sculpt();
  const sl = b.slope ?? 0;
  const rear = [ring(-half * 1.24, [rump[0] * 0.66, rump[1] * 0.72, rump[2] * 0.62], -sl), ring(-half * 0.98, rump, -sl * 0.8), ring(-half * 0.5, [mix(loin[0], rump[0], 0.6), mix(loin[1], rump[1], 0.6), mix(loin[2], rump[2], 0.45)], -sl * 0.3), mid];
  r.loft(fine ? finer(rear) : rear, m.back, { sides: fine ? 20 : 12, start: rump[0] * 0.42, end: loin[0] * 0.75 });

  if (spots) for (const [g, ro, len2, sign] of [[s, chest, half * 0.85, 1], [r, rump, half * 1.05, -1]] as const) {
    // Round spots laid on the skin, never quite the same size.
    for (let i = 0; i < 24; i++) {
      const rnd = (q: number) => { const h = Math.sin((i + 1) * q + sign * 3.1) * 43758.5453; return h - Math.floor(h); };
      const th = (i + rnd(12.99) * 0.8) * 2.4;
      const zz = sign * (0.04 + 0.96 * ((i + rnd(78.23)) / 24)) * len2;
      const c = Math.cos(th);
      const kk = Math.min(1, Math.abs(zz) / half);
      const [w, u, d] = [0, 1, 2].map((q) => mix(loin[q], ro[q], kk));
      const p = [Math.sin(th) * w, c * (c > 0 ? u : d), zz];
      const size = 0.013 + 0.017 * ((i * 0.37) % 1);
      const e = new THREE.Matrix4().compose(new THREE.Vector3(p[0] * 1.005, p[1] * 1.005, p[2]), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(p[0] / w ** 2, p[1] / (c > 0 ? u : d) ** 2, 0).normalize()), new THREE.Vector3(size, size * 1.15, 0.008));
      g.add(new THREE.SphereGeometry(1, 8, 5), e, spots);
    }
  }
  if (b.fur === 'shag') for (const [g, ro, z0, z1] of [[s, chest, 0.02, half], [r, rump, -half * 1.15, -0.02]] as const) shaggy(g, ro, z0, z1, g === s ? m.front : m.back);
  if (b.fur === 'curly') s.ball(0, 0.02, half * 0.72, chest[0] * 1.32, chest[1] * 1.3, half * 0.85, m.front, 12);
  front.add(s.mesh());
  back.add(r.mesh());
  return { y: y + Math.sin(tilt) * 0.035, z: z + Math.cos(tilt) * 0.035, collar: at, front: rings, back: rear };
}

/** A sheepdog's coat: overlapping rows of locks down each side. */
function shaggy(s: Sculpt, [w, up, dn]: [number, number, number], z0: number, z1: number, paint: Markings['front']): void {
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    const th = [0.75, 1.3, 1.85][row];
    const zz = mix(z0, z1, (i + (row % 2 ? 0.75 : 0.35)) / 4);
    const c = Math.cos(th);
    s.lock([side * Math.sin(th) * w * 0.9, c * (c > 0 ? up : dn) * 0.9, zz], [side * 0.3, -1, -0.12], 0.2, 0.072, 0.05, paint);
  }
}

function makeLeg(g: THREE.Group, b: Build, m: Markings, hind: boolean, spots: string | null): void {
  const [L, r] = [b.leg, b.bone];
  const rg = (y: number, z: number, w: number, up: number, dn: number): Ring => ({ y: -L * y, z, w: r * w, up: r * up, dn: r * dn, a: DOWN });
  const s = new Sculpt();
  const low = -L + 0.03;
  // Legs are lofted hip to ankle; `up` is toward the nose, `dn` toward the tail.
  const short = Math.min(1, L / 0.3);
  if (hind) s.loft([rg(-0.16, -0.005, 1.35, 1.75, 1.8), rg(0.12, 0.012, 1.45, 1.95, 1.75), rg(0.36, 0.02 * short, 1.15, 1.45, 1.35), rg(0.6, -0.022 * short, 0.84, 0.95, 1.05), rg(0.74, -0.045 * short, 0.76, 0.85, 0.92), rg(0.95, -0.022 * short, 0.84, 0.9, 0.9)], m.leg(true), { sides: 10, start: r * 0.9, end: 0.01 });
  else s.loft([rg(-0.2, 0, 1.3, 1.45, 1.5), rg(0.08, 0, 1.3, 1.45, 1.45), rg(0.36, -0.004, 1.02, 1.08, 1.12), rg(0.66, 0, 0.86, 0.9, 0.9), rg(0.95, 0.004, 0.9, 0.95, 0.9)], m.leg(false), { sides: 10, start: r * 0.9, end: 0.01 });
  // A round paw with two little toe lines.
  const [pz, pw] = [hind ? 0.006 - 0.02 * short : 0.022, r * 1.22];
  s.ball(0, low + 0.008, pz, pw, 0.042, r * 1.5, m.paw, 10);
  for (const x of [-0.36, 0.36]) s.ball(pw * x, low + 0.014, pz + r * 1.36, 0.0038, 0.017, 0.01, '#75645a', 5);
  // (A spotted dog's legs have a few of their own.)
  if (spots) for (const [y, th, k] of [[0.3, 1.9, 1], [0.46, 0.5, 0.75], [0.6, 2.7, 0.85], [0.74, 1.2, 0.6]]) s.ball(Math.sin(th) * r * (1.02 - y * 0.32), -L * y, Math.cos(th) * r * (1.05 - y * 0.32) - (hind ? 0.02 : 0), 0.017 * k, 0.019 * k, 0.017 * k, spots, 7);
  if (b.fur === 'long') for (const [y, l] of hind ? [[0.02, 0.15], [0.2, 0.13]] : [[0.22, 0.1], [0.42, 0.09]]) s.lock([0, -L * y, -r * (hind ? 1.05 : 0.55)], [0, -1, -0.5], l * 1.1, r * 0.95, r * 0.8, m.leg(hind));
  if (b.fur === 'curly') s.ball(0, low + 0.085, pz - 0.02, r * 1.75, r * 1.5, r * 1.75, m.leg(hind), 10);
  if (b.fur === 'shag') for (const [x, z] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) s.lock([x * r * 0.5, -L * 0.3, z * r * 0.5], [x * 0.1, -1, z * 0.1], L * 0.62, r * 0.8, r * 0.8, m.leg(hind));
  g.add(s.mesh());
}

function makeHead(head: THREE.Group, b: Build, m: Markings, iris: string, breed: string, spots: string | null): THREE.Object3D[] {
  const { hw, hh } = b;
  const [sl, mw, mh] = b.snout;
  const s = new Sculpt();
  const flat = sl < 0.05;
  /** Fluffy cheeks. */
  const jowl = b.fur === 'plush' ? 1.1 : b.fur === 'long' ? 1.03 : 1;
  const stop = 0.146;
  const my = -0.034;
  // Back of the skull to the nose: a round head, a clear stop, then the muzzle.
  s.loft([
    { z: -0.085, y: 0, w: hw * 0.72, up: 0.092 * hh, dn: 0.085 },
    { z: -0.015, y: 0.008, w: hw * jowl, up: 0.136 * hh, dn: 0.112 * jowl },
    { z: 0.06, y: 0.01, w: hw * 0.99 * mix(1, jowl, 0.5), up: 0.136 * hh, dn: 0.112 * mix(1, jowl, 0.6) },
    { z: 0.115, y: 0.0, w: hw * 0.8, up: 0.106 * hh, dn: 0.1 },
    { z: stop, y: my + 0.006, w: Math.max(mw * 1.16, hw * 0.5), up: Math.max(mh * 1.02, 0.056), dn: mh * 1.0 },
    { z: stop + sl * 0.5, y: my, w: mw * 1.04, up: mh * 0.78, dn: mh * 0.92 },
    { z: stop + sl, y: my, w: mw * 0.92, up: mh * 0.64, dn: mh * 0.82 },
  ], m.head, { sides: 14, start: 0.045, end: flat ? 0.022 : 0.034 });
  const tip = stop + sl + (flat ? 0.02 : 0.03);

  // Nose and a small smile.
  s.ball(0, my + mh * 0.42, tip - 0.002, Math.max(0.026, mw * 0.5), 0.021, 0.022, m.nose, 10);
  s.ball(-0.007, my + mh * 0.42 + 0.013, tip + 0.009, 0.008, 0.004, 0.005, '#8a8286', 6);
  const lip = new THREE.TorusGeometry(mw * 0.36, 0.0045, 4, 7, Math.PI * 0.86);
  for (const side of [-1, 1]) s.add(lip, new THREE.Matrix4().makeRotationX(0.32).multiply(new THREE.Matrix4().makeRotationZ(Math.PI + 0.22)).setPosition(side * mw * 0.35, my - mh * 0.12, tip - 0.0035 - (flat ? 0 : 0.002)), '#2a2020');
  if (b.tongue) s.add(new THREE.SphereGeometry(1, 8, 6), new THREE.Matrix4().makeRotationX(0.35).scale(new THREE.Vector3(mw * 0.3, 0.036, 0.011)).setPosition(0, my - mh * 0.66, tip - 0.006), PINK);

  // Eyes: big, dark-rimmed, coloured, with a glint. Set where the brow turns down to the muzzle.
  const e = b.eye;
  const [ex, ey, ez] = [hw * 0.53, 0.027, 0.112];
  const eyes = new Sculpt();
  const turn = 0.38;
  for (const side of [-1, 1]) {
    const put = (r: number, out: number, dx = 0, dy = 0, squash = 0.55) => new THREE.Matrix4().compose(new THREE.Vector3(side * (ex + Math.sin(turn) * out) + dx, ey + dy, ez + Math.cos(turn) * out), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * turn), new THREE.Vector3(r, r * 1.08, r * squash));
    const o = new THREE.SphereGeometry(1, 12, 9);
    s.add(o, put(e * 1.16, 0), '#1d1614');
    eyes.add(o, put(e * 0.94, e * 0.2), '#ffffff');
    s.add(o, put(e * 0.6, e * 0.5), '#0c0a0b');
    s.add(new THREE.SphereGeometry(1, 7, 5), put(e * 0.23, e * 0.78, e * 0.24, e * 0.34), '#ffffff');
    if (m.brow) s.ball(side * ex * 0.86, ey + e * 1.72, ez - 0.012, 0.021, 0.0125, 0.012, m.brow, 8);
  }
  const im = eyes.mesh();
  im.material = mat(iris, { emissive: iris, emissiveIntensity: 0.4, roughness: 0.25, flatShading: false });
  im.castShadow = false;
  head.add(im);

  if (spots) for (const [x, y, z, k] of [[0.07, 0.115, 0.03, 1], [-0.045, 0.13, 0.05, 0.8], [-0.115, 0.05, 0.05, 0.9], [0.02, 0.135, -0.02, 0.7], [0.12, -0.01, 0.06, 0.7]]) s.ball(x * (hw / 0.15), y * hh, z, 0.016 * k, 0.016 * k, 0.016 * k, spots, 7);
  if (b.fur === 'curly') s.ball(0, 0.115, -0.005, hw * 1.04, 0.1, 0.12, m.head, 12);
  if (b.fur === 'shag') {
    // A fringe you could lose a biscuit in.
    for (const [x, y, z, l] of [[-0.135, 0.12, 0.03, 0.17], [0.135, 0.12, 0.03, 0.17], [-0.085, 0.135, 0.075, 0.15], [0.085, 0.135, 0.075, 0.15], [-0.03, 0.14, 0.09, 0.15], [0.03, 0.14, 0.09, 0.15]]) s.lock([x, y, z], [x * 0.9, -1, 0.62], l, 0.05, 0.036, m.head);
    for (const x of [-0.075, 0.075]) s.lock([x, my + mh * 0.1, stop + sl * 0.5], [x * 1.5, -1, 0.15], 0.15, 0.042, 0.042, m.lock);
  }
  head.add(s.mesh());
  return [-1, 1].map((side) => {
    const ear = makeEar(side, b, m, breed);
    head.add(ear);
    return ear;
  });
}

type P2 = [number, number][];
const both = (half: P2, tip: P2): P2 => [...half.map(([x, y]) => [-x, y] as [number, number]), ...tip, ...half.map(([x, y]) => [x, y] as [number, number]).reverse()];

function makeEar(side: number, b: Build, m: Markings, breed: string): THREE.Group {
  const g = group('ear');
  const k = b.ear;
  const s = new Sculpt();
  const V = THREE.Vector3;
  /** Lean out sideways and turn a little outward: every ear starts from this. */
  const pose = (out: number, turn: number, tip = 0) => (p: THREE.Vector3) => p.multiplyScalar(k).applyEuler(new THREE.Euler(tip, side * turn, -side * out, 'YZX'));
  const up = (half: P2, tip: P2, fold = 0, foldBy = 0, wide = 1) => {
    const o = both(half, tip).map(([x, y]) => [x * wide, y] as [number, number]);
    return { o, bend: (then: (p: THREE.Vector3) => THREE.Vector3) => (p: THREE.Vector3) => {
      if (fold && p.y > fold) {
        // Past the fold, the tip comes over forwards.
        const d = p.y - fold;
        p.set(p.x, fold + Math.cos(foldBy) * d, p.z + Math.sin(foldBy) * d);
      }
      return then(p);
    } };
  };
  const [x, y, z] = [b.hw * 0.62, 0.098 * b.hh, -0.012];
  g.position.set(side * x, y, z);
  switch (b.ears) {
    case 'bat': {
      const e = up([[0.05, -0.02], [0.062, 0.05], [0.052, 0.11], [0.03, 0.148]], [[0, 0.16]]);
      s.leaf(e.o, 0.022, m.ear, m.earIn, e.bend(pose(0.2, 0.25)), 0.66);
      break;
    }
    case 'giant': {
      const e = up([[0.05, -0.02], [0.085, 0.06], [0.07, 0.13], [0.03, 0.175]], [[0, 0.19]]);
      s.leaf(e.o, 0.024, m.ear, m.earIn, e.bend(pose(0.62, 0.3)), 0.7);
      break;
    }
    case 'tip': {
      const e = up([[0.047, -0.02], [0.046, 0.045], [0.03, 0.095]], [[0, 0.145]], 0.082, 2.15);
      s.leaf(e.o, 0.02, m.ear, m.earIn, e.bend(pose(0.26, 0.2)), 0.66);
      break;
    }
    case 'fold': {
      // Starts high on the head and tips straight over: a button.
      g.position.set(side * b.hw * 0.7, 0.1 * b.hh, 0.0);
      const e = up([[0.046, -0.012], [0.055, 0.03], [0.045, 0.075]], [[0, 0.118]]);
      s.leaf(e.o, 0.02, m.ear, m.ear, (p) => p.multiplyScalar(k).applyEuler(new THREE.Euler(0, side * 0.95, 0)).applyEuler(new THREE.Euler(0.35, 0, side * -2.15)), 0.7);
      break;
    }
    case 'rose': {
      const e = up([[0.032, -0.015], [0.034, 0.04], [0.02, 0.09]], [[0, 0.12]]);
      s.leaf(e.o, 0.014, m.ear, m.earIn, e.bend(pose(0.55, -0.7, -1.05)), 0.62);
      break;
    }
    case 'drop': {
      // Hangs by the cheek, a little away from it, rounded at the end.
      g.position.set(side * b.hw * 0.86, 0.075 * b.hh, -0.008);
      const e = up([[0.03, -0.012], [0.052, 0.035], [0.064, 0.1], [0.052, 0.155]], [[0, 0.178]]);
      s.leaf(e.o, 0.022, m.ear, m.ear, (p) => p.multiplyScalar(k).applyEuler(new THREE.Euler(0, side * 1.25, 0)).applyEuler(new THREE.Euler(0.12, 0, side * -2.72)), 0.7);
      if (b.fur === 'curly') s.ball(side * 0.05, -0.13, 0.012, 0.062, 0.088, 0.062, m.ear, 10);
      if (b.fur === 'long' && breed !== 'bernese') s.lock([side * 0.045 * k, -0.11 * k, 0], [side * 0.25, -1, 0], 0.09 * k, 0.04, 0.02, m.ear);
      break;
    }
    default: {
      const e = up([[0.05, -0.02], [0.047, 0.045], [0.026, 0.105]], [[0, 0.152]]);
      s.leaf(e.o, 0.022, m.ear, m.earIn, e.bend(pose(0.17, 0.22)), 0.64);
    }
  }
  void V;
  g.add(s.mesh());
  return g;
}

/** A tail is a loft along a curve: points (up, back) from the root, and how thick it is at each. */
function makeTail(tail: THREE.Group, b: Build, m: Markings): void {
  const bend = group('bend');
  // The walking pose lifts every tail by this much; draw it as it should look then.
  bend.rotation.x = -0.6;
  tail.add(bend);
  const s = new Sculpt();
  const along = (pts: [number, number, number][], sides = 9, fat = 1) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([y, back, r]) => new THREE.Vector3(y, back, r)), false, 'centripetal').getPoints((pts.length - 1) * 2).map((p) => [p.x, p.y, p.z]);
    const rings = curve.map(([y, back, r], i): Ring => {
      const [p, q] = [curve[Math.max(0, i - 1)], curve[Math.min(curve.length - 1, i + 1)]];
      const a = Math.atan2(q[0] - p[0], -(q[1] - p[1]));
      return { y, z: -back, w: r * fat, up: r, dn: r, a };
    });
    s.loft(rings, m.tail, { sides, start: pts[0][2] * 0.8, end: pts[pts.length - 1][2] * 1.3 });
  };
  switch (b.tail) {
    case 'plume': along([[0, 0, 0.034], [-0.05, 0.07, 0.056], [-0.13, 0.135, 0.076], [-0.2, 0.21, 0.074], [-0.215, 0.3, 0.05], [-0.19, 0.36, 0.024]]); break;
    case 'flag': along([[0, 0, 0.034], [0.01, 0.08, 0.05], [0.035, 0.17, b.fur === 'long' ? 0.068 : 0.034], [0.085, 0.26, b.fur === 'long' ? 0.06 : 0.032], [0.16, 0.335, 0.022]]); break;
    case 'bushy': along([[0, 0, 0.038], [-0.075, 0.055, 0.056], [-0.18, 0.1, 0.066], [-0.28, 0.15, 0.058], [-0.33, 0.21, 0.026]]); break;
    case 'sabre': along([[0, 0, 0.032], [-0.075, 0.075, 0.036], [-0.165, 0.13, 0.034], [-0.24, 0.195, 0.027], [-0.265, 0.27, 0.015]]); break;
    case 'otter': along([[0, 0, 0.046], [-0.02, 0.09, 0.045], [-0.045, 0.18, 0.038], [-0.05, 0.27, 0.028], [-0.04, 0.33, 0.017]]); break;
    case 'whip': along([[0, 0, 0.026], [-0.03, 0.08, 0.024], [-0.05, 0.17, 0.02], [-0.035, 0.26, 0.015], [0.005, 0.34, 0.009]], 8); break;
    // Up and over on to the back.
    case 'curl': along([[-0.01, -0.01, 0.042], [0.08, 0.055, 0.066], [0.17, 0.045, 0.08], [0.215, -0.035, 0.08], [0.175, -0.115, 0.066], [0.1, -0.12, 0.038]], 10); break;
    case 'twist': along([[0, 0, 0.034], [0.055, 0.03, 0.036], [0.105, 0.005, 0.036], [0.105, -0.05, 0.033], [0.06, -0.065, 0.028], [0.035, -0.03, 0.018]], 8); break;
    case 'pom': along([[0, 0, 0.022], [0.08, 0.03, 0.02], [0.17, 0.05, 0.02]], 7); s.ball(0, 0.225, -0.06, 0.075, 0.075, 0.075, m.tail, 11); break;
    default: along([[0, -0.01, 0.052], [0.02, 0.035, 0.05]], 8);
  }
  bend.add(s.mesh());
}
