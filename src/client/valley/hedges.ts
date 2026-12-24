/** Hedgerows between the hillside fields: real bushes close by, and further off one rough ribbon of leaf. */
import * as THREE from 'three';
import type { FieldDef } from '../../shared/field';
import { inside } from '../../shared/valley';
import { groundAt, noise, quilt, riverDist, roadDist, unquilt } from './ground';
import { LANDS } from './lands';

const REACH = { x: 150, z0: -205, z1: 124 };

/** Nearer the walls than this, hedges are bushes. */
const CLOSE = 34;

export function hedgerows(f: FieldDef, step: number, bush: (x: number, z: number) => void): THREE.Mesh {
  const d = f.drive!;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const [dark, light] = LANDS[d.land].hedge.map((c) => new THREE.Color(c));
  const free = (x: number, z: number) => Math.abs(x) < REACH.x && z > REACH.z0 && z < REACH.z1 && inside(d, x, z) < -7
    && riverDist(f, x, z) > 5 && roadDist(d, z) > 5 && !(z < -64 && z > -134 && Math.abs(x) < 36) && !(z > 78 && Math.abs(x) < 34);

  const run = (pts: [number, number][]) => {
    let last = -1;
    pts.forEach(([x, z], i) => {
      // Gaps here and there: gateways, and places the hedge has given up.
      if (!free(x, z) || noise(x * 0.11 + 31, z * 0.11) < 0.2) return void (last = -1);
      if (inside(d, x, z) > -CLOSE) {
        const next = pts[i + 1] ?? pts[i];
        const n = Math.max(1, Math.round(Math.hypot(next[0] - x, next[1] - z) / (step * 0.6)));
        for (let k = 0; k < n; k++) bush(x + ((next[0] - x) * k) / n, z + ((next[1] - z) * k) / n);
        return void (last = -1);
      }
      const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const h = 1 + 1.1 * noise(x * 0.8, z * 0.8);
      const w = 0.7 + 0.5 * noise(x * 0.7 + 9, z * 0.7);
      const y = groundAt(f, x, z) - 0.25;
      const at = pos.length / 3;
      for (const [side, up] of [[-1, 0], [-0.85, 0.7], [0, 1.08], [0.85, 0.7], [1, 0]]) {
        pos.push(x + nx * w * side, y + h * up, z + nz * w * side);
        const c = dark.clone().lerp(light, up * (0.5 + 0.5 * noise(x * 1.7 + side, z * 1.7)));
        col.push(c.r, c.g, c.b);
      }
      if (last >= 0) for (let k = 0; k < 4; k++) idx.push(last + k, at + k, last + k + 1, last + k + 1, at + k, at + k + 1);
      last = at;
    });
  };

  const corners = [[-REACH.x, REACH.z0], [REACH.x, REACH.z0], [-REACH.x, REACH.z1], [REACH.x, REACH.z1]].map(([x, z]) => quilt(x, z));
  const [u0, u1] = [Math.floor(Math.min(...corners.map((c) => c.u))) - 1, Math.ceil(Math.max(...corners.map((c) => c.u))) + 1];
  const [v0, v1] = [Math.floor(Math.min(...corners.map((c) => c.v))) - 1, Math.ceil(Math.max(...corners.map((c) => c.v))) + 1];
  const line = (n: number, at: (t: number) => [number, number]) => run(Array.from({ length: n + 1 }, (_, i) => at(i / n)));
  for (let u = u0; u <= u1; u++) {
    line(Math.round(((v1 - v0) * 19) / step), (t) => unquilt(u, v0 + (v1 - v0) * t, u));
    for (let v = v0; v <= v1; v++) line(Math.max(2, Math.round(25 / step)), (t) => unquilt(u + t, v, u));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide }));
  return m;
}
