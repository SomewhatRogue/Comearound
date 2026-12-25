/**
 * Clothes. Each thing is made once, in a tidy space of its own (a hat sits at the origin on a head
 * 0.3 m wide), then placed and scaled by the dog's `Fit`, so one hat fits a pug, a poodle and a hen.
 * What there is to wear, and what it costs: shared/wardrobe.ts.
 */
import * as THREE from 'three';
import type { Look } from '../../shared/protocol';
import type { DogRig } from '../models';
import { Sculpt, mixRing, type Paint, type Ring } from './sculpt';

/** Where things go on this dog. Head measurements are in the head's own space; the rest are the front half's (or the back's). */
export interface Fit {
  /** Where a hat sits: how high, how far forward, and half the width of the skull there. */
  top: number; topZ: number; hw: number;
  eye: { x: number; y: number; z: number; r: number };
  /** The nose, and the lip under it. */
  nose: { y: number; z: number; r: number };
  lip: { y: number; z: number; w: number };
  /** The collar's ring, the front half's skin from mid-back to neck, and the back half's from rump to mid-back. */
  neck: Ring;
  front: Ring[];
  back: Ring[];
  /** How far its coat stands off the skin (1: smooth). */
  puff: number;
}

const V = THREE.Vector3;
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(sx, sy, sz));
const cyl = (a: number, b: number, h: number, n = 18, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const cone = (r: number, h: number, n = 14) => new THREE.ConeGeometry(r, h, n);
const ball = (n = 12) => new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7));
const torus = (r: number, t: number, n = 22, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 7, n, arc);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** Adds shapes to a sculpt from inside a space of its own. */
class Kit {
  constructor(private s: Sculpt, private base: THREE.Matrix4) {}
  put(g: THREE.BufferGeometry, m: THREE.Matrix4, paint: Paint): this {
    this.s.add(g, this.base.clone().multiply(m), paint);
    return this;
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, paint: Paint, n = 12): this {
    return this.put(ball(n), M(x, y, z, 0, 0, 0, rx, ry, rz), paint);
  }
}
/** Bend a shape: move every point. */
function shape(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const n = g.toNonIndexed();
  const p = n.attributes.position;
  const v = new V();
  for (let i = 0; i < p.count; i++) (f(v.fromBufferAttribute(p, i)), p.setXYZ(i, v.x, v.y, v.z));
  n.computeVertexNormals();
  return n;
}
const stripes = (a: string, b: string, n: number): Paint => (p) => (Math.floor(p.t * n) % 2 ? a : b);

type Maker<T> = (k: Kit, f: Fit, look: Look) => T | void;

/** Sits at the origin: y up, z forward, on a skull 0.15 either side. */
const HATS: Record<string, Maker<void>> = {
  straw(k, _f, look) {
    const brim = shape(cyl(0.21, 0.215, 0.016, 26), (p) => { p.y += 0.018 * Math.sin(Math.atan2(p.x, p.z) * 3) * (Math.hypot(p.x, p.z) / 0.21) ** 3; });
    k.put(brim, M(0, 0.012, 0), '#eccb6c').put(cyl(0.088, 0.108, 0.09, 18), M(0, 0.058, 0), '#e6bf58').put(cyl(0.107, 0.111, 0.03, 18), M(0, 0.032, 0), look.collar);
  },
  bow(k) {
    for (const s of [-1, 1]) {
      k.put(ball(12), M(0.06 + s * 0.058, 0.035, 0.03, 0, 0, s * 0.35, 0.062, 0.046, 0.026), '#ef6f9f').ball(0.06 + s * 0.062, 0.036, 0.042, 0.03, 0.02, 0.02, '#d94f85');
      k.put(box(0.03, 0.09, 0.012), M(0.06 + s * 0.026, -0.012, 0.045, 0.2, 0, s * 0.35), '#ef6f9f');
    }
    k.ball(0.06, 0.035, 0.045, 0.026, 0.028, 0.026, '#f893b8');
  },
  daisies(k) {
    k.put(torus(0.122, 0.014), M(0, 0.0, 0, Math.PI / 2 - 0.12), '#6f9a45');
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const [x, z] = [Math.sin(a) * 0.126, Math.cos(a) * 0.126];
      const face = M(x, 0.016 - z * 0.12, z, 0.5, 0, 0).multiply(M(0, 0, 0, 0, a, 0));
      for (let q = 0; q < 6; q++) k.put(ball(6), face.clone().multiply(M(Math.sin(q * 1.047) * 0.019, Math.cos(q * 1.047) * 0.019, 0.012, 0, 0, 0, 0.0145, 0.0145, 0.007)), '#fffdf5');
      k.put(ball(7), face.clone().multiply(M(0, 0, 0.018, 0, 0, 0, 0.011)), '#f5b92e');
    }
  },
  party(k) {
    const c = ['#ff7a9c', '#ffd65c', '#5cc4d6', '#ff7a9c', '#ffd65c'];
    for (let i = 0; i < 5; i++) k.put(cyl(0.082 * (1 - (i + 1) / 5.05), 0.082 * (1 - i / 5), 0.046, 16), M(0, 0.02 + i * 0.046, 0), c[i]);
    k.ball(0, 0.25, 0, 0.026, 0.026, 0.026, '#fff7e6', 9);
  },
  beanie(k, _f, look) {
    const side = (h: number) => 0.125 * Math.sqrt(Math.max(0, 1 - (h / 0.135) ** 2.4));
    for (let i = 0; i < 7; i++) k.put(cyl(side((i + 1) * 0.019), side(i * 0.019), 0.019, 20), M(0, 0.022 + i * 0.019, 0), i % 3 === 1 ? '#fff4dd' : look.collar);
    k.put(cyl(0.129, 0.131, 0.042, 22), M(0, 0.008, 0), '#fff4dd').ball(0, 0.162, 0, 0.045, 0.043, 0.045, '#fff4dd', 10);
  },
  flatcap(k) {
    // Soft top, pulled forward onto a stiff peak.
    k.put(shape(new THREE.SphereGeometry(1, 20, 10), (p) => { if (p.y < 0) p.y *= 0.2; p.y *= 1 - 0.32 * Math.max(0, p.z); }), M(0, 0.006, 0.004, 0.06, 0, 0, 0.142, 0.075, 0.152), '#8d7b57');
    k.put(shape(cyl(1, 1, 1, 22), (p) => { if (p.z < 0) p.z *= 0.2; p.y -= 0.9 * p.x * p.x; }), M(0, 0.008, 0.112, 0.3, 0, 0, 0.1, 0.014, 0.078), '#6b5b3f').ball(0, 0.081, -0.004, 0.014, 0.009, 0.014, '#6b5b3f', 8);
    for (const a of [0, 1.05, 2.1]) k.put(shape(torus(1, 0.022, 18, Math.PI), (p) => { p.z *= 0.6; }), M(0, 0.006, 0.0, 0, a, 0, 0.139, 0.0765, 0.15), '#7c6b4a');
  },
  cowboy(k) {
    const brim = shape(cyl(0.225, 0.225, 0.016, 28), (p) => { p.x *= 0.92; p.y += (Math.abs(p.x) / 0.2) ** 2.4 * 0.085; p.y -= (Math.abs(p.z) / 0.225) ** 3 * 0.02; });
    const crown = shape(cyl(0.082, 0.104, 0.125, 20), (p) => { if (p.y > 0) (p.y -= 0.036 * Math.exp(-((p.x / 0.03) ** 2)), p.x *= 0.88); });
    k.put(brim, M(0, 0.012, 0), '#a26a3a').put(crown, M(0, 0.075, 0), '#ad7443').put(cyl(0.104, 0.107, 0.024, 20), M(0, 0.03, 0), '#4c2f1c').put(new THREE.OctahedronGeometry(0.017), M(0, 0.03, 0.105, 0, 0, 0, 1, 1, 0.5), '#f0c64a');
  },
  wizard(k) {
    const cone2 = shape(new THREE.CylinderGeometry(0.004, 0.112, 0.34, 18, 7), (p) => { const h = (p.y + 0.17) / 0.34; p.x += 0.075 * h ** 2.4; p.z -= 0.05 * h ** 2; });
    k.put(shape(cyl(0.21, 0.215, 0.014, 24), (p) => { p.y += 0.014 * Math.sin(Math.atan2(p.x, p.z) * 2 + 1); }), M(0, 0.01, 0), '#4c3f97').put(cone2, M(0, 0.18, 0), '#5a4cb0').put(cyl(0.106, 0.112, 0.03, 18), M(0, 0.03, 0), '#efc44e');
    for (const [a, h, s] of [[0.2, 0.1, 1], [-0.9, 0.15, 0.8], [1.2, 0.18, 0.7], [0.1, 0.21, 0.65], [2.6, 0.12, 0.9], [-2.2, 0.19, 0.7]]) {
      const r = 0.112 * (1 - h / 0.36) + 0.002;
      k.put(new THREE.OctahedronGeometry(0.015 * s), M(Math.sin(a) * r + 0.075 * (h / 0.34) ** 2.4, h + 0.01, Math.cos(a) * r - 0.05 * (h / 0.34) ** 2), '#ffe27a');
    }
  },
  santa(k) {
    const sock = shape(new THREE.CylinderGeometry(0.02, 0.115, 0.26, 18, 8), (p) => { const h = (p.y + 0.13) / 0.26; p.x += 0.15 * h ** 2.2; p.y -= 0.12 * h ** 3; });
    k.put(sock, M(0, 0.14, 0), '#d2342f').put(torus(0.112, 0.027, 20), M(0, 0.022, 0, Math.PI / 2), '#fffaf0').ball(0.155, 0.145, 0, 0.037, 0.037, 0.037, '#fffaf0', 10);
  },
  horns(k) {
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const a = t * 2.1;
      const r = 0.036 * (1 - 0.74 * t) * (i % 2 ? 0.9 : 1.04);
      k.ball(s * (0.05 + 0.06 * t), 0.004 + Math.sin(a) * 0.115, 0.012 - (1 - Math.cos(a)) * 0.085, r, r, r, i % 2 ? '#c9b48a' : '#e3d3ac', 9);
    }
  },
  foxears(k) {
    k.put(torus(0.126, 0.009, 20, Math.PI), M(0, -0.03, -0.01), '#2f2a28');
    for (const s of [-1, 1]) {
      const m = M(s * 0.078, 0.095, -0.01, 0, s * 0.3, -s * 0.26);
      const flat = (g: THREE.BufferGeometry) => shape(g, (p) => { p.z *= 0.42; });
      k.put(flat(cyl(0.02, 0.066, 0.115, 12)), m, '#e0702b').put(flat(cone(0.021, 0.045, 12)), m.clone().multiply(M(0, 0.08, 0)), '#33261f');
      k.put(flat(cone(0.04, 0.095, 12)), m.clone().multiply(M(0, -0.006, 0.0155)), '#fbeedb');
    }
  },
  woolly(k) {
    k.ball(0, 0.045, 0, 0.112, 0.085, 0.112, '#f7f1e3', 14);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const h = 1 - i / 11;
      const r = Math.sqrt(1 - h * h * 0.8) * 0.098;
      k.ball(Math.sin(a) * r, 0.02 + h * 0.1, Math.cos(a) * r, 0.043, 0.041, 0.043, '#fffaf0', 9);
    }
    for (const s of [-1, 1]) k.put(ball(9), M(s * 0.135, 0.015, 0.01, 0.2, 0, -s * 0.55, 0.052, 0.02, 0.028), '#3b302b');
  },
  crown(k) {
    k.put(cyl(0.1, 0.092, 0.05, 20, true), M(0, 0.03, 0), '#f3c13f').put(cyl(0.094, 0.086, 0.05, 20), M(0, 0.02, 0), '#a52f45').put(torus(0.095, 0.009), M(0, 0.008, 0, Math.PI / 2), '#e0a92c');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const [x, z] = [Math.sin(a) * 0.1, Math.cos(a) * 0.1];
      k.put(shape(cone(0.034, 0.065, 4), (p) => { p.z *= 0.3; }), M(x, 0.08, z, 0, a, 0), '#f3c13f').ball(x * 1.03, 0.117, z * 1.03, 0.011, 0.011, 0.011, '#fff1c0', 7);
      k.ball(x * 1.04, 0.032, z * 1.04, 0.012, 0.012, 0.008, ['#e0455a', '#4aa3d8', '#57b06a'][i % 3], 7);
    }
  },
};

/** A strap round a head: a thin band, `h` tall. */
const strap = (h: number) => shape(torus(1, 0.05, 30), (p) => { p.z *= h / 0.1; });

/** In the head's own space. `u`: how big this head is next to a collie's. */
const FACES: Record<string, (k: Kit, f: Fit, u: number) => void> = {
  specs(k, f, u) {
    const { x, y, z, r } = f.eye;
    for (const s of [-1, 1]) {
      k.put(torus(r * 1.5, 0.0075 * u, 20), M(s * x, y, z + r * 0.95, 0, s * 0.3), '#5a3a2a');
      k.put(box(0.009 * u, 0.012 * u, 0.13 * u), M(s * (f.hw * 1.0), y + 0.012 * u, z - 0.05 * u, 0, -s * 0.12), '#5a3a2a');
    }
    k.put(box(Math.max(0.01, (x - r * 1.35) * 2), 0.01 * u, 0.01 * u), M(0, y + 0.01 * u, z + r * 1.25), '#5a3a2a');
  },
  shades(k, f, u) {
    const { x, y, z, r } = f.eye;
    for (const s of [-1, 1]) {
      k.put(ball(14), M(s * x * 1.02, y - 0.003 * u, z + r * 0.75, 0, s * 0.34, s * 0.06, r * 1.65, r * 1.32, r * 0.62), (p) => (p.ny > 0.42 ? '#4b5a72' : '#17181d'));
      k.put(box(0.01 * u, 0.014 * u, 0.13 * u), M(s * f.hw, y + 0.014 * u, z - 0.05 * u, 0, -s * 0.12), '#17181d');
    }
    k.put(box(x * 1.3, 0.013 * u, 0.012 * u), M(0, y + r * 0.72, z + r * 1.1), '#17181d');
  },
  patch(k, f, u) {
    const { x, y, z, r } = f.eye;
    k.put(ball(12), M(x * 1.02, y, z + r * 0.62, 0, 0.36, 0, r * 1.6, r * 1.6, r * 0.7), '#1d1c20');
    k.put(strap(0.07), M(0, 0.032 * u, 0, Math.PI / 2 - 0.1, 0.3, 0, f.hw * 1.0, 0.137 * u, 0.13 * u), '#2b2523');
  },
  rednose(k, f, u) {
    k.ball(0, f.nose.y + 0.002, f.nose.z + 0.012 * u, f.nose.r * 1.55, f.nose.r * 1.5, f.nose.r * 1.45, '#e5322d', 14).ball(-f.nose.r * 0.5, f.nose.y + f.nose.r * 0.75, f.nose.z + 0.012 * u + f.nose.r * 1.0, 0.008 * u, 0.007 * u, 0.005 * u, '#ffd9d3', 7);
  },
  goggles(k, f, u) {
    // Pushed up on the forehead, so you can still see its eyes.
    const [y, z] = [f.eye.y + 0.078 * u, f.eye.z - 0.012 * u];
    for (const s of [-1, 1]) {
      k.put(cyl(0.041 * u, 0.045 * u, 0.034 * u, 16), M(s * 0.046 * u, y, z, 1.05, 0, 0), '#b98a3a').put(cyl(0.032 * u, 0.032 * u, 0.012 * u, 16), M(s * 0.046 * u, y + 0.011 * u, z + 0.017 * u, 1.05, 0, 0), '#8fd0e6');
    }
    k.put(strap(0.16), M(0, 0.052 * u, -0.008 * u, Math.PI / 2 - 0.42, 0, 0, f.hw * 0.95, 0.137 * u, 0.13 * u), '#5b3b26');
  },
  tache(k, f, u) {
    const { y, z, w } = f.lip;
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const r = 0.0185 * u * (1 - 0.62 * t);
      k.ball(s * (0.01 * u + t * w * 1.45), y - 0.004 * u - Math.sin(t * 2.6) * 0.012 * u + t ** 3 * 0.034 * u, z + 0.005 - t * t * 0.032 * u, r * 1.1, r, r, '#5c3823', 8);
    }
  },
};

/** At the collar, in the neck's space: z up the neck, y toward the nape, and -y the throat. `w` across, `up` and `dn` the ring's halves. */
const NECKS: Record<string, (k: Kit, r: { w: number; up: number; dn: number }, look: Look) => void> = {
  bandana(k, r) {
    k.put(ring(r, 0.03, 0.02), M(), '#dc3f3a');
    // A cloth triangle, wrapped round the throat and hanging down the chest.
    const n = 12;
    const pos: number[] = [];
    const at = (t: number, d: number) => {
      const th = Math.PI + t * 1.75;
      const len = 0.03 + 0.19 * (1 - Math.abs(t)) ** 0.85;
      return [Math.sin(th) * r.w * (1.1 + d * len * 1.6), Math.cos(th) * r.dn * (1.1 + d * len * 2.9), -d * len * 0.92];
    };
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
      for (let j = 0; j < 3; j++) {
        const [p, q, s, t] = [at(a, j / 3), at(b, j / 3), at(b, (j + 1) / 3), at(a, (j + 1) / 3)];
        for (const v of [p, q, s, p, s, t, p, s, q, p, t, s]) pos.push(...v);
      }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    k.put(g, M(), '#dc3f3a');
    for (const [t, d] of [[0, 0.3], [-0.3, 0.45], [0.3, 0.45], [0, 0.68], [-0.55, 0.4], [0.55, 0.4]]) {
      const [x, y, z] = at(t, d);
      k.ball(x * 1.02, y * 1.02 - 0.002, z, 0.0125, 0.007, 0.0125, '#fff6e6', 7);
    }
  },
  bowtie(k, r) {
    const y = -r.dn - 0.03;
    for (const s of [-1, 1]) k.put(shape(cone(0.05, 0.085, 4), (p) => { p.z *= 0.42; }), M(s * 0.044, y, 0, 0.3, 0, s * Math.PI / 2, 1, 1, 1), (p) => (Math.floor((p.x + p.y) / 0.02) % 2 ? '#2f4b8f' : '#3f62b4'));
    k.ball(0, y - 0.004, 0, 0.02, 0.022, 0.02, '#2f4b8f', 9);
  },
  scarf(k, r, look) {
    k.put(ring(r, 0.062, 0.036), M(0, 0, -0.012), '#fff1d6');
    for (let i = 0; i < 16; i += 2) k.put(arc(r, 0.064, 0.038, (i / 16) * Math.PI * 2, Math.PI / 8), M(0, 0, -0.012), look.collar);
    // One end hangs down the chest.
    const hang = (z0: number, z1: number, w: number, c: string) => k.put(shape(box(w, 0.02, z0 - z1), (p) => { p.y -= 0.34 * -(p.z + (z0 + z1) / 2); }), M(0.045, -r.dn - 0.022, (z0 + z1) / 2), c);
    for (let i = 0; i < 5; i++) hang(-0.02 - i * 0.036, -0.056 - i * 0.036, 0.074, i % 2 ? '#fff1d6' : look.collar);
    for (let i = 0; i < 4; i++) k.put(box(0.011, 0.012, 0.026), M(0.018 + i * 0.018, -r.dn - 0.022 - 0.34 * 0.212, -0.212), '#fff1d6');
  },
  garland(k, r) {
    k.put(ring(r, 0.016, 0.018), M(0, 0, -0.02), '#5f8f42');
    const hue = ['#ff8fae', '#fffdf5', '#ffc94d', '#b98be0'];
    for (let i = 0; i < 15; i++) {
      const [x, y] = rim(r, (i / 15) * Math.PI * 2, 0.024);
      k.ball(x, y, -0.02 + (i % 2) * 0.014, 0.031, 0.031, 0.027, hue[i % 4], 8).ball(x * 1.1, y * 1.1, -0.014 + (i % 2) * 0.014, 0.012, 0.012, 0.014, hue[i % 4] === '#ffc94d' ? '#c9772b' : '#ffd65c', 6);
    }
  },
  ruff(k, r) {
    const n = 44;
    const pos: number[] = [];
    const at = (i: number, j: number) => { const [x, y] = rim(r, (i / n) * Math.PI * 2, 0.012 + j * 0.095); return [x, y, 0.004 + (i % 2 ? 0.026 : -0.026) * (0.3 + 0.7 * j)]; };
    for (let i = 0; i < n; i++) for (const back of [0, 1]) {
      const [p, q, s, t] = [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)];
      for (const v of back ? [p, s, q, p, t, s] : [p, q, s, p, s, t]) pos.push(...v);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    k.put(g, M(), '#fffaf0').put(ring(r, 0.03, 0.02), M(), '#fffaf0').ball(0, -r.dn - 0.03, 0.012, 0.02, 0.014, 0.02, '#d24b6a', 9);
  },
  barrel(k, r) {
    const y = -r.dn - 0.062;
    const keg = shape(new THREE.CylinderGeometry(0.05, 0.05, 0.125, 14, 6), (p) => { const b = 1 + 0.22 * (1 - (p.y / 0.0625) ** 2); p.x *= b; p.z *= b; });
    k.put(ring(r, 0.03, 0.018), M(), '#7a4a2a').put(keg, M(0, y, -0.012, 0, 0, Math.PI / 2), '#b3763c');
    for (const s of [-1, 1]) k.put(cyl(0.0565, 0.0565, 0.014, 16), M(s * 0.036, y, -0.012, 0, 0, Math.PI / 2), '#4a4f57');
    // A heart on the front of it.
    for (const s of [-1, 1]) k.ball(s * 0.0095, y - 0.058, -0.004, 0.0125, 0.007, 0.0125, '#e2433f', 8);
    k.put(cone(0.0185, 0.026, 4), M(0, y - 0.057, -0.022, -Math.PI / 2, 0, 0, 1, 1, 0.4), '#e2433f');
  },
  rosette(k, r) {
    const [x, y] = [r.w * 0.34, -r.dn - 0.026];
    for (const s of [-1, 1]) k.put(box(0.038, 0.008, 0.13), M(x + s * 0.023, y - 0.014, -0.085, 0.24, s * 0.22, 0), s > 0 ? '#2f6fc0' : '#3f86dc');
    k.put(shape(cyl(1, 1, 1, 28), (p) => { const q = Math.round((Math.atan2(p.x, p.z) / Math.PI) * 14); if (Math.hypot(p.x, p.z) > 0.5) { const w = q % 2 ? 1 : 0.86; p.x *= w; p.z *= w; } }), M(x, y - 0.018, 0, 0, 0, 0.12, 0.072, 0.015, 0.072), '#3f86dc');
    k.put(cyl(0.042, 0.042, 0.017, 18), M(x + 0.001, y - 0.027, 0, 0, 0, 0.12), '#ffe08a').put(new THREE.OctahedronGeometry(0.024), M(x + 0.002, y - 0.035, 0, 0, 0, 0, 1, 0.5, 1), '#e0a32c');
  },
};
const rim = (r: { w: number; up: number; dn: number }, th: number, out = 0): [number, number] => {
  const c = Math.cos(th);
  return [Math.sin(th) * (r.w + out), c * ((c > 0 ? r.up : r.dn) + out)];
};
/** A band round the neck: `h` tall, standing `t` off it. Part of one: `arc`. */
function arc(r: { w: number; up: number; dn: number }, h: number, t: number, from: number, len: number): THREE.BufferGeometry {
  const n = Math.max(3, Math.round((len / (Math.PI * 2)) * 24));
  const pos: number[] = [];
  const edge = [[-h / 2, t * 0.35], [-h / 4, t * 0.9], [h / 4, t * 0.9], [h / 2, t * 0.35]];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
    const at = (a: number, e: number[]) => [...rim(r, from + (a / n) * len, e[1]), e[0]];
    const [p, q, s, u] = [at(i, edge[j]), at(i + 1, edge[j]), at(i + 1, edge[j + 1]), at(i, edge[j + 1])];
    for (const v of [p, s, q, p, u, s]) pos.push(...v);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const ring = (r: { w: number; up: number; dn: number }, h: number, t: number) => arc(r, h, t, 0, Math.PI * 2);

/** How a cape lies when nobody's running. */
export const CAPE_REST = -0.13;
/** Something that moves by itself: entities.ts turns it. */
export interface Flutter { o: THREE.Object3D; kind: 'cape' | 'wing'; side: number }

/** A garment: the dog's own skin again, a little further out. */
function coat(rings: Ring[], out: number, from: number, to: number): Ring[] {
  const n = 9;
  const at = (t: number) => { const i = Math.min(rings.length - 2, Math.floor(t)); return mixRing(rings[i], rings[i + 1], t - i); };
  return Array.from({ length: n }, (_, i) => { const r = at(from + ((to - from) * i) / (n - 1)); return { ...r, w: r.w * out + 0.006, up: r.up * out + 0.006, dn: r.dn * out + 0.006 }; });
}

function dressBack(id: string, rig: DogRig, f: Fit, look: Look): Flutter[] {
  const [a, b] = [new Sculpt(), new Sculpt()];
  const last = f.front.length - 1;
  const chest = f.front[Math.min(2, last)];
  const flutter: Flutter[] = [];
  const u = chest.w / 0.15;
  switch (id) {
    case 'jumper':
    case 'raincoat': {
      const rain = id === 'raincoat';
      const paint: Paint = rain ? '#ffce2e' : stripes(look.collar, '#fff1d6', 9);
      const out = f.puff * (rain ? 1.1 : 1.07);
      a.loft(coat(f.front, out, 0, last - 0.35), paint, { sides: 16 });
      b.loft(coat(f.back, out, f.back.length - 1.75, f.back.length - 1), rain ? paint : stripes(look.collar, '#fff1d6', 5), { sides: 16 });
      const cuff = coat(f.front, out * 1.05, last - 0.5, last - 0.2);
      a.loft([cuff[0], cuff[4], cuff[8]], rain ? '#f0b51c' : '#fff1d6', { sides: 16 });
      if (rain) for (let i = 0; i < 3; i++) { const r = coat(f.front, out, 0.3 + i, 0.3 + i)[0]; a.ball(0, r.y + r.up * Math.cos(r.a ?? 0) + 0.004, r.z - r.up * Math.sin(r.a ?? 0), 0.016, 0.01, 0.016, '#4a4f57', 9); }
      break;
    }
    case 'rucksack': {
      const y = chest.y + chest.up * f.puff;
      const z = chest.z * 0.55;
      const k = new Kit(a, M(0, y, z, 0, 0, 0, u));
      const soft = (w: number, h: number, d: number) => shape(new THREE.BoxGeometry(w, h, d, 4, 4, 4), (p) => { const q = 1 - 0.16 * ((Math.abs(p.x) / (w / 2)) ** 3 * (Math.abs(p.y) / (h / 2)) ** 3); p.x *= q; p.y *= q; p.z *= q; });
      k.put(soft(0.19, 0.12, 0.17), M(0, 0.062, -0.01), '#3f8571').put(soft(0.2, 0.035, 0.18), M(0, 0.123, -0.01), '#2f6b5a').put(soft(0.05, 0.075, 0.1), M(0.112, 0.05, -0.01), '#357463').put(soft(0.05, 0.075, 0.1), M(-0.112, 0.05, -0.01), '#357463');
      k.put(cyl(0.034, 0.034, 0.21, 12), M(0, 0.16, -0.05, 0, 0, Math.PI / 2), '#d8553f').put(box(0.022, 0.075, 0.012), M(0.045, 0.085, 0.082), '#e9c04a').put(box(0.022, 0.075, 0.012), M(-0.045, 0.085, 0.082), '#e9c04a');
      for (const o of [0.35, 0.9]) { const r = coat(f.front, f.puff * 1.03, o + 0.6, o + 0.6)[0]; a.loft([{ ...r, z: r.z - 0.012 }, { ...r, z: r.z + 0.012 }], '#e9c04a', { sides: 16 }); }
      break;
    }
    case 'cape': {
      const y = chest.y + chest.up * f.puff + 0.012;
      const half = chest.z / 0.8;
      const [n, m] = [10, 8];
      const p = (i: number, j: number): number[] => {
        const [s, t] = [(i / n) * 2 - 1, j / m];
        const w = chest.w * f.puff * (1.02 + 0.5 * t);
        return [Math.sin(s * 1.35) * w, (Math.cos(s * 1.35) - 1) * chest.up * f.puff * (1.05 + 0.25 * t) + 0.014 * Math.sin(s * 9) * t, -t * half * 2.15];
      };
      const cloth = new Sculpt();
      const rows = (from: number, to: number, colour: string) => {
        const pos: number[] = [];
        for (let i = 0; i < n; i++) for (let j = from; j < to; j++) for (const back of [0, 1]) {
          const [q, r, s, t] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
          for (const v of back ? [q, s, r, q, t, s] : [q, r, s, q, s, t]) pos.push(...v);
        }
        const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        cloth.add(g, M(), colour);
      };
      rows(0, m - 1, '#cf3440');
      rows(m - 1, m, '#f3c74b');
      const hung = new THREE.Group();
      hung.add(cloth.mesh());
      hung.position.set(0, y, chest.z * 0.95);
      hung.rotation.x = CAPE_REST;
      rig.front.add(hung);
      flutter.push({ o: hung, kind: 'cape', side: 0 });
      // Tied at the throat, just below the collar.
      const c = f.neck;
      const k = new Kit(a, M(c.x ?? 0, c.y, c.z, -(c.a ?? 0)));
      k.put(ring({ w: c.w * 1.05, up: c.up * 1.05, dn: c.dn * 1.05 }, 0.034, 0.024), M(0, 0, -0.03), '#cf3440').ball(0, -c.dn * 1.05 - 0.026, -0.03, 0.026, 0.016, 0.026, '#f3c74b', 10);
      break;
    }
    case 'wings': {
      const y = chest.y + chest.up * f.puff;
      const glass = new THREE.MeshStandardMaterial({ color: '#d8eefc', transparent: true, opacity: 0.78, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false });
      for (const s of [-1, 1]) {
        const w = new THREE.Group();
        for (const [l, wd, up, ba] of [[0.3, 0.12, 0.75, 0.25], [0.2, 0.09, 0.3, 0.6]]) {
          const g = shape(new THREE.CircleGeometry(1, 16), (p) => { p.x = (p.x + 1) / 2; p.y *= 0.5; });
          const o = new THREE.Mesh(g, glass);
          o.scale.set(l * u, wd * 2 * u, 1);
          o.rotation.set(-Math.PI / 2 + 0.5, 0, 0);
          const arm = new THREE.Group();
          arm.rotation.set(0, ba, up);
          arm.add(o);
          w.add(arm);
        }
        w.scale.x = s;
        w.position.set(s * 0.03, y - 0.01, chest.z * 0.45);
        rig.front.add(w);
        flutter.push({ o: w, kind: 'wing', side: s });
      }
      for (const [t, c] of [[0.35, '#2c2a2a'], [0.8, '#ffc928'], [1.25, '#2c2a2a']] as const) { const r = coat(f.front, f.puff * 1.03, t, t)[0]; a.loft([{ ...r, z: r.z - 0.024 }, { ...r, z: r.z + 0.024 }], c, { sides: 16 }); }
      break;
    }
    case 'lamb': {
      const r = f.back[f.back.length - 2];
      const k = new Kit(b, M(0, r.y + r.up * f.puff, r.z * 0.55, 0, 0.5, 0, Math.max(0.8, u * 0.95)));
      k.ball(0, 0.062, 0, 0.078, 0.066, 0.095, '#fffaf0', 12);
      for (let i = 0; i < 9; i++) k.ball(Math.sin(i * 2.4) * 0.058, 0.07 + (i % 3) * 0.02, Math.cos(i * 2.4) * 0.07, 0.036, 0.034, 0.036, '#fff6e4', 8);
      k.ball(0, 0.125, 0.092, 0.037, 0.041, 0.045, '#4a3d36', 11).ball(0, 0.158, 0.078, 0.036, 0.022, 0.032, '#fffaf0', 8);
      for (const s of [-1, 1]) {
        k.put(ball(8), M(s * 0.046, 0.132, 0.08, 0, 0, -s * 0.5, 0.026, 0.01, 0.014), '#4a3d36').ball(s * 0.018, 0.135, 0.13, 0.0085, 0.0095, 0.006, '#ffffff', 7).ball(s * 0.018, 0.135, 0.1355, 0.0045, 0.0055, 0.003, '#15110f', 6);
        for (const z of [0.05, -0.05]) k.put(cyl(0.012, 0.011, 0.075, 6), M(s * 0.072, 0.022, z, 0, 0, s * 0.45), '#4a3d36');
      }
      k.put(torus(0.036, 0.0075, 14), M(0, 0.1, 0.078, 1.1, 0, 0), '#5ca2dc');
      break;
    }
  }
  for (const [s, to] of [[a, rig.front], [b, rig.back]] as const) if (!s.empty) to.add(s.mesh());
  return flutter;
}

/** Put on whatever this dog's wearing. */
export function dress(rig: DogRig, f: Fit, look: Look): void {
  const w = look.wear;
  if (!w) return;
  const head = new Sculpt();
  const u = f.hw / 0.15;
  if (w.hat) HATS[w.hat]?.(new Kit(head, M(0, f.top - 0.014 * u, f.topZ, -0.1, 0, w.hat === 'bow' ? 0 : -0.05, u)), f, look);
  if (w.face) FACES[w.face]?.(new Kit(head, M()), f, u);
  if (!head.empty) rig.head.add(head.mesh());
  if (w.neck) {
    const n = new Sculpt();
    const r = f.neck;
    NECKS[w.neck]?.(new Kit(n, M(r.x ?? 0, r.y, r.z, -(r.a ?? 0))), { w: r.w * 1.02 + 0.008, up: r.up * 1.02 + 0.008, dn: r.dn * 1.02 + 0.008 }, look);
    if (!n.empty) rig.front.add(n.mesh());
  }
  if (w.back) rig.flutter = dressBack(w.back, rig, f, look);
}
