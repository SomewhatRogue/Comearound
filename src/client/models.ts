/**
 * Models built from primitives: chunky, readable from above, our own style (no asset packs).
 * Dogs are rigged as a front half and a back half joined at the middle, so the spine can curve:
 * low and stretched when sprinting, crouched with the head down when giving sheep the eye,
 * flat out when lying down. Breeds change proportions, ears, tail and fluff; coats change colours.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Look } from '../shared/protocol';

import { chickenMesh } from './chicken';
import { BUILD } from './dogs/breeds';
import type { Frame } from './dogs/pose';
import type { Flutter } from './dogs/wear';
import { sculptDog } from './dogs/dog';

const mats = new Map<string, THREE.MeshStandardMaterial>();

export function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  const key = color + JSON.stringify(extra);
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra })));
  return m;
}

export function mesh(geo: THREE.BufferGeometry, color: string | THREE.Material, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

export function group(name: string, ...kids: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  if (kids.length) g.add(...kids);
  return g;
}

export function blobShadow(r: number): THREE.Mesh {
  const blob = new THREE.Mesh(new THREE.CircleGeometry(r, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  return blob;
}

/** How big a breed is (1 = a collie), for framing the dressing-room camera. */
export function breedScale(breed: string): number {
  if (breed === 'chicken') return 0.62;
  return (BUILD as Record<string, { scale: number }>)[breed]?.scale ?? 1;
}

export interface DogRig {
  root: THREE.Group;
  /** Moves up and down with posture and gait. */
  rig: THREE.Group;
  front: THREE.Group;
  back: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[];
  ears: THREE.Object3D[];
  hip: number;
  leg: number;
  /** Its proportions, for fitting poses to it (dogs/pose.ts). */
  frame?: Frame;
  /** Clothes that move by themselves (dogs/wear.ts). */
  flutter?: Flutter[];
  /** The chicken's wings (flap when it runs, jumps or bawks). */
  wings?: THREE.Object3D[];
}

export function dogMesh(look: Look): DogRig {
  return look.breed === 'chicken' ? chickenMesh(look) : sculptDog(look);
}

export interface SheepRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Mesh[];
  mark: THREE.Mesh;
}

const WOOL = '#f3eee2';
const FACE = '#3b302b';

/** A sheep: a cloud of wool, a dark face with ears out sideways, four stick legs. */
/** A sheep. Black sheep (sorting fields) get dark wool. */
/**
 * Bake a part's plain pieces into one coloured mesh (one draw instead of six). Anything hidden, see-through,
 * or that moves by itself (a group) is left alone. With `key`, every sheep like this one shares the shape.
 */
const baked = new Map<string, THREE.BufferGeometry>();
export function fuse(part: THREE.Group, key?: string): void {
  const kids = part.children.filter((k): k is THREE.Mesh => k instanceof THREE.Mesh && k.visible && k.material instanceof THREE.MeshStandardMaterial && !k.material.transparent && k.material.side === THREE.FrontSide && !k.material.emissive.getHex());
  if (kids.length < 2) return;
  let geo = key ? baked.get(key) : undefined;
  if (!geo) {
    geo = mergeGeometries(kids.map((k) => {
      k.updateMatrix();
      const g = (k.geometry.index ? k.geometry.toNonIndexed() : k.geometry.clone()).applyMatrix4(k.matrix);
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      const c = (k.material as THREE.MeshStandardMaterial).color;
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      return g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }));
    if (key) baked.set(key, geo);
    else geo.userData.own = true;
  }
  part.remove(...kids);
  part.add(mesh(geo, mat('#ffffff', { vertexColors: true })));
}

/** `whole`: finished as it is, so bake it (named sheep add their own touches first). */
/** A lot of small still things as one: everything in `g` baked into a single mesh where it stands (labels, signs and see-through bits stay as they are). */
export function flatten(g: THREE.Object3D): THREE.Group {
  g.updateMatrixWorld(true);
  const out = group('flat');
  const parts: THREE.Object3D[] = [];
  g.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) parts.push(o); });
  for (const o of parts) if (!o.children.length) out.attach(o);
  fuse(out);
  // Whatever couldn't be baked stays in its own group.
  out.add(g);
  return out;
}

export function sheepMesh(black = false, whole = true): SheepRig {
  const root = group('sheep');
  const body = group('body');
  body.position.y = 0.42;
  root.add(body);
  const wool = mat(black ? '#3d3634' : WOOL);
  for (const [x, y, z, r] of [[0, 0.08, 0, 0.34], [0.14, 0.1, 0.18, 0.24], [-0.14, 0.1, 0.18, 0.24], [0.14, 0.1, -0.18, 0.24], [-0.14, 0.1, -0.18, 0.24], [0, 0.22, 0, 0.26]] as const) {
    body.add(at(mesh(new THREE.IcosahedronGeometry(r, 1), wool), x, y, z));
  }
  // The raddle mark: a dab of paint on the back, in the team's colour (versus).
  const mark = mesh(new THREE.CircleGeometry(0.14, 10), mat('#3d7dd8', { side: THREE.DoubleSide }), false);
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, 0.48, -0.08);
  mark.visible = false;
  body.add(mark);
  const head = group('head');
  head.position.set(0, 0.12, 0.38);
  head.add(mesh(new THREE.CapsuleGeometry(0.1, 0.12, 3, 8), FACE));
  head.children[0].rotation.x = Math.PI / 2 - 0.5;
  head.add(at(mesh(new THREE.IcosahedronGeometry(0.12, 1), wool), 0, 0.1, -0.04));
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.CapsuleGeometry(0.035, 0.1, 3, 5), FACE);
    ear.rotation.z = side * 1.3;
    head.add(at(ear, side * 0.13, 0.03, -0.02));
    head.add(at(mesh(new THREE.SphereGeometry(0.022, 5, 4), '#f6f2e6', false), side * 0.055, 0.04, 0.09));
  }
  body.add(head);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.14, 0.18], [0.14, 0.18], [-0.14, -0.18], [0.14, -0.18]]) {
    const leg = mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.4, 5), FACE);
    leg.geometry.translate(0, -0.2, 0);
    leg.position.set(x, 0.4, z);
    root.add(leg);
    legs.push(leg);
  }
  root.add(blobShadow(0.45));
  if (whole) {
    fuse(body, `body${black}`);
    fuse(head, `head${black}`);
  }
  return { root, body, head, legs, mark };
}

/** The goat: shaggier, horned, bearded, with floppy sideways ears and a judgemental face. */
/** Goat coats: each goat on a field looks a bit different, so you can tell who's doing what. */
const GOAT_COATS = [
  { body: '#e8e1d2', back: '#cfc4ad', face: '#d6ccb7' },
  { body: '#6b4a34', back: '#4a3324', face: '#e8e1d2' },
  { body: '#9b9790', back: '#7a766f', face: '#c9c4ba' },
];

export function goatMesh(variant = 0): { root: THREE.Group; head: THREE.Group; legs: THREE.Mesh[] } {
  const c = GOAT_COATS[variant % GOAT_COATS.length];
  const root = group('goat');
  const body = mesh(new THREE.BoxGeometry(0.56, 0.5, 0.95), c.body);
  body.position.y = 0.72;
  root.add(body);
  root.add(at(mesh(new THREE.BoxGeometry(0.5, 0.12, 0.7), c.back), 0, 1.0, -0.05));
  const head = group('head');
  head.position.set(0, 1.05, 0.55);
  head.add(mesh(new THREE.BoxGeometry(0.34, 0.36, 0.42), c.body));
  head.add(at(mesh(new THREE.BoxGeometry(0.26, 0.2, 0.18), c.face), 0, -0.1, 0.26));
  head.add(at(mesh(new THREE.ConeGeometry(0.06, 0.2, 5), '#b9ad94'), 0, -0.3, 0.26));
  for (const side of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.05, 0.3, 6), '#9a8a6a');
    horn.position.set(side * 0.1, 0.3, -0.08);
    horn.rotation.x = -0.6;
    head.add(horn);
    const ear = mesh(new THREE.CapsuleGeometry(0.045, 0.16, 3, 6), '#ddd4c2');
    ear.rotation.z = side * 1.4;
    head.add(at(ear, side * 0.25, 0.06, -0.05));
    // Rectangular pupils: the stare.
    head.add(at(mesh(new THREE.SphereGeometry(0.05, 8, 6), '#c8a24a', false), side * 0.12, 0.05, 0.2));
    head.add(at(mesh(new THREE.BoxGeometry(0.06, 0.018, 0.01), '#15110c', false), side * 0.12, 0.05, 0.25));
  }
  root.add(head);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.18, 0.32], [0.18, 0.32], [-0.18, -0.32], [0.18, -0.32]]) {
    const leg = mesh(new THREE.BoxGeometry(0.11, 0.48, 0.11), c.face);
    leg.geometry.translate(0, -0.24, 0);
    leg.position.set(x, 0.48, z);
    root.add(leg);
    legs.push(leg);
  }
  root.add(blobShadow(0.55));
  return { root, head, legs };
}

/** Props for the field. */
export function treeMesh(r: number, seed: number): THREE.Group {
  const g = group('tree');
  g.add(at(mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.4, 6), '#6b4a30'), 0, 0.7, 0));
  const greens = ['#5f8f45', '#6c9c4c', '#557f3e'];
  for (let i = 0; i < 3; i++) {
    const a = seed + i * 2.1;
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * (0.8 - i * 0.12), 0), greens[i]), Math.cos(a) * 0.35, 1.7 + i * 0.45, Math.sin(a) * 0.35));
  }
  return g;
}

export function rockMesh(r: number): THREE.Mesh {
  const m = mesh(new THREE.DodecahedronGeometry(r, 0), '#9a968c');
  m.scale.y = 0.6;
  m.position.y = r * 0.3;
  return m;
}

export function hayMesh(r: number): THREE.Group {
  const g = group('hay');
  const bale = mesh(new THREE.CylinderGeometry(r, r, r * 1.3, 12), '#d9b55a');
  bale.rotation.z = Math.PI / 2;
  bale.position.y = r;
  g.add(bale);
  for (const s of [-1, 1]) {
    const band = mesh(new THREE.TorusGeometry(r * 1.01, 0.03, 4, 14), '#a8843a');
    band.rotation.y = Math.PI / 2;
    band.position.set(s * r * 0.35, r, 0);
    g.add(band);
  }
  return g;
}

