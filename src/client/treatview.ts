/**
 * Treats in the world: the picnic basket, the word and the ring when somebody uses something, the
 * puffs while it lasts, and the shimmer under sheep who've been stared at. The rules are
 * server/treats.ts; this only watches.
 */
import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { FieldDef } from '../shared/field';
import type { DogPub, PublicView } from '../shared/protocol';
import { TRICK, type Trick } from '../shared/treats';
import { at, blobShadow, fuse, group, mesh } from './models';
import { label } from './scene';
import { heightAt } from './terrain';
import type { Trails } from './trails';

const HELD = 40;

function basketMesh(): THREE.Group {
  const [wicker, dark, cloth, red] = ['#c08a4a', '#9a6a34', '#fff6e4', '#d8443c'];
  const body = group('basket', at(mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.4, 12), wicker), 0, 0.2, 0));
  for (const y of [0.06, 0.2, 0.36]) body.add(at(mesh(new THREE.TorusGeometry(0.365 + y * 0.16, 0.028, 5, 16).rotateX(Math.PI / 2), dark), 0, y, 0));
  const handle = mesh(new THREE.TorusGeometry(0.37, 0.032, 6, 16, Math.PI), dark);
  body.add(at(handle, 0, 0.38, 0));
  // A checked cloth over half of it, and what's inside the other half.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    const a = 0.5 + (i / 6) * Math.PI * 1.1;
    const sq = mesh(new THREE.BoxGeometry(0.17, 0.02, 0.13), (i + j) % 2 ? red : cloth);
    sq.position.set(Math.sin(a) * (0.12 + j * 0.13), 0.43 - (j === 2 ? 0.06 : 0) + (j === 0 ? 0.02 : 0), Math.cos(a) * (0.12 + j * 0.13));
    sq.rotation.set(0, a, 0);
    sq.rotateX(j === 2 ? 0.8 : 0.05);
    body.add(sq);
  }
  body.add(at(mesh(new THREE.SphereGeometry(0.1, 8, 6), '#d8443c'), -0.2, 0.44, -0.06), at(mesh(new THREE.SphereGeometry(0.09, 8, 6), '#7fae3e'), -0.08, 0.45, -0.24));
  const loaf = mesh(new THREE.CapsuleGeometry(0.07, 0.26, 3, 8), '#d99a4e');
  loaf.rotation.set(0.5, 0.4, 1.0);
  body.add(at(loaf, -0.24, 0.52, -0.2));
  fuse(body);
  const root = group('picnic', body, blobShadow(0.55));
  root.scale.setScalar(1.25);
  return root;
}

export class TreatView {
  private basket: THREE.Group | null = null;
  private tag: CSS2DObject | null = null;
  private used = new Map<string, number>();
  private pulse = new Map<string, number>();
  private held: THREE.InstancedMesh | null = null;
  /** Somebody used one: the sound and the word are main.ts's. */
  onUse: (d: DogPub, t: Trick, at: THREE.Vector3) => void = () => {};
  /** It's squeaking again. */
  onSqueak: (at: THREE.Vector3) => void = () => {};

  constructor(private scene: THREE.Scene, private trails: Trails, private ring: (x: number, z: number, max: number, color: string) => void) {}

  sync(pub: PublicView, field: FieldDef, pos: Map<string, THREE.Vector3>, speedOf: (id: string) => number, dt: number, time: number): void {
    this.lay(pub, field, time);
    for (const d of pub.dogs) {
      const p = pos.get(d.id);
      if (!p || d.spectator) continue;
      const was = this.used.get(d.id);
      this.used.set(d.id, d.used);
      if (was !== undefined && d.used > was && d.lastTrick) {
        this.onUse(d, d.lastTrick, p);
        const [far, hue] = ({ squeaky: [TRICK.lureRange, '#f7cf3f'], stare: [TRICK.stareRange, '#a9dcf2'], sausage: [2, '#f0a583'], rolled: [4, '#a8c152'] } as const)[d.lastTrick];
        this.ring(p.x, p.z, far, hue);
        this.pulse.set(d.id, 0.7);
      }
      if (!d.fx) continue;
      const ground = heightAt(field, p.x, p.z);
      if (d.fx === 'sausage') this.trails.puff(d.id, 'zoom', { x: p.x, y: ground + 0.15, z: p.z }, speedOf(d.id), 1, false, ground, dt);
      if (d.fx === 'rolled') this.trails.puff(d.id, 'stink', { x: p.x, y: p.y + 0.5, z: p.z }, speedOf(d.id), 1, false, ground, dt);
      if (d.fx === 'lure') {
        const left = (this.pulse.get(d.id) ?? 0) - dt;
        this.pulse.set(d.id, left <= 0 ? 0.8 : left);
        if (left <= 0) (this.ring(p.x, p.z, 5, '#f7cf3f'), this.onSqueak(p));
      }
    }
    this.stares(pub, field, time);
  }

  private lay(pub: PublicView, field: FieldDef, time: number): void {
    const b = pub.phase !== 'lobby' && pub.basket ? field.drive?.basket : undefined;
    if (!b) {
      if (this.basket?.parent) (this.basket.removeFromParent(), this.tag!.element.remove());
      return;
    }
    if (!this.basket) {
      this.basket = basketMesh();
      this.tag = label('Picnic!', 'sheep-say nom');
      this.tag.position.y = 1.15;
      this.basket.add(this.tag);
    }
    if (!this.basket.parent) this.scene.add(this.basket);
    this.basket.position.set(b.x, heightAt(field, b.x, b.z), b.z);
    this.basket.rotation.y = 0.6 + Math.sin(time * 1.4) * 0.06;
  }

  /** A pale ring under everyone who's been told to stay. */
  private stares(pub: PublicView, field: FieldDef, time: number): void {
    const held = pub.sheep.filter((s) => s.held && !s.lost).slice(0, HELD);
    if (!held.length && !this.held?.count) return;
    if (!this.held) {
      this.held = new THREE.InstancedMesh(new THREE.RingGeometry(0.62, 0.8, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.8, depthWrite: false }), HELD);
      this.held.frustumCulled = false;
      this.scene.add(this.held);
    }
    const m = new THREE.Matrix4();
    const k = 1 + 0.08 * Math.sin(time * 7);
    held.forEach((s, i) => this.held!.setMatrixAt(i, m.makeScale(k, 1, k).setPosition(s.x, heightAt(field, s.x, s.z) + 0.07, s.z)));
    this.held.count = held.length;
    this.held.instanceMatrix.needsUpdate = true;
  }
}
