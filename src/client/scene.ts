/**
 * Renderer, camera, light, and the field. The field is drawn from the same FieldDef the server
 * collides against (src/shared/field.ts), so a fence on screen is a fence in the rules.
 * Look: late-afternoon light over a meadow, standard lit flat colours, one hemisphere and one
 * shadowed sun, neutral tonemapping, gentle fog, a narrow-FOV camera looking down at ~50 degrees.
 */
import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { gateOf, penWalls, type FieldDef } from '../shared/field';
import type { PublicView } from '../shared/protocol';
import { at, hayMesh, mat, mesh, rockMesh, treeMesh } from './models';
import { WaterFx, pondSurfaces } from './water';
import { buildHazards } from './hazardsview';
import { Scenery } from './scenery';
import { heightAt } from './terrain';
import { lowFences } from './lowfence';
import { AgilityCourse, type AgilityEvents } from './agility';
import { Wildlife } from './wildlife';
import { animateProps, windmillMesh } from './props';
import { ValleyView } from './valley/view';

export const TEAM_COLORS = ['#3d7dd8', '#e8762c'] as const;
export const TEAM_NAMES = ['Blue', 'Orange'] as const;

/** Times the WebGL context was lost and restored (shown in the phone diagnostics). */
export let glLost = 0;
export let glRestored = 0;

export interface Stage {
  renderer: THREE.WebGLRenderer;
  labels: CSS2DRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  resize(): void;
}

export function label(text: string, cls: string): CSS2DObject {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  return new CSS2DObject(el);
}

export function makeStage(host: HTMLElement, lowfx = false, phone = false): Stage {
  // Phones get a lighter renderer: big shadow maps and full-res buffers can make a phone drop the
  // WebGL context, which freezes the picture while everything else keeps running.
  const renderer = new THREE.WebGLRenderer({ antialias: !lowfx && !phone, preserveDrawingBuffer: !phone, powerPreference: 'default' });
  renderer.setPixelRatio(lowfx ? 1 : Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
  renderer.shadowMap.enabled = !lowfx;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    glLost++;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => (glRestored++));
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  host.appendChild(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  const sky = new THREE.Color('#a9cbe0');
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 45, 95);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200);

  const hemi = new THREE.HemisphereLight('#fff1d2', '#557a3c', 1.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe6bf', 2.3);
  sun.position.set(-14, 26, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 80 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);


  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();
  return { renderer, labels, scene, camera, sun, hemi, resize };
}

/** The current field's ground, fences, pens and props. Rebuilt when the field changes. */
export class FieldView {
  private group: THREE.Group | null = null;
  private scenery: Scenery | null = null;
  private wildlife: Wildlife | null = null;
  private water: WaterFx | null = null;
  /** The field's agility course, if it has one (main.ts runs it with your dog). */
  agility: AgilityCourse | null = null;
  agilityEvents: AgilityEvents = { onStep: () => {}, onWrong: () => {}, onFinish: () => {} };
  id = '';
  /** The Long Drive's valley: built the first time it's shown, then kept. */
  valley: ValleyView | null = null;

  constructor(private stage: Stage, private lowfx: boolean, private phone = false) {}

  /** On the Long Drive right now? */
  get driving(): boolean {
    return !!this.valley?.group.visible;
  }

  show(f: FieldDef, mode: 'trials' | 'versus'): void {
    const id = `${f.id}|${mode}`;
    if (id === this.id) return;
    this.id = id;
    if (this.valley) this.valley.group.visible = !!f.drive;
    if (this.group) {
      this.stage.scene.remove(this.group);
      this.group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
        if (o instanceof CSS2DObject) o.element.remove();
      });
    }
    if (f.drive) {
      this.group = this.scenery = this.wildlife = this.water = this.agility = null;
      if (!this.valley) {
        this.valley = new ValleyView(f, this.lowfx ? 'low' : this.phone ? 'phone' : 'high');
        this.stage.scene.add(this.valley.group);
      }
      return;
    }
    // Back in the fields: their own light, colours and lens (the weather sets the brightness).
    this.stage.hemi.color.set('#fff1d2');
    this.stage.hemi.groundColor.set('#557a3c');
    this.stage.sun.color.set('#ffe6bf');
    this.stage.sun.position.set(-14, 26, 10);
    this.stage.sun.target.position.set(0, 0, 0);
    this.stage.camera.fov = 34;
    this.stage.camera.far = 200;
    this.stage.camera.updateProjectionMatrix();
    this.group = buildField(f, this.lowfx);
    this.scenery = new Scenery(f, this.lowfx);
    this.group.add(this.scenery.group);
    this.water = new WaterFx(f, this.lowfx);
    this.wildlife = new Wildlife(f, this.lowfx);
    this.group.add(this.wildlife.group);
    this.agility = f.agility?.length ? new AgilityCourse(f, (x, z) => heightAt(f, x, z), this.agilityEvents) : null;
    if (this.agility) this.group.add(this.agility.group);
    this.stage.scene.add(this.group);
  }

  /** Ripples: where each dog is drawn, how hard it's raining (0..1), where the camera looks. */
  ripples(dt: number, dogs: Iterable<[string, { x: number; z: number }]>, wet: number, focus: { x: number; z: number }): void {
    this.water?.update(dt, dogs, wet, focus);
  }

  /** Clouds, butterflies, ducks and birds. `you`: your dog, for how loud a startled duck is. */
  update(time: number, dt: number, pub: PublicView, you: { x: number; z: number } | null = null): void {
    this.scenery?.update(time, dt, pub.wind);
    this.wildlife?.update(pub, you, time, dt);
    if (!this.group || !this.scenery) return;
    animateProps(this.group, time, dt, pub.wind.s);
    // Challenge pens: live counts on the signs, and gates that swing shut when the count is right.
    for (const o of this.group.children) {
      const st = pub.pens[o.userData.pen as number];
      if (!st) continue;
      if (o.name === 'gate') o.rotation.y += ((st.closed ? o.userData.shut : o.userData.open) - o.rotation.y) * Math.min(1, dt * 6);
      if (o.name === 'quota' && o instanceof CSS2DObject) {
        o.element.textContent = `${st.count} / ${st.quota}${st.closed ? ' \u2713' : st.quota !== null && st.count > st.quota ? ' too many!' : ''}`;
        o.element.classList.toggle('done', st.closed);
        o.element.classList.toggle('over', st.quota !== null && st.count > st.quota);
      }
    }
  }
}

function buildField(f: FieldDef, lowfx: boolean): THREE.Group {
  const g = new THREE.Group();
  // Outer fence: posts and two rails.
  const hw = f.w / 2;
  const hd = f.d / 2;
  const fence = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.16, 1.0, 0.16);
  // Each side is a run of rails between gaps (a broken fence leaves a hole).
  const sides: { side: 'n' | 's' | 'e' | 'w'; alongX: boolean; fixed: number; len: number }[] = [
    { side: 'n', alongX: true, fixed: -hd, len: f.w }, { side: 's', alongX: true, fixed: hd, len: f.w },
    { side: 'w', alongX: false, fixed: -hw, len: f.d }, { side: 'e', alongX: false, fixed: hw, len: f.d },
  ];
  for (const sd of sides) {
    const holes = (f.gaps ?? []).filter((q) => q.side === sd.side).map((q) => [q.at - q.w / 2, q.at + q.w / 2]).sort((a, b) => a[0] - b[0]);
    const runs: [number, number][] = [];
    let start = -sd.len / 2;
    for (const [a, b] of holes) {
      runs.push([start, a]);
      start = b;
    }
    runs.push([start, sd.len / 2]);
    for (const [a, b] of runs) {
      if (b - a < 0.2) continue;
      const n = Math.max(1, Math.round((b - a) / 2.5));
      for (let i = 0; i <= n; i++) {
        const t = a + ((b - a) * i) / n;
        fence.add(sd.alongX ? post(postGeo, t, sd.fixed) : post(postGeo, sd.fixed, t));
      }
      for (const y of [0.45, 0.8]) {
        const rail = mesh(new THREE.BoxGeometry(sd.alongX ? b - a : 0.07, 0.08, sd.alongX ? 0.07 : b - a), '#c8a46e');
        rail.position.set(sd.alongX ? (a + b) / 2 : sd.fixed, y, sd.alongX ? sd.fixed : (a + b) / 2);
        fence.add(rail);
      }
    }
  }
  g.add(fence);
  g.add(buildHazards(f));

  // Pens: dirt floor, fences with the gate gap, a swung-open gate, and a team flag in versus.
  for (const p of f.pens) {
    const floor = mesh(new THREE.PlaneGeometry(p.w, p.d), '#b49a6a', false);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(p.x, 0.01, p.z);
    floor.receiveShadow = true;
    g.add(floor);
    for (const w of penWalls(p)) {
      const len = Math.hypot(w.bx - w.ax, w.bz - w.az);
      const n = Math.max(1, Math.round(len / 1.2));
      for (let i = 0; i <= n; i++) g.add(post(postGeo, w.ax + ((w.bx - w.ax) * i) / n, w.az + ((w.bz - w.az) * i) / n, '#8a6a42'));
      for (const y of [0.4, 0.75]) {
        const rail = mesh(new THREE.BoxGeometry(len, 0.09, 0.08), '#e2c38c');
        rail.position.set((w.ax + w.bx) / 2, y, (w.az + w.bz) / 2);
        rail.rotation.y = -Math.atan2(w.bz - w.az, w.bx - w.ax);
        g.add(rail);
      }
    }
    const gt = gateOf(p);
    // The gate leaf, swung open outward against the fence.
    const [sx, sz] = [-gt.oz, gt.ox];
    const hinge = { x: gt.x + sx * (p.gateW / 2), z: gt.z + sz * (p.gateW / 2) };
    const leaf = new THREE.Group();
    for (const y of [0.35, 0.7]) leaf.add(at(mesh(new THREE.BoxGeometry(p.gateW * 0.9, 0.08, 0.06), '#f0dcae'), (p.gateW * 0.9) / 2, y, 0));
    leaf.add(at(mesh(new THREE.BoxGeometry(0.08, 0.5, 0.06), '#f0dcae'), p.gateW * 0.88, 0.52, 0));
    // Swung right open, flat against the outside of the pen fence (nothing collides with it, so it
    // stays out of the way rather than sticking out into the field).
    leaf.position.set(hinge.x + gt.ox * 0.09, 0, hinge.z + gt.oz * 0.09);
    const open = -Math.atan2(sz, sx);
    leaf.rotation.y = open;
    // Challenge pens: the gate swings shut across the gap when the count is right, swinging out
    // through the field side (never through the fence).
    const mid = (d: number) => Math.cos(open + d / 2) * gt.ox - Math.sin(open + d / 2) * gt.oz;
    const shut = open + (mid(Math.PI) > mid(-Math.PI) ? Math.PI : -Math.PI);
    leaf.name = 'gate';
    leaf.userData = { pen: f.pens.indexOf(p), open, shut };
    g.add(leaf);
    // Sorting fields: a white pen and a black pen. Versus: team pens.
    const name = p.quota !== undefined ? `0 / ${p.quota}` : p.team === null ? 'PEN' : f.sort ? `${p.team ? 'Black' : 'White'} sheep` : `${TEAM_NAMES[p.team]} pen`;
    const sign = label(name, `pen-label${p.team === null ? '' : f.sort ? ` wool${p.team}` : ` team${p.team}`}`);
    sign.position.set(gt.x + gt.ox * 1.2, 0.3, gt.z + gt.oz * 1.2);
    if (p.quota !== undefined) {
      sign.name = 'quota';
      sign.userData = { pen: f.pens.indexOf(p) };
    }
    g.add(sign);
    if (p.team !== null && !f.sort) {
      const flag = new THREE.Group();
      flag.add(at(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), '#6b4a30'), 0, 1.2, 0));
      flag.add(at(mesh(new THREE.BoxGeometry(0.03, 0.5, 0.8), TEAM_COLORS[p.team]), 0, 2.1, 0.4));
      flag.position.set(p.x - sx * (p.w / 2), 0, p.z - sz * (p.d / 2));
      g.add(flag);
    }
  }

  // Ponds: one surface for the lot, overlapping ones joined into one smooth shore.
  g.add(pondSurfaces(f, lowfx));
  for (const o of f.obstacles) {
    if (o.kind === 'bramble' || o.kind === 'pond') continue;
    const seed = o.x * 1.7 + o.z;
    const obj = o.kind === 'tree' ? treeMesh(o.r, seed) : o.kind === 'rock' ? rockMesh(o.r) : o.kind === 'hay' ? hayMesh(o.r) : windmillMesh(o.r / 1.7);
    obj.position.x += o.x;
    obj.position.z += o.z;
    // Everything sits on the lie of the land (windmills are on the level).
    obj.position.y += heightAt(f, o.x, o.z) - (o.kind === 'rock' || o.kind === 'tree' ? 0.04 : 0);
    g.add(obj);
  }
  g.add(lowFences(f, (x, z) => heightAt(f, x, z)));

  return g;
}

function post(geo: THREE.BufferGeometry, x: number, z: number, color = '#a8834f'): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, 0.5, z);
  m.castShadow = true;
  return m;
}

/**
 * The camera follows your dog from above and behind. In the lobby it sits closer, so you can
 * see your dog (breed, coat, those blue eyes). It eases, never snaps.
 */
export function followCamera(stage: Stage, x: number, z: number, dt: number, close: boolean, tour = false, dress = 0): void {
  const portrait = stage.camera.aspect < 1;
  // Dressing your dog in the lobby: low and close, at the dog's eye level, so its face and collar show.
  // `dress` is the dog's size, so a chihuahua gets a closer look than a malinois.
  if (dress) {
    const k = 0.45 + 0.55 * dress;
    // Wide enough that the dogs either side of yours in the lobby's row show too.
    const back = portrait ? 9.5 * (0.6 + 0.4 * dress) : 5.4 * k;
    const want = new THREE.Vector3(x, portrait ? 4 * (0.6 + 0.4 * dress) : 2.5 * k, z + back);
    stage.camera.position.lerp(want, 1 - Math.exp(-dt * 3));
    stage.camera.lookAt(stage.camera.position.x, 0.5 * k, stage.camera.position.z - back);
    return;
  }
  // On tour (a field's intro) the camera rides higher and glides more slowly between shots.
  // A phone held sideways is short: ride a little higher so there's field above and below the dog.
  const shortWide = !portrait && innerHeight < 500;
  const h = close ? 7 : (portrait ? 28 : shortWide ? 23 : 19) * (tour ? 1.25 : 1);
  const back = close ? 7.5 : (portrait ? 17 : shortWide ? 15.5 : 14) * (tour ? 1.25 : 1);
  const want = new THREE.Vector3(x, h, z + back);
  const k = 1 - Math.exp(-dt * (close ? 3 : tour ? 3.2 : 5));
  stage.camera.position.lerp(want, k);
  stage.camera.lookAt(stage.camera.position.x, 0, stage.camera.position.z - back);
}
