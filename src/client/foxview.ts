/** The foxes on screen: low and slinking, flat out, or making off backwards with somebody's sheep. */
import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { FieldDef } from '../shared/field';
import type { FoxPub } from '../shared/protocol';
import { at, blobShadow, fuse, group, mesh } from './models';
import { label } from './scene';
import { heightAt } from './terrain';

interface Rig { root: THREE.Group; body: THREE.Group; head: THREE.Group; tail: THREE.Group; legs: THREE.Group[] }

function foxMesh(): Rig {
  const [red, cream, black] = ['#d0662a', '#f3e6d2', '#33261f'];
  const ball = (r: number, sx: number, sy: number, sz: number) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(sx, sy, sz);
    return g;
  };
  const body = group('body', at(mesh(ball(0.2, 0.8, 0.85, 1.9), red), 0, 0.42, 0), at(mesh(ball(0.16, 0.85, 0.95, 1), cream), 0, 0.39, 0.26));
  const head = group('head', mesh(ball(0.15, 1, 0.85, 1), red), at(mesh(ball(0.1, 1.15, 0.6, 0.9), cream), 0, -0.05, 0.05));
  const nose = mesh(new THREE.ConeGeometry(0.065, 0.24, 6), red);
  nose.rotation.x = Math.PI / 2;
  head.add(at(nose, 0, -0.03, 0.2), at(mesh(new THREE.SphereGeometry(0.026, 6, 5), black), 0, -0.03, 0.32));
  for (const s of [-1, 1]) {
    head.add(at(mesh(new THREE.ConeGeometry(0.06, 0.18, 4), red), s * 0.085, 0.16, -0.02), at(mesh(new THREE.ConeGeometry(0.035, 0.1, 4), black), s * 0.087, 0.2, -0.01));
    head.add(at(mesh(new THREE.SphereGeometry(0.02, 6, 5), '#f2c84b', false), s * 0.075, 0.03, 0.12), at(mesh(new THREE.SphereGeometry(0.011, 5, 4), '#111111', false), s * 0.078, 0.03, 0.135));
  }
  head.position.set(0, 0.55, 0.42);
  const tail = group('tail', at(mesh(ball(0.13, 0.9, 0.9, 2.2), red), 0, 0, -0.26), at(mesh(ball(0.095, 0.9, 0.9, 1.3), cream), 0, 0, -0.55));
  tail.position.set(0, 0.46, -0.34);
  tail.rotation.x = 0.45;
  const legs = [[-0.09, 0.22], [0.09, 0.22], [-0.09, -0.22], [0.09, -0.22]].map(([x, z]) => {
    const l = group('leg', at(mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.36, 5), black), 0, -0.18, 0));
    l.position.set(x, 0.36, z);
    return l;
  });
  fuse(body);
  fuse(head);
  const root = group('fox', body, head, tail, ...legs, blobShadow(0.42));
  root.scale.setScalar(1.35);
  return { root, body, head, tail, legs };
}

const SAY: Partial<Record<FoxPub['mood'], string>> = { dash: '!', drag: 'mine now' };

class FoxView {
  readonly rig = foxMesh();
  private bubble: CSS2DObject;
  private facing: number;
  private phase = 0;
  private last: { x: number; z: number };

  constructor(scene: THREE.Scene, f: FoxPub) {
    this.rig.root.position.set(f.x, 0, f.z);
    this.facing = f.rot;
    this.last = { x: f.x, z: f.z };
    this.bubble = label('', 'goat-bubble fox');
    this.bubble.position.y = 1.15;
    this.rig.root.add(this.bubble);
    scene.add(this.rig.root);
  }

  sync(f: FoxPub, field: FieldDef, dt: number, k: number): void {
    const { root, body, head, tail, legs } = this.rig;
    root.position.x += (f.x - root.position.x) * k;
    root.position.z += (f.z - root.position.z) * k;
    root.position.y = heightAt(field, root.position.x, root.position.z);
    const speed = Math.hypot(root.position.x - this.last.x, root.position.z - this.last.z) / Math.max(dt, 1e-3);
    [this.last.x, this.last.z] = [root.position.x, root.position.z];
    // Dragging, it goes backwards, pulling.
    const face = f.mood === 'drag' ? f.rot + Math.PI : f.rot;
    let d = face - this.facing;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    root.rotation.y = this.facing += d * (1 - Math.exp(-dt * 9));
    this.phase += dt * Math.min(speed, 8) * 3.4;
    const amp = Math.min(0.85, speed * 0.16);
    legs.forEach((l, i) => (l.rotation.x = Math.sin(this.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * amp));
    // Slinking: belly down, head out, tail straight behind.
    const low = f.mood === 'hide' ? 1 : f.mood === 'stalk' ? 0.7 : 0;
    const drop = -0.13 * low;
    body.position.y += (drop - body.position.y) * Math.min(1, dt * 6);
    head.position.y += (0.55 + drop * 1.7 - head.position.y) * Math.min(1, dt * 6);
    tail.position.y = 0.46 + body.position.y;
    tail.rotation.x += ((f.mood === 'dash' || f.mood === 'run' ? 0.05 : 0.5) - tail.rotation.x) * Math.min(1, dt * 5);
    tail.rotation.y = Math.sin(this.phase * 0.5) * 0.25;
    const say = SAY[f.mood] ?? '';
    this.bubble.visible = !!say;
    if (this.bubble.element.textContent !== say) this.bubble.element.textContent = say;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.rig.root);
    this.rig.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.bubble.element.remove();
  }
}

export class Foxes {
  private views = new Map<string, FoxView>();
  constructor(private scene: THREE.Scene) {}

  sync(foxes: FoxPub[] | undefined, key: string, field: FieldDef, dt: number, k: number): void {
    const seen = new Set<string>();
    for (const f of foxes ?? []) {
      const id = `${key}:${f.id}`;
      seen.add(id);
      let v = this.views.get(id);
      if (!v) this.views.set(id, (v = new FoxView(this.scene, f)));
      v.sync(f, field, dt, k);
    }
    for (const [id, v] of this.views) if (!seen.has(id)) (v.dispose(this.scene), this.views.delete(id));
  }
}
