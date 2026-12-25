/**
 * The sculpting kit the dogs are made with. A form is a skin stretched over rings (a loft), so a body
 * or a head is one clean shape, not a heap of balls. Every panel gets one flat colour, so markings
 * have crisp edges, and its shading is part flat, part smooth: soft facets that sit in this world.
 */
import * as THREE from 'three';

/** A ring: where it is, its half width, its height above and below the middle, and which way it faces (0: +z, up is positive). */
export interface Ring { y: number; z: number; w: number; up: number; dn: number; a?: number; x?: number }
/** What a panel looks like to whoever's painting it: its middle, its outward direction, and how far along the loft (0..1). */
export interface Panel { x: number; y: number; z: number; nx: number; ny: number; nz: number; t: number }
export type Paint = string | ((p: Panel) => string);

/** 0: flat facets. 1: perfectly smooth. */
const SOFT = 0.62;

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixRing = (a: Ring, b: Ring, k: number): Ring => ({ x: mix(a.x ?? 0, b.x ?? 0, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), w: mix(a.w, b.w, k), up: mix(a.up, b.up, k), dn: mix(a.dn, b.dn, k), a: mix(a.a ?? 0, b.a ?? 0, k) });

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const colours = new Map<string, THREE.Color>();
const rgb = (c: string) => colours.get(c) ?? (colours.set(c, new THREE.Color(c)), colours.get(c)!);

const LOCK = new THREE.LatheGeometry([[0, 0], [0.62, 0.05], [0.95, 0.24], [0.98, 0.45], [0.72, 0.72], [0.32, 0.93], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 9);

type V = THREE.Vector3;
const v = (x: number, y: number, z: number): V => new THREE.Vector3(x, y, z);

export class Sculpt {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  get empty(): boolean {
    return !this.pos.length;
  }

  private tri(p: V[], n: V[], c: string): void {
    const k = rgb(c);
    for (let i = 0; i < 3; i++) {
      this.pos.push(p[i].x, p[i].y, p[i].z);
      this.nor.push(n[i].x, n[i].y, n[i].z);
      this.col.push(k.r, k.g, k.b);
    }
  }

  /** Stretch a skin over the rings, first to last. `round`: how far each end bulges (0 leaves it flat). */
  loft(rings: Ring[], paint: Paint, { sides = 12, start = 0, end = 0 } = {}): this {
    const dome = (r: Ring, out: number): Ring[] => {
      const a = r.a ?? 0;
      return [[0.45, 0.9], [0.8, 0.6]].map(([k, o]) => ({ ...r, y: r.y + Math.sin(a) * out * o, z: r.z + Math.cos(a) * out * o, w: r.w * k, up: r.up * k, dn: r.dn * k }));
    };
    const tip = (r: Ring, out: number) => v(r.x ?? 0, r.y + Math.sin(r.a ?? 0) * out, r.z + Math.cos(r.a ?? 0) * out);
    const all = [...(start ? dome(rings[0], -start) : []), ...rings, ...(end ? dome(rings[rings.length - 1], end).reverse() : [])];
    const pts = all.map((r) => {
      const a = r.a ?? 0;
      return Array.from({ length: sides }, (_, i) => {
        // A panel, not an edge, runs along the very top.
        const th = ((i + 0.5) / sides) * Math.PI * 2;
        const [s, c] = [Math.sin(th), Math.cos(th)];
        const h = c * (c > 0 ? r.up : r.dn);
        return v((r.x ?? 0) + s * r.w, r.y + h * Math.cos(a), r.z - h * Math.sin(a));
      });
    });
    const flat = pts.slice(1).map((b, j) => b.map((_, i) => {
      const [p, q, r2, s] = [pts[j][i], b[i], b[(i + 1) % sides], pts[j][(i + 1) % sides]];
      return r2.clone().sub(p).cross(s.clone().sub(q)).normalize();
    }));
    const ends = [tip(rings[0], -start), tip(rings[rings.length - 1], end)];
    const facing = (r: Ring, k: number) => v(0, Math.sin(r.a ?? 0) * k, Math.cos(r.a ?? 0) * k);
    const smooth = (j: number, i: number): V => {
      const n = v(0, 0, 0);
      for (const dj of [j - 1, j]) for (const di of [i - 1, i]) { const f = flat[dj]?.[(di + sides) % sides]; if (f) n.add(f); }
      if (j === 0 && start) n.add(facing(rings[0], -1.5));
      if (j === all.length - 1 && end) n.add(facing(rings[rings.length - 1], 1.5));
      return n.normalize();
    };
    const soft = (f: V, j: number, i: number) => f.clone().multiplyScalar(1 - SOFT).addScaledVector(smooth(j, i % sides), SOFT).normalize();
    const colour = (m: V, n: V, t: number) => (typeof paint === 'string' ? paint : paint({ x: m.x, y: m.y, z: m.z, nx: n.x, ny: n.y, nz: n.z, t }));
    flat.forEach((row, j) => row.forEach((f, i) => {
      const i2 = (i + 1) % sides;
      const [a, b, c, d] = [pts[j][i], pts[j + 1][i], pts[j + 1][i2], pts[j][i2]];
      const hue = colour(a.clone().add(b).add(c).add(d).multiplyScalar(0.25), f, (j + 0.5) / flat.length);
      const [na, nb, nc, nd] = [soft(f, j, i), soft(f, j + 1, i), soft(f, j + 1, i2), soft(f, j, i2)];
      // The cut across each panel mirrors, left to right.
      if (i < sides / 2) this.tri([a, b, c], [na, nb, nc], hue), this.tri([a, c, d], [na, nc, nd], hue);
      else this.tri([a, b, d], [na, nb, nd], hue), this.tri([b, c, d], [nb, nc, nd], hue);
    }));
    for (const [k, j] of [[0, 0], [1, all.length - 1]]) {
      const r = rings[k ? rings.length - 1 : 0];
      const n = facing(r, k ? 1 : -1);
      for (let i = 0; i < sides; i++) {
        const [p, q] = [pts[j][i], pts[j][(i + 1) % sides]];
        const hue = colour(p.clone().add(q).add(ends[k]).multiplyScalar(1 / 3), n, k);
        const ns = (start && !k) || (end && k) ? [n, smooth(j, i), smooth(j, (i + 1) % sides)] : [n, n, n];
        if (k) this.tri([ends[k], q, p], [ns[0], ns[2], ns[1]], hue);
        else this.tri([ends[k], p, q], ns, hue);
      }
    }
    return this;
  }

  /** Any ready-made shape, placed and painted. */
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, paint: Paint): this {
    const n = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
    const [p, q] = [n.attributes.position, n.attributes.normal];
    for (let i = 0; i < p.count; i += 3) {
      const ps = [0, 1, 2].map((k) => v(p.getX(i + k), p.getY(i + k), p.getZ(i + k)));
      const ns = [0, 1, 2].map((k) => v(q.getX(i + k), q.getY(i + k), q.getZ(i + k)));
      const c = ps[0].clone().add(ps[1]).add(ps[2]).multiplyScalar(1 / 3);
      const f = ns[0].clone().add(ns[1]).add(ns[2]).normalize();
      this.tri(ps, ns, typeof paint === 'string' ? paint : paint({ x: c.x, y: c.y, z: c.z, nx: f.x, ny: f.y, nz: f.z, t: 0 }));
    }
    return this;
  }

  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, paint: Paint, seg = 10): this {
    return this.add(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)), new THREE.Matrix4().makeTranslation(x, y, z).scale(v(rx, ry, rz)), paint);
  }

  /** A lock of fur: a soft teardrop from `from`, `len` long. */
  lock(from: [number, number, number], dir: [number, number, number], len: number, w: number, thick: number, paint: Paint): this {
    const d = v(...dir).normalize();
    const g = LOCK;
    const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d);
    return this.add(g, new THREE.Matrix4().compose(v(...from), q, v(w, len, thick)), paint);
  }

  /**
   * A thin leaf, for ears: an outline (going up one side, over and down the other) with a soft bulge
   * behind and a hollow in front. `bend` moves each point afterwards (to fold a tip over, or hang it).
   */
  leaf(outline: [number, number][], depth: number, outer: Paint, inner: Paint, bend: (p: V) => V = (p) => p, rim = 0.7): this {
    const n = outline.length;
    const top = Math.max(...outline.map((o) => o[1]));
    const mid = v(0, top * 0.36, 0);
    const out = outline.map(([x, y]) => bend(v(x, y, 0)));
    const ins = outline.map(([x, y]) => bend(v(x * rim, mid.y + (y - mid.y) * rim, 0.004)));
    const back = outline.map(([x, y]) => bend(v(x * 0.55, mid.y + (y - mid.y) * 0.62, -depth)));
    const [hollow, hump] = [bend(v(0, mid.y, -depth * 0.35)), bend(v(0, mid.y, -depth * 1.15))];
    const face = (p: V[], c: Paint) => {
      const f = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
      const m = p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1 / 3);
      this.tri(p, [f, f, f], typeof c === 'string' ? c : c({ x: m.x, y: m.y, z: m.z, nx: f.x, ny: f.y, nz: f.z, t: 0 }));
    };
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      face([out[k], out[i], ins[i]], outer), face([out[k], ins[i], ins[k]], outer);
      face([ins[k], ins[i], hollow], inner);
      face([out[i], out[k], back[k]], outer), face([out[i], back[k], back[i]], outer);
      face([back[i], back[k], hump], outer);
    }
    return this;
  }

  mesh(): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    // Belongs to one dog: thrown away with it.
    g.userData.own = true;
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
