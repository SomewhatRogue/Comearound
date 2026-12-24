/**
 * The touches that make a dog a dog: a neck, haunches and shoulders, eyebrows, cheeks, a jaw and a
 * tongue, soft insides to the ears, a glint in the eye. Added to the plain shapes in models.ts, then
 * each part is baked into one mesh so a dog costs less to draw than it did without them.
 */
import * as THREE from 'three';
import type { Breed } from '../shared/looks';
import { at, fuse, mesh, type BreedShape, type DogRig } from './models';

const PINK = '#e79a98';
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const TONGUES: Breed[] = ['golden', 'corgi', 'husky', 'pug'];
const CHEEKS: Breed[] = ['husky', 'keeshond', 'shepherd', 'collie', 'corgi'];

const ball = (r: number, color: string, x: number, y: number, z: number) => {
  const m = mesh(new THREE.IcosahedronGeometry(r, 1), color);
  m.scale.set(x, y, z);
  return m;
};

export function detail(d: DogRig, breed: Breed, s: BreedShape, coat: { main: string; accent: string; mask: string; saddle?: string }): void {
  const g = s.girth;
  const half = s.body / 2;
  const { main, accent, mask } = coat;

  // A neck, from between the shoulders up into the back of the head.
  const [a, b] = [new THREE.Vector3(0, g * 0.15, half - g * 0.1), new THREE.Vector3(0, g * 0.85, half + g * 0.62)];
  const neck = mesh(new THREE.CylinderGeometry(0.1 * (s.head ?? 1), g * 0.82, a.distanceTo(b), 9, 1), coat.saddle ?? main);
  neck.position.copy(a).lerp(b, 0.5);
  neck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  if (!s.fluff) d.front.add(neck);
  if (breed === 'collie') {
    // The white collar and shirt front.
    d.front.add(at(ball(g * 0.98, accent, 0.86, 0.95, 0.72), 0, g * 0.22, half + g * 0.3));
    d.front.add(at(ball(g * 0.62, accent, 0.8, 1.05, 0.8), 0, -g * 0.55, half + g * 0.18));
  }
  if (breed === 'golden') for (const [y, z, r] of [[-0.75, 0.28, 0.5], [-1.0, 0.0, 0.42], [-0.95, -0.45, 0.36]]) d.front.add(at(ball(g * r, accent, 0.7, 0.9, 1), 0, g * y, half + g * z));

  // Shoulders and haunches, on the legs so they swing with them.
  d.legs.forEach((leg, i) => {
    const hind = i > 1;
    const side = i % 2 ? 1 : -1;
    leg.add(at(ball(g * (hind ? 0.72 : 0.56), hind || !coat.saddle ? main : main, 0.5, hind ? 1.05 : 1.1, hind ? 0.95 : 0.75), side * g * 0.1, hind ? -g * 0.02 : g * 0.05, hind ? 0.01 : 0));
    // The back of the hind leg: a hock.
    if (hind && s.leg > 0.22) {
      const hock = mesh(new THREE.ConeGeometry(0.035 * s.scale + 0.01, s.leg * 0.42, 5), main);
      hock.rotation.x = -0.5;
      leg.add(at(hock, 0, -s.leg * 0.45, -0.045));
    }
  });

  const h = d.head;
  const r = 0.15;
  if (!s.flatFace) {
    const jaw = mesh(new THREE.CapsuleGeometry(0.048, Math.max(0.01, s.snout * 0.8), 3, 7), s.darkMuzzle ? mask : accent);
    jaw.rotation.x = Math.PI / 2 + 0.12;
    h.add(at(jaw, 0, -0.095, r * 0.62 + s.snout * 0.42));
  }
  if (TONGUES.includes(breed)) {
    const tongue = mesh(new THREE.CapsuleGeometry(0.024, 0.045, 2, 6), PINK);
    tongue.scale.z = 0.45;
    tongue.rotation.x = -0.35;
    h.add(at(tongue, 0, s.flatFace ? -0.105 : -0.125, r * 0.72 + s.snout * 0.85 + (s.flatFace ? 0.055 : 0.02)));
  }
  for (const side of [-1, 1]) {
    // Eyebrows, on dark faces.
    if (coat.saddle || breed === 'malinois' || breed === 'husky' || breed === 'chihuahua') h.add(at(ball(0.021, accent, 1.25, 0.8, 0.8), side * 0.052, 0.088, r * 0.78));
    if (CHEEKS.includes(breed)) {
      const tuft = mesh(new THREE.ConeGeometry(0.05, 0.12, 4), breed === 'collie' || breed === 'shepherd' ? mask : accent);
      tuft.rotation.set(0.5, 0, side * 2.5);
      h.add(at(tuft, side * 0.115, -0.06, -0.005));
    }
    const er = s.bigEyes ? 0.042 : 0.03;
    const spark = new THREE.Mesh(new THREE.SphereGeometry(er * 0.27, 5, 4), glint);
    h.add(at(spark, side * (s.bigEyes ? 0.072 : 0.066) + er * 0.3, 0.058, r * 0.85 + er * 1.12));
    if (s.ears === 'prick' || s.ears === 'bat' || s.ears === 'giant') {
      const ear = d.ears[side < 0 ? 0 : 1] as THREE.Group;
      const [w, tall, y] = s.ears === 'prick' ? [0.035, 0.105, 0.05] : s.ears === 'bat' ? [0.05, 0.145, 0.065] : [0.058, 0.155, 0.075];
      const inner = mesh(new THREE.ConeGeometry(w, tall, 4), breed === 'husky' || breed === 'corgi' || breed === 'chihuahua' ? PINK : '#8a5a50', false);
      inner.scale.z = 0.5;
      ear.add(at(inner, 0, y, w * 0.72));
    }
  }

  if (s.tail === 'plume' || s.tail === 'feather') {
    const bend = d.tail.children[0] as THREE.Group;
    bend.add(at(ball(0.082, main, 0.75, 1.5, 0.95), 0, -0.17, -0.015), at(ball(0.088, main, 0.75, 1.4, 1), 0, -0.29, -0.02), at(ball(0.07, s.tail === 'plume' ? accent : main, 0.75, 1.2, 0.95), 0, -0.4, -0.012));
  }
  bake(d);
}

/** One mesh per moving part. The eyes, the glints and the collar strap keep their own materials. */
function bake(d: DogRig): void {
  for (const p of [d.front, d.back, d.head, ...d.legs, ...(d.ears as THREE.Group[]), d.tail.children[0] as THREE.Group]) fuse(p);
}
