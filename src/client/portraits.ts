/**
 * Little pictures of dogs for the dog creator, taken with the game's own renderer: one a frame, just
 * before the real picture is drawn over the top. Each is kept, so going back to a page is instant.
 */
import * as THREE from 'three';
import type { Look } from '../shared/protocol';
import { packWear } from '../shared/wardrobe';
import { breedScale, dogMesh } from './models';
import type { Stage } from './scene';

/** head: three-quarter head and shoulders. body: the whole dog. face: nose to nose. badge: the head, close, for a small round picture. bust: head and chest. */
export type Shot = 'head' | 'body' | 'face' | 'badge' | 'bust';
/** Drawn at this many (CSS) pixels square, whatever size it's shown at. */
const SIZE = 250;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d5e3b6');
const key = new THREE.DirectionalLight('#fff0d0', 3);
key.position.set(-2.5, 3.5, 4);
const rim = new THREE.DirectionalLight('#dcebff', 2.6);
rim.position.set(2.5, 2.5, -4);
scene.add(new THREE.HemisphereLight('#f2f6ff', '#a9b981', 2), key, rim);
const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 40);

const done = new Map<string, HTMLCanvasElement>();
const queue: { id: string; look: Look; shot: Shot; into: HTMLCanvasElement[] }[] = [];

/** Fill this canvas with the picture: now if we have it, or as soon as it's taken. */
export function portrait(into: HTMLCanvasElement, look: Look, shot: Shot): void {
  const id = [shot, look.breed, look.coat, look.eyes, look.collar, look.build ?? 0, packWear(look.wear)].join('|');
  const have = done.get(id);
  if (have) return copy(have, into);
  const q = queue.find((p) => p.id === id);
  if (q) q.into.push(into);
  else queue.push({ id, look: { ...look }, shot, into: [into] });
}

function copy(from: HTMLCanvasElement, to: HTMLCanvasElement): void {
  [to.width, to.height] = [from.width, from.height];
  to.getContext('2d')!.drawImage(from, 0, 0);
  to.classList.add('ready');
}

/** Take the next picture, if one's wanted. Call right before drawing the frame proper. */
export function takePortrait(stage: Stage): void {
  // Nobody's looking at it any more (they changed page): skip it.
  while (queue.length && !queue[0].into.some((c) => c.isConnected)) queue.shift();
  const job = queue.shift();
  if (!job) return;
  const rig = dogMesh(job.look);
  // The soft shadow blob is for grass, not for a portrait.
  rig.root.traverse((o) => { if (o instanceof THREE.Mesh && (o.material as THREE.Material).transparent) o.visible = false; });
  rig.root.rotation.y = job.shot === 'face' ? 0.12 : job.shot === 'head' || job.shot === 'badge' || job.shot === 'bust' ? 0.62 : 1.05;
  if (job.shot === 'body') rig.head.rotation.y = -0.55;
  scene.add(rig.root);
  rig.root.updateMatrixWorld(true);
  const at = new THREE.Vector3();
  let wide: number;
  if (job.shot === 'body') {
    const box = new THREE.Box3();
    rig.rig.traverse((o) => { if (o instanceof THREE.Mesh && o.visible) box.expandByObject(o); });
    box.getCenter(at);
    const s = box.getSize(new THREE.Vector3());
    wide = Math.max(s.x, s.y) * 1.16;
  } else {
    rig.head.getWorldPosition(at);
    const s = breedScale(job.look.breed);
    at.y += job.shot === 'face' ? 0.02 * s : job.shot === 'bust' ? -0.17 * s : job.look.wear?.hat ? 0.1 * s : -0.02 * s;
    if (job.shot !== 'face') at.x += 0.06 * s;
    wide = ({ face: 0.52, badge: job.look.wear?.hat ? 0.74 : 0.62, head: job.look.wear?.hat ? 0.84 : job.look.wear?.face ? 0.66 : 0.82, bust: 0.88, body: 0.82 }[job.shot]) * s * (job.look.breed === 'chicken' ? 1.1 : 1);
  }
  const far = wide / (2 * Math.tan((cam.fov * Math.PI) / 360));
  cam.position.set(at.x, at.y + far * 0.1, at.z + far);
  cam.lookAt(at);

  const r = stage.renderer;
  const px = Math.round(SIZE * r.getPixelRatio());
  const auto = r.shadowMap.autoUpdate;
  r.shadowMap.autoUpdate = false;
  r.setViewport(0, 0, SIZE, SIZE);
  r.setScissor(0, 0, SIZE, SIZE);
  r.setScissorTest(true);
  r.render(scene, cam);
  const out = document.createElement('canvas');
  [out.width, out.height] = [px, px];
  out.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - px, px, px, 0, 0, px, px);
  r.setScissorTest(false);
  r.setViewport(0, 0, r.domElement.width / r.getPixelRatio(), r.domElement.height / r.getPixelRatio());
  r.shadowMap.autoUpdate = auto;
  scene.remove(rig.root);
  rig.root.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.userData.own) o.geometry.dispose(); });

  done.set(job.id, out);
  for (const c of job.into) if (c.isConnected) copy(out, c);
}
