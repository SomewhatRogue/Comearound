/**
 * The shut gate: a five-bar gate in a wall, a bell on a post beyond it, and the strip of jumps down
 * the side that gets a dog round to it. And the ford: stepping stones, depth posts and a sign.
 */
import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { FieldDef } from '../../shared/field';
import { Rng } from '../../shared/rng';
import { gearMesh } from '../agilitygear';
import { flatten, mat, mesh } from '../models';
import { label } from '../scene';
import { groundAt } from './ground';
import { Baker } from './kit';
import { signboard } from './places';

const OAK = '#6d4c33';
const PALE = '#d8cba8';

export class Gateway {
  readonly group = new THREE.Group();
  private leaf = new THREE.Group();
  private bell = new THREE.Group();
  private ring: THREE.Mesh;
  private note: CSS2DObject;
  private open = 0;
  private swing = 0;

  constructor(f: FieldDef) {
    const g = f.drive!.gate!;
    const Y = (x: number, z: number) => groundAt(f, x, z);
    const b = new Baker();
    // The posts, with a stone cap each.
    for (const s of [-1, 1]) b.place(g.x + s * (g.w / 2 + 0.12), Y(g.x + s * (g.w / 2), g.z), g.z).box(0.34, 1.7, 0.34, OAK, 0, 0.75, 0).box(0.44, 0.12, 0.44, '#8a6a42', 0, 1.62, 0);
    // The bell: a post with an arm, and a rope down to dog height.
    const by = Y(g.bell.x, g.bell.z);
    b.place(g.bell.x, by, g.bell.z).box(0.18, 2.3, 0.18, OAK, 0.5, 1.1, 0).box(0.8, 0.13, 0.13, OAK, 0.2, 2.2, 0).box(0.5, 0.09, 0.09, OAK, 0.32, 1.98, 0, 0, 0, 0.8);
    // Hurdle panels slanting in to the tunnel's mouth.
    for (const l of f.lowFences ?? []) {
      if (l.kind !== 'edge' || Math.abs(l.a[0] - l.b[0]) < 0.1) continue;
      const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
      const [mx, mz] = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
      b.place(mx, Y(mx, mz), mz, -Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]));
      for (const h of [0.25, 0.55, 0.85]) b.box(len, 0.1, 0.06, PALE, 0, h, 0);
      for (const s of [-1, 0, 1]) b.box(0.1, 1.05, 0.1, OAK, (s * len) / 2, 0.45, 0);
    }
    this.group.add(b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true })));
    const gear = new THREE.Group();
    for (const p of g.gear) gear.add(gearMesh(p, Y(p.x, p.z)));
    this.group.add(flatten(gear));

    // The gate, hung on the post away from the jumps.
    const hinge = Math.sign(g.x - g.run.x) || 1;
    const leaf = new Baker();
    leaf.place(0, 0, 0);
    const w = g.w - 0.16;
    for (const h of [0.28, 0.5, 0.74, 1, 1.28]) leaf.box(w, 0.1, 0.07, PALE, (-hinge * w) / 2, h, 0);
    for (const t of [0.02, 0.5, 0.98]) leaf.box(0.12, 1.2, 0.09, '#c9b98f', -hinge * w * t, 0.75, 0);
    leaf.box(Math.hypot(w, 1), 0.09, 0.06, '#c9b98f', (-hinge * w) / 2, 0.78, 0.05, 0, 0, hinge * Math.atan2(1, w));
    this.leaf.add(leaf.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })));
    this.leaf.position.set(g.x + (hinge * w) / 2, Y(g.x, g.z), g.z);
    this.leaf.userData.hinge = hinge;
    this.group.add(this.leaf);

    const brass = mat('#e2b13c', { roughness: 0.35, metalness: 0.5 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 0.32, 12, 1, true), brass);
    cup.position.y = -0.2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), brass);
    dome.position.y = -0.04;
    const rope = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.1, 5), '#e8dcc0', false);
    rope.position.y = -0.9;
    const tassel = mesh(new THREE.IcosahedronGeometry(0.09, 0), '#c8372d', false);
    tassel.position.y = -1.45;
    this.bell.add(cup, dome, rope, tassel);
    (brass as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    this.bell.position.set(g.bell.x, by + 2.12, g.bell.z);
    this.group.add(this.bell);

    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.75, 40), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.6, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(g.bell.x, by + 0.12, g.bell.z);
    this.note = label('Ring me', 'sheep-say nom');
    this.note.position.set(g.bell.x, by + 2.7, g.bell.z);
    this.group.add(this.ring, this.note);
    const way = signboard('DOGS ONLY', 1.5, 0.4, g.run.x, Y(g.run.x, g.run.from) + 1.25, g.run.from + 0.5, 0);
    this.group.add(way);
    const pole = mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), OAK);
    pole.position.set(g.run.x, Y(g.run.x, g.run.from) + 0.6, g.run.from + 0.42);
    this.group.add(pole);
  }

  update(shut: boolean, time: number, dt: number, from: { x: number; z: number } | null): void {
    if (!shut && this.open === 0) this.swing = 1;
    this.open = shut ? 0 : Math.min(1, this.open + dt * 0.9);
    const k = this.open;
    // Swings away from the sheep, and bounces once against its stop.
    const a = k === 0 ? 0 : 1.75 * (1 - Math.pow(1 - k, 3)) - 0.12 * Math.sin(k * Math.PI) * k;
    this.leaf.rotation.y = -this.leaf.userData.hinge * a;
    this.swing = Math.max(0, this.swing - dt * 0.35);
    this.bell.rotation.z = Math.sin(time * 11) * 0.55 * this.swing + Math.sin(time * 1.3) * 0.03;
    this.ring.visible = shut;
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.3 * Math.sin(time * 4);
    this.note.visible = shut && !!from && Math.hypot(from.x - this.ring.position.x, from.z - this.ring.position.z) < 26;
  }

  dispose(): void {
    this.note.element.remove();
  }
}

/** A ford: flat stones along its lower edge, black and white posts at the corners, and a sign. */
export function fordMarks(f: FieldDef): THREE.Group {
  const g = new THREE.Group();
  const s = f.streams?.[0];
  const ford = s?.bridges[0];
  if (!s || !ford?.ford) return g;
  const rng = new Rng(Math.round(ford.x * 31 + 7));
  const down = Math.sign(s.current ?? 1);
  const b = new Baker();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [ford.x + sx * (ford.w / 2 + 0.3), ford.z + sz * (s.w / 2 + 0.5)];
    b.place(x, groundAt(f, x, z), z);
    for (let i = 0; i < 5; i++) b.box(0.15, 0.32, 0.15, i % 2 ? '#2f2d2c' : '#f2eee4', 0, 0.16 + i * 0.32, 0);
  }
  // Rocks where the shallows end: you can see where not to be.
  for (let i = 0; i < 7; i++) {
    const [x, z] = [ford.x + down * (ford.w / 2 + rng.range(0.2, 0.9)), ford.z + ((i - 3) / 3) * (s.w / 2 - 0.3)];
    b.place(x, -0.2, z, rng.range(0, 3)).add(new THREE.IcosahedronGeometry(rng.range(0.22, 0.42), 0), rng.pick(['#8f8b80', '#a29d90', '#7d7a72']), 0, 0, 0);
  }
  g.add(b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })));
  const [x, z] = [ford.x - down * (ford.w / 2 + 1.4), ford.z + s.w / 2 + 1.6];
  const pole = mesh(new THREE.BoxGeometry(0.12, 1.7, 0.12), OAK);
  pole.position.set(x, groundAt(f, x, z) + 0.75, z);
  g.add(pole, signboard(down > 0 ? 'FORD \u25B6\u25B6' : '\u25C0\u25C0 FORD', 1.5, 0.42, x, groundAt(f, x, z) + 1.4, z + 0.1, 0));
  return g;
}
