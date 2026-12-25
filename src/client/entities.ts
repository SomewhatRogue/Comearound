/**
 * Keeps the 3D world in step with server snapshots: dogs (posed by posture), sheep, the goat,
 * and the little effects that teach the rules: the eye cone in front of a crouched dog, the calm
 * ring around a dog lying down, the bark and bleat rings.
 * Positions ease toward the latest snapshot; your own dog is predicted from input in main.ts.
 */
import { posesFor, type Pose, type Poses } from './dogs/pose';
import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { AG, onTable } from '../shared/agility';
import { fieldById } from '../shared/field';
import type { DogPub, PublicView } from '../shared/protocol';
import { DOG, GOAT, SHEEP } from '../shared/tuning';
import { GoatView } from './goatview';
import { jumpAt, type Jump } from './lowfence';
import { heightAt } from './terrain';
import { Hearts, newIdle, patSound, tickIdle, type Idle } from './lobbypack';
import { sfx } from './sfx';
import { dogMesh, sheepMesh, type DogRig, type SheepRig } from './models';
import { mudCoat, showMud, type MudCoat } from './mud';
import { MOOD, STRAY_ID, castOf } from '../shared/valley';
import { Foxes } from './foxview';
import { CAPE_REST } from './dogs/wear';
import { Trails } from './trails';
import { TreatView } from './treatview';
import { castRig, castSay, type CastRig } from './valley/castrig';
import { TEAM_COLORS, label, type Stage } from './scene';

/** How high a dog's leap over a low fence goes (the rail tops out around 0.6 m). */
const JUMP_HEIGHT = 0.72;

const lerpAngle = (a: number, b: number, k: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

interface DogView { jump: Jump['phase']; jumpScale: number; rig: DogRig; tag: CSS2DObject; key: string; facing: number; phase: number; poses: Poses; pose: Pose; lastX: number; lastZ: number; speed: number; eye: THREE.Mesh; calm: THREE.Mesh; barks: number; pets: number; idle: Idle; size: number; pitch: number; chicken: boolean; flap: number; mud: MudCoat; lift: number; still: number }
interface SheepView { rig: SheepRig; facing: number; phase: number; lastX: number; lastZ: number; speed: number; penned: boolean; hop: number; jitter: number; cast: CastRig | null; gone?: number; base?: number }

export class Entities {
  private dogs = new Map<string, DogView>();
  private sheep = new Map<string, SheepView>();
  private goats = new Map<string, GoatView>();
  private rings: { m: THREE.Mesh; t: number; max: number }[] = [];
  // Points along -y in its own plane, which becomes +z (the dog's forward) once laid flat.
  private eyeGeo = new THREE.CircleGeometry(DOG.eyeRange, 24, -Math.PI / 2 - DOG.eyeCone, DOG.eyeCone * 2);
  private calmGeo = new THREE.RingGeometry(DOG.calmRadius - 0.15, DOG.calmRadius, 40);
  private ringGeo = new THREE.RingGeometry(0.85, 1, 40);
  private hearts: Hearts;
  readonly trails: Trails;
  readonly treats: TreatView;
  private foxes: Foxes;
  /** Smoothed render positions, for the HUD (pops) and sounds. */
  readonly pos = new Map<string, THREE.Vector3>();
  /** Fired when a dog barks or the goat bleats, with where (for sounds). */
  onBark: (d: DogPub, at: THREE.Vector3) => void = () => {};
  onBleat: (at: THREE.Vector3) => void = () => {};
  /** A named sheep just started something (MOOD in valley.ts). */
  onSheepSay: (id: number, mood: number, at: THREE.Vector3) => void = () => {};
  /** Where each sheep is drawn. */
  readonly sheepPos = new Map<number, THREE.Vector3>();

  /** Everything on the ground, for the grass to part round. */
  feet(): { x: number; z: number; r: number }[] {
    return [...[...this.pos.values()].map((p) => ({ x: p.x, z: p.z, r: 0.85 })), ...[...this.sheepPos.values()].map((p) => ({ x: p.x, z: p.z, r: 0.6 }))];
  }

  /** Stood on something this high (the dog creator's stone). */
  perch = 0;
  /** Name tags that would sit on top of each other: whoever is up to something wins. */
  /** `sees`: how far off a name can be read (less in mist). */
  tidyTags(sees = 46): void {
    const cam = this.stage.camera;
    const [W, H] = [innerWidth, innerHeight];
    // The goat's patience only matters once she's near.
    for (const g of this.goats.values()) g.tag.visible = Math.hypot(g.rig.root.position.x - cam.position.x, g.rig.root.position.z - cam.position.z) < 34;
    const taken: [number, number][] = [];
    const all = [...this.sheep.values()].flatMap((v) => (v.cast?.tag.visible ? [{ c: v.cast, at: v.rig.root.position }] : []));
    all.sort((a, b) => Number(b.c.mood > 0) - Number(a.c.mood > 0));
    for (const { c, at } of all) {
      const p = this.v.copy(at).project(cam);
      const [x, y] = [(p.x * W) / 2, (p.y * H) / 2];
      const far = Math.hypot(at.x - cam.position.x, at.z - cam.position.z) > sees;
      // Somebody waiting to be found calls out when you're near enough to go and get her.
      if (c.mood === MOOD.waiting) c.say.element.style.opacity = Math.hypot(at.x - cam.position.x, at.z - cam.position.z) > 38 ? '0' : '1';
      const show = !far && taken.every(([a, b]) => Math.abs(a - x) > 58 || Math.abs(b - y) > 19);
      if (show) taken.push([x, y]);
      c.tag.element.style.opacity = show ? '1' : '0';
    }
  }
  private v = new THREE.Vector3();

  constructor(private stage: Stage) {
    this.hearts = new Hearts();
    this.foxes = new Foxes(stage.scene);
    this.trails = new Trails(stage.scene);
    this.treats = new TreatView(stage.scene, this.trails, (x, z, max, c) => this.ring(x, z, max, c));
  }
  /** Each dog's size and bark pitch (set by main.ts from the breed), for hearts and yips. */
  sizeOf: (breed: string) => number = () => 1;
  pitchOf: (look: DogPub['look']) => number = () => 1;

  /** The field being drawn (for the lie of the land and its low fences). */
  private field = fieldById('practice');

  sync(pub: PublicView, you: string, predicted: { x: number; z: number; rot: number } | null, dt: number, time: number): void {
    this.field = fieldById(pub.fieldId);
    const k = 1 - Math.exp(-dt * 14);
    this.syncDogs(pub, you, predicted, dt, k, time);
    this.syncSheep(pub, dt, k, time, predicted);
    this.syncGoat(pub, dt, k, time);
    this.foxes.sync(pub.foxes, `${pub.fieldId}:${pub.fieldIdx}`, this.field, dt, k);
    this.treats.sync(pub, this.field, this.pos, (id) => this.dogs.get(id)?.speed ?? 0, dt, time);
    this.trails.tick(dt, this.stage.camera);
    this.hearts.tick(dt);
    // Expanding rings for barks and bleats.
    for (const r of this.rings) {
      r.t += dt;
      const p = Math.min(1, r.t / 0.6);
      r.m.scale.setScalar(0.5 + p * r.max);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - p);
    }
    for (const r of this.rings.filter((q) => q.t >= 0.6)) {
      this.stage.scene.remove(r.m);
      (r.m.material as THREE.Material).dispose();
    }
    this.rings = this.rings.filter((q) => q.t < 0.6);
  }

  private ring(x: number, z: number, max: number, color: string): void {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, heightAt(this.field, x, z) + 0.06, z);
    this.stage.scene.add(m);
    this.rings.push({ m, t: 0, max });
  }

  private syncDogs(pub: PublicView, you: string, predicted: { x: number; z: number; rot: number } | null, dt: number, k: number, time: number): void {
    const seen = new Set<string>();
    for (const d of pub.dogs) {
      if (d.spectator) continue;
      seen.add(d.id);
      const key = JSON.stringify(d.look) + d.team + pub.mode;
      let v = this.dogs.get(d.id);
      // A new outfit (or team): rebuild the dog, with a poof if it was just a change of clothes.
      let poof = false;
      if (v && v.key !== key) {
        poof = pub.phase === 'lobby';
        this.removeDog(d.id);
        v = undefined;
      }
      if (!v) v = this.addDog(d, key, you, pub.mode === 'versus');
      if (poof) {
        v.idle.poof = 0.5;
        sfx.poof();
        this.ring(d.x, d.z, 1.6, d.look.collar);
      }
      const mine = d.id === you && predicted;
      const tx = mine ? predicted.x : d.x;
      const tz = mine ? predicted.z : d.z;
      const root = v.rig.root;
      if (root.position.lengthSq() === 0) root.position.set(tx, 0, tz);
      root.position.x += (tx - root.position.x) * (mine ? 1 : k);
      root.position.z += (tz - root.position.z) * (mine ? 1 : k);
      // Standing on the lie of the land.
      root.position.y = heightAt(this.field, root.position.x, root.position.z);
      // Up on an agility table: a quick hop up (and down off it).
      const table = this.field.agility?.some((q) => onTable(q, root.position.x, root.position.z)) ? AG.tableH : this.perch;
      v.lift += (table - v.lift) * Math.min(1, dt * 14);
      root.position.y += v.lift + Math.sin(Math.min(1, Math.abs(table - v.lift) / AG.tableH) * Math.PI) * 0.18;
      const moved = Math.hypot(root.position.x - v.lastX, root.position.z - v.lastZ) / Math.max(dt, 1e-3);
      v.speed += (moved - v.speed) * Math.min(1, dt * 10);
      [v.lastX, v.lastZ] = [root.position.x, root.position.z];
      v.facing = lerpAngle(v.facing, mine ? predicted.rot : d.rot, 1 - Math.exp(-dt * 12));
      root.rotation.y = v.facing;
      this.pos.set(d.id, root.position);
      // Jumping a low fence: gather, leap (a real arc over the rail), land.
      // A sprinting dog's leap goes half as long again (kept for the whole jump once it starts).
      if (v.jump === 'none') v.jumpScale = d.posture === 'sprint' ? 1.5 : 1;
      const jump = d.frozen ? { phase: 'none' as const, t: 0 } : jumpAt(this.field, root.position.x, root.position.z, v.facing, v.jumpScale);
      if (jump.phase === 'leap') root.position.y += JUMP_HEIGHT * (v.jumpScale > 1 ? 1.08 : 1) * Math.sin(jump.t * Math.PI);
      if (jump.phase === 'leap' && v.jump === 'gather' && d.id === you) sfx.whoosh();
      if (jump.phase === 'land' && v.jump === 'leap') {
        this.ring(root.position.x, root.position.z, 1.1, '#cdb88a');
        if (d.id === you) sfx.thud();
      }
      v.jump = jump.phase;

      // Standing about in the hub: get up to something now and then.
      v.still = v.speed < 0.3 ? v.still + dt : 0;
      const waiting = pub.phase === 'lobby' && !d.lineup && d.posture === 'walk' && !d.down && v.still > 1.5;
      const idle = v.idle;
      if (waiting) tickIdle(idle, time);
      else idle.act = 'stand';
      // A pat: hearts, a yip, and a happy wiggle for a moment.
      if (d.pets > v.pets) {
        this.hearts.burst(root, v.size);
        patSound(v.pitch, d.id === you, v.chicken);
        idle.happy = 1.6;
        idle.act = 'stand';
        idle.until = time + 2;
      }
      v.pets = d.pets;
      idle.happy = Math.max(0, idle.happy - dt);
      idle.poof = Math.max(0, idle.poof - dt);
      // (On the creator's stone, sitting is charming; lying down hides what you're choosing.)
      const lobbyPose = waiting && !idle.happy ? ({ sit: 'sit', lie: this.perch ? 'sit' : 'down', bow: 'bow', stand: null } as const)[idle.act] : null;

      // Pose: ease toward the posture's shape (snappily, mid-jump).
      const jumpPose = jump.phase === 'none' || (jump.phase === 'land' && jump.t > 0.55) ? null : jump.phase;
      const want = v.poses[d.frozen ? 'frozen' : jumpPose ?? (d.cower ? 'cower' : d.down ? 'down' : lobbyPose ?? d.posture)];
      const pk = 1 - Math.exp(-dt * (jumpPose ? 18 : 8));
      for (const f of Object.keys(want) as (keyof Pose)[]) v.pose[f] += (want[f] - v.pose[f]) * pk;
      const p = v.pose;
      const r = v.rig;
      const moving = v.speed > 0.4 && !d.frozen && jump.phase !== 'leap';
      v.phase += dt * (moving ? Math.min(v.speed, 9) * (d.posture === 'sprint' ? 2.1 : 2.6) : 0);
      const gallop = d.posture === 'sprint' && moving;
      const amp = moving ? Math.min(0.75, 0.25 + v.speed * 0.08) * (d.posture === 'crouch' ? 0.6 : 1) : 0;
      const bob = moving ? Math.abs(Math.sin(v.phase)) * (gallop ? 0.08 : 0.03) : 0;
      r.rig.position.y = r.hip * p.y + bob;
      r.front.rotation.x = p.front + (gallop ? Math.sin(v.phase) * 0.12 : 0);
      r.back.rotation.x = p.back + (gallop ? -Math.sin(v.phase) * 0.1 : 0);
      r.head.rotation.x = p.head;
      // Waiting: looking about, a head tilt when happy, a little hop, and breathing.
      const happy = idle.happy > 0 ? Math.min(1, idle.happy) : 0;
      r.head.rotation.y += ((waiting ? idle.glance : 0) - r.head.rotation.y) * Math.min(1, dt * 3);
      r.head.rotation.z = happy * Math.sin(time * 3.2) * 0.3;
      const hop = Math.abs(Math.sin(time * 11)) * 0.07 * happy + Math.sin(Math.min(1, idle.poof * 2) * Math.PI) * 0.25;
      r.rig.position.y += hop + (waiting ? Math.sin(time * 2.4 + v.lastX) * 0.008 : 0);
      r.legs.forEach((leg, i) => {
        const isFront = i < 2;
        // Walk: diagonal pairs. Gallop: front pair together, back pair together, out of phase.
        const ph = gallop ? (isFront ? 0 : Math.PI * 0.8) + (i % 2) * 0.35 : (i === 0 || i === 3 ? 0 : Math.PI);
        leg.rotation.x = (isFront ? p.frontLegs : p.backLegs) + Math.sin(v.phase + ph) * amp;
        // In the air: front legs reach forward then down for the landing, back legs push off then trail.
        if (jump.phase === 'leap') leg.rotation.x = isFront ? -1.2 + 0.8 * jump.t : 0.55 + 0.45 * jump.t;
        leg.scale.y = isFront ? p.frontFold : p.backFold;
      });
      // The body's pitch: nose dips in the gather, up on the way up, down on the way over, level on landing.
      const pitch = jump.phase === 'gather' ? -0.1 * jump.t : jump.phase === 'leap' ? 0.42 * Math.cos(jump.t * Math.PI) : jump.phase === 'land' ? -0.16 * Math.max(0, 1 - jump.t * 2) : 0;
      r.rig.rotation.x += (pitch - r.rig.rotation.x) * (1 - Math.exp(-dt * 22));
      r.tail.rotation.x = p.tail;
      r.tail.rotation.y = Math.sin(time * (moving ? 9 : happy ? 15 : lobbyPose === 'bow' ? 11 : 4)) * (d.frozen || d.cower ? 0.05 : happy ? 0.6 : 0.35);
      // Cowering after lightning: a shiver.
      r.rig.position.x = d.cower ? Math.sin(time * 45) * 0.025 : 0;
      for (const e of r.ears) e.rotation.x = d.frozen ? -0.6 : jump.phase === 'leap' || d.posture === 'sprint' ? -0.4 : 0;
      // A chicken: wings flap when it runs flat out, jumps or bawks, and its head bobs as it walks.
      if (r.wings) {
        v.flap = Math.max(0, v.flap - dt);
        const flapping = !d.frozen && (gallop || jump.phase !== 'none' || v.flap > 0 || happy > 0);
        const spread = flapping ? 0.7 + 0.6 * Math.sin(time * 34) : 0.06;
        r.wings.forEach((w, i) => (w.rotation.z += ((i ? -1 : 1) * -spread - w.rotation.z) * Math.min(1, dt * 20)));
        if (moving) r.head.position.z = 0.16 + Math.sin(v.phase * 2) * 0.035;
      }
      showMud(v.mud, d.mud ?? 0);
      // Clothes with a mind of their own: a cape streams out behind, wings buzz.
      const rush = Math.min(1, v.speed / 8);
      for (const f of r.flutter ?? []) {
        if (f.kind === 'cape') f.o.rotation.x += (CAPE_REST + rush * 0.52 + Math.sin(time * 11 + v.phase * 0.2) * 0.07 * rush - f.o.rotation.x) * Math.min(1, dt * 7);
        else f.o.rotation.z = f.side * (jump.phase !== 'none' || rush > 0.2 || waiting ? Math.sin(time * (rush > 0.2 ? 60 : 22)) * 0.32 : 0.05);
      }
      if (d.look.wear?.trail) this.trails.follow(d.id, d.look.wear.trail, root.position, v.facing, v.speed, v.size, this.perch > 0, heightAt(this.field, root.position.x, root.position.z) + v.lift, dt, time);

      // Teaching aids: the eye cone (crouched) and the calm ring (lying down).
      const isYou = d.id === you;
      v.eye.visible = d.posture === 'crouch' && !d.down && !d.frozen;
      (v.eye.material as THREE.MeshBasicMaterial).opacity = isYou ? 0.16 : 0.07;
      v.calm.visible = d.down && !d.frozen;
      (v.calm.material as THREE.MeshBasicMaterial).opacity = (isYou ? 0.35 : 0.15) * (0.75 + 0.25 * Math.sin(time * 3));

      v.tag.element.classList.toggle('away', !d.connected);
      v.tag.element.classList.toggle('frozen', d.frozen);
      if (d.barks > v.barks) {
        this.ring(root.position.x, root.position.z, SHEEP.barkRadius, '#fff6c8');
        this.onBark(d, root.position);
        v.flap = 0.6;
      }
      v.barks = d.barks;
    }
    for (const id of [...this.dogs.keys()]) if (!seen.has(id)) this.removeDog(id);
  }

  private addDog(d: DogPub, key: string, you: string, versus: boolean): DogView {
    const rig = dogMesh(d.look);
    const tag = label(d.look.name, `name-tag${d.id === you ? ' you' : ''}${versus ? ` team${d.team}` : ''}`);
    // Up out of the way of a hat.
    const hat = d.look.wear?.hat;
    tag.position.y = !hat ? 1.35 : hat === 'wizard' || hat === 'party' ? 2 : 1.75;
    // The name tag wears your collar colour too (versus tags wear the team colour instead).
    if (!versus) tag.element.style.borderColor = d.look.collar;
    rig.root.add(tag);
    const eye = new THREE.Mesh(this.eyeGeo, new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.12, depthWrite: false }));
    // The cone points along the dog's facing (+z in its own space).
    eye.rotation.x = -Math.PI / 2;
    eye.position.y = 0.04;
    rig.root.add(eye);
    const calm = new THREE.Mesh(this.calmGeo, new THREE.MeshBasicMaterial({ color: '#c9f7c1', transparent: true, opacity: 0.3, depthWrite: false }));
    calm.rotation.x = -Math.PI / 2;
    calm.position.y = 0.05;
    rig.root.add(calm);
    this.stage.scene.add(rig.root);
    const poses = posesFor(rig.frame);
    const v: DogView = { jump: 'none', jumpScale: 1, rig, tag, key, facing: d.rot, phase: 0, poses, pose: { ...poses.walk }, lastX: d.x, lastZ: d.z, speed: 0, eye, calm, barks: d.barks, pets: d.pets, idle: newIdle(), size: this.sizeOf(d.look.breed), pitch: this.pitchOf(d.look), chicken: d.look.breed === 'chicken', flap: 0, mud: mudCoat(rig, d.look.breed === 'chicken'), lift: 0, still: 0 };
    this.dogs.set(d.id, v);
    return v;
  }

  private removeDog(id: string): void {
    const v = this.dogs.get(id);
    if (!v) return;
    this.stage.scene.remove(v.rig.root);
    // Its own baked shapes go with it (the shared ones stay).
    v.rig.root.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.userData.own) o.geometry.dispose(); });
    v.tag.element.remove();
    this.dogs.delete(id);
    this.pos.delete(id);
  }

  private syncSheep(pub: PublicView, dt: number, k: number, time: number, predictedAt: { x: number; z: number } | null): void {
    const seen = new Set<string>();
    // Sorting fields: team 1 sheep are black sheep. Ids restart every field, so key by field too.
    const sort = !!fieldById(pub.fieldId).sort;
    for (const s of pub.sheep) {
      const key = `${pub.fieldId}:${pub.fieldIdx}:${s.id}`;
      seen.add(key);
      let v = this.sheep.get(key);
      const fresh = !v;
      if (!v) {
        const cast = this.field.drive ? castRig(s.id) : null;
        const rig = cast?.rig ?? sheepMesh(sort && s.team === 1);
        rig.root.position.set(s.x, 0, s.z);
        this.stage.scene.add(rig.root);
        v = { rig, facing: s.rot, phase: Math.random() * 6, lastX: s.x, lastZ: s.z, speed: 0, penned: s.penned, hop: 0, jitter: Math.random() * 10, cast };
        this.sheep.set(key, v);
      }
      const root = v.rig.root;
      root.visible = !s.lost;
      // Bumped by the van: up, over, down on her bottom, seeing stars, and off home.
      if (s.lost && !v.gone && s.mood === MOOD.bumped && !fresh) v.gone = 0.001;
      if (s.lost && v.gone && v.gone < 2.6) {
        const t = (v.gone += dt) - 0.001;
        root.visible = true;
        const up = Math.min(1, t / 0.9);
        root.position.y = heightAt(this.field, root.position.x, root.position.z) + Math.sin(up * Math.PI) * 2.6;
        root.rotation.set(up < 1 ? -up * Math.PI * 2 : -0.5 - Math.sin(t * 9) * 0.06, v.facing, up < 1 ? 0 : Math.sin(t * 7) * 0.12);
        root.scale.setScalar((v.base ??= root.scale.x) * Math.min(1, (2.6 - t) * 4));
        continue;
      }
      if (s.mood === MOOD.carried) v.facing = s.rot;
      root.position.x += (s.x - root.position.x) * k;
      root.position.z += (s.z - root.position.z) * k;
      root.position.y = heightAt(this.field, root.position.x, root.position.z);
      const moved = Math.hypot(root.position.x - v.lastX, root.position.z - v.lastZ) / Math.max(dt, 1e-3);
      this.sheepPos.set(s.id, root.position);
      if (v.cast) {
        if (castSay(v.cast, s.penned ? 0 : s.mood ?? 0)) this.onSheepSay(s.id, s.mood ?? 0, root.position);
        // The five you set off with are always named; strays only up close, or up to something.
        v.cast.tag.visible = !s.penned && !s.lost && (s.id < STRAY_ID || !!s.mood || (!!predictedAt && Math.hypot(predictedAt.x - s.x, predictedAt.z - s.z) < 7));
      }
      v.speed += (moved - v.speed) * Math.min(1, dt * 8);
      [v.lastX, v.lastZ] = [root.position.x, root.position.z];
      v.facing = lerpAngle(v.facing, s.rot, 1 - Math.exp(-dt * 8));
      root.rotation.y = v.facing;
      // Going down the river, on her back, bobbing.
      const swept = s.mood === MOOD.swept;
      root.rotation.z = swept ? 2.5 + Math.sin(time * 5 + v.jitter) * 0.35 : 0;
      if (swept) root.position.y = 0.3 + Math.sin(time * 4 + v.jitter) * 0.08;
      const running = v.speed > 1.2;
      v.phase += dt * Math.min(v.speed, 6) * 3.2;
      const amp = Math.min(0.6, v.speed * 0.15);
      v.rig.legs.forEach((l, i) => (l.rotation.x = Math.sin(v.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * amp));
      // Fear: a shiver. Penned: a happy hop when they arrive. Calm and slow: head down, grazing.
      if (s.penned && !v.penned) v.hop = 1;
      v.penned = s.penned;
      v.hop = Math.max(0, v.hop - dt * 2.2);
      const shiver = s.fear > 0.5 ? Math.sin(time * 40 + v.jitter) * 0.02 * s.fear : 0;
      v.rig.body.position.y = (v.cast && castOf(s.id)?.habit === 'greedy' ? 0.5 : 0.42) + (running ? Math.abs(Math.sin(v.phase)) * 0.07 : 0) + Math.sin(v.hop * Math.PI) * 0.35;
      v.rig.body.position.x = shiver;
      // Grazing: head down in the grass, nibbling (a little chewing nod), looking up now and then.
      const lookUp = Math.sin(time * 0.31 + v.jitter * 2) > 0.85;
      const graze = v.speed < 0.3 && s.fear < 0.2 && !lookUp ? 0.62 + Math.sin(time * 0.7 + v.jitter) * 0.12 + Math.max(0, Math.sin(time * 6.5 + v.jitter)) * 0.09 : 0;
      v.rig.head.rotation.x += ((running ? -0.25 : graze) - v.rig.head.rotation.x) * Math.min(1, dt * 4);
      v.rig.mark.visible = s.team !== null && pub.mode === 'versus' && !sort;
      if (s.team !== null) v.rig.mark.material = markMat(s.team);
    }
    for (const [id, v] of this.sheep) {
      if (seen.has(id)) continue;
      this.stage.scene.remove(v.rig.root);
      // Hand the shapes back (any still shared are sent to the graphics card again when next drawn).
      v.rig.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      v.cast?.tag.element.remove();
      v.cast?.say.element.remove();
      this.sheep.delete(id);
      this.sheepPos.delete(Number(id.split(':')[2]));
    }
  }

  private syncGoat(pub: PublicView, dt: number, k: number, time: number): void {
    const seen = new Set<string>();
    for (const g of pub.goats) {
      // Goat ids restart every field, so key them by field too.
      const key = `${pub.fieldId}:${pub.fieldIdx}:${g.id}`;
      seen.add(key);
      let v = this.goats.get(key);
      if (!v) this.goats.set(key, (v = new GoatView(this.stage.scene, g)));
      if (v.sync(g, pub, dt, k, time)) {
        this.ring(v.rig.root.position.x, v.rig.root.position.z, GOAT.bleatRadius, '#ffd9a8');
        this.onBleat(v.rig.root.position);
      }
    }
    for (const [key, v] of this.goats) {
      if (seen.has(key)) continue;
      v.dispose(this.stage.scene);
      this.goats.delete(key);
    }
  }
}

const markMats = new Map<number, THREE.MeshStandardMaterial>();
function markMat(team: 0 | 1): THREE.MeshStandardMaterial {
  let m = markMats.get(team);
  if (!m) markMats.set(team, (m = new THREE.MeshStandardMaterial({ color: TEAM_COLORS[team], roughness: 0.9, side: THREE.DoubleSide })));
  return m;
}
