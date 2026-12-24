/**
 * The Long Drive on screen. Built once from the same FieldDef the rules use, then kept: land, sky,
 * grass that travels with you, trees, walls, the river, the farm and the village, and the traffic.
 * The generated roads (shared/route.ts) go through the same code, with their own land and houses.
 */
import * as THREE from 'three';
import type { FieldDef } from '../../shared/field';
import type { PublicView } from '../../shared/protocol';
import { Rng } from '../../shared/rng';
import { edgeSegs, inside, trackAt } from '../../shared/valley';
import { flatten, mat, rockMesh, hayMesh } from '../models';
import { lowFences } from '../lowfence';
import { WaterFx, streamWaterMaterial } from '../water';
import { Wildlife } from '../wildlife';
import { animateProps, windmillMesh } from '../props';
import { AIR_GLSL, advanceAir, windUniforms } from '../windshader';
import type { Stage } from '../scene';
import { FEET, MAP, flowers, grass, grassUniforms, groundMaps, type GroundMaps } from './grass';
import { bramble } from '../hazardsview';
import { WATER_Y, groundAt, groundLook, noise, riverDist, roadDist, walkAt } from './ground';
import { Gateway, fordMarks } from './gateway';
import { LANDS, type LandLook } from './lands';
import { hedgerows } from './hedges';
import { dryStone, plant, seeThrough, type TreeKind, type TreeSpot } from './kit';
import { buildPlaces, tractorRig, turnips, vanRig, type Places, type TractorRig } from './places';
import { Daylight, farHills } from './sky';

/** Puffs of smoke per chimney. */
const PUFFS = 11;

export type Quality = 'high' | 'phone' | 'low';

export class ValleyView {
  readonly group = new THREE.Group();
  readonly day = new Daylight();
  private land_: LandLook;
  private hills: ReturnType<typeof farHills>;
  private water: WaterFx;
  private wildlife: Wildlife;
  private maps: GroundMaps;
  private places: Places;
  private traffic: { rig: TractorRig; x: number | null }[] = [];
  private smoke: { m: THREE.InstancedMesh; from: THREE.Vector3[] };
  private exhaust: THREE.InstancedMesh;
  private flies: THREE.Points;
  private gate: Gateway | null;
  private flags: THREE.InstancedMesh;
  private flagAt: { p: THREE.Vector3; turn: number; ph: number }[] = [];
  private blades: THREE.Mesh;
  /** How far through the day it is on screen (eased, so a jump in the clock never shows). */
  private dayT = 0;

  constructor(readonly f: FieldDef, private q: Quality) {
    const g = this.group;
    const L = (this.land_ = LANDS[f.drive!.land]);
    this.hills = farHills(L.hills);
    this.day.air = { c: L.air.c, k: L.air.k };
    this.maps = groundMaps(f, q === 'high');
    g.add(this.day.dome, this.hills.group, this.land());
    this.blades = grass(q === 'high' ? 52000 : q === 'phone' ? 17000 : 7000, q === 'high' ? 5 : q === 'phone' ? 4 : 3, q === 'high' ? 0.036 : 0.055);
    g.add(this.blades);
    if (L.flowers) g.add(flowers(Math.round((q === 'high' ? 5200 : 2000) * L.flowers)));
    if (f.streams?.length) g.add(this.stream());
    g.add(this.walls(), turnips(f));
    const spots = this.trees();
    const rng = new Rng(31);
    g.add(hedgerows(f, q === 'high' ? 2.4 : 3.4, (x, z) => spots.push({ x: x + rng.range(-0.3, 0.3), z: z + rng.range(-0.3, 0.3), y: groundAt(f, x, z) - 0.15, s: rng.range(1.25, 1.95), turn: rng.range(0, 6.28), kind: 'bush', tint: new THREE.Color(rng.pick(L.greens)).multiplyScalar(rng.range(0.85, 1.05)), near: false })));
    g.add(plant(spots));
    this.places = buildPlaces(f);
    g.add(this.places.solid, this.places.glass, this.places.signs);
    const bits = lowFences(f, (x, z) => groundAt(f, x, z));
    g.add(fordMarks(f));
    this.gate = f.drive!.gate ? new Gateway(f) : null;
    if (this.gate) g.add(this.gate.group);
    for (const o of f.obstacles) {
      if (o.kind !== 'rock' && o.kind !== 'hay' && o.kind !== 'bramble') continue;
      const m = o.kind === 'rock' ? rockMesh(o.r) : o.kind === 'hay' ? hayMesh(o.r) : bramble(0, 0, o.r, rng);
      m.position.x += o.x;
      m.position.z += o.z;
      m.position.y += groundAt(f, o.x, o.z) - 0.03;
      bits.add(m);
    }
    g.add(flatten(bits));
    // The mill on the hill, sails turning.
    const own = f.drive!.look;
    const [mx, mz] = own ? [own % 2 ? 52 : -52, -40 + (own % 67)] : [52, -28];
    const mill = windmillMesh(1.7);
    mill.position.set(mx, groundAt(f, mx, mz) - 0.2, mz);
    mill.rotation.y = mx > 0 ? -0.7 : 0.7;
    g.add(mill);
    for (const road of f.drive!.roads) {
      const rig = road.kind === 'van' ? vanRig() : tractorRig();
      this.traffic.push({ rig, x: null });
      g.add(rig.root);
    }
    const puff = new THREE.MeshStandardMaterial({ color: '#f3ede2', transparent: true, opacity: 0.42, roughness: 1, depthWrite: false });
    this.smoke = { m: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.4, 1), puff, this.places.smoke.length * PUFFS), from: this.places.smoke };
    this.exhaust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), puff, 6 * Math.max(1, this.traffic.length));
    this.smoke.m.frustumCulled = this.exhaust.frustumCulled = false;
    g.add(this.smoke.m, this.exhaust);
    this.flags = this.bunting();
    g.add(this.flags);
    this.flies = this.fireflies();
    g.add(this.flies);
    this.water = new WaterFx(f, q !== 'high');
    this.wildlife = new Wildlife(f, q !== 'high');
    g.add(this.wildlife.group);
    if (q === 'low') g.traverse((o) => (o.castShadow = o.receiveShadow = false));
  }

  /** On show: the grass reads this valley's maps, not another's. */
  wake(): void {
    this.group.visible = true;
    grassUniforms.uLook.value = this.maps.look;
    grassUniforms.uHeight.value = this.maps.height;
    grassUniforms.uSpan.value.set(this.q === 'high' ? 50 : 32, this.q === 'high' ? 66 : 58);
  }

  /** Done with: hand back everything it holds. */
  dispose(): void {
    this.gate?.dispose();
    this.maps.look.dispose();
    this.maps.height.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      const m = (o as THREE.Mesh).material;
      if (m instanceof THREE.MeshLambertMaterial && m.map) (m.map.dispose(), m.dispose());
    });
    this.group.removeFromParent();
  }

  /** The land: fine where you walk, coarser up the hillsides. */
  private land(): THREE.Mesh {
    const f = this.f;
    const fine = this.q === 'high' ? 0.8 : 1.15;
    const axis = (stops: [number, number][]) => {
      // [up to, step]: steps grow as you go out.
      const out: number[] = [stops[0][0]];
      for (let i = 1; i < stops.length; i++) while (out[out.length - 1] < stops[i][0] - 1e-6) out.push(Math.min(stops[i][0], out[out.length - 1] + stops[i][1]));
      return out;
    };
    const xs = axis([[-230, 0], [-130, 10], [-70, 3.4], [-32, 1.6], [32, fine], [70, 1.6], [130, 3.4], [230, 10]]);
    const zs = axis([[-290, 0], [-190, 8], [-128, 3], [118, fine], [150, 3], [190, 8]]);
    const [W, H] = [xs.length, zs.length];
    const pos = new Float32Array(W * H * 3);
    const col = new Float32Array(W * H * 3);
    const c = new THREE.Color();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const o = (j * W + i) * 3;
      pos.set([xs[i], groundAt(f, xs[i], zs[j]), zs[j]], o);
      groundLook(f, xs[i], zs[j], c);
      col.set([c.r, c.g, c.b], o);
    }
    const idx: number[] = [];
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = j * W + i;
      idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, windUniforms, { uLook: grassUniforms.uLook, uMap: grassUniforms.uMap });
      sh.vertexShader = 'varying vec2 vXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz;');
      sh.fragmentShader = `varying vec2 vXZ; uniform sampler2D uLook; uniform vec4 uMap;\n${AIR_GLSL}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // Where you walk, the finer painted map (the same one the grass reads).
        vec2 uv = (vXZ - uMap.xy) / uMap.zw;
        vec2 e = min(uv, 1.0 - uv);
        vec4 look = texture2D(uLook, uv);
        diffuseColor.rgb = mix(diffuseColor.rgb, look.rgb * look.rgb, smoothstep(0.0, 0.05, min(e.x, e.y)));
        diffuseColor.rgb *= 0.93 + 0.14 * cbNoise(vXZ * 5.0);
        diffuseColor.rgb *= 1.0 - 0.2 * cbCloud(vXZ);
        diffuseColor.rgb += vec3(0.05, 0.05, 0.02) * cbGust(vXZ) * look.a;`);
    };
    const land = new THREE.Mesh(geo, m);
    land.receiveShadow = true;
    return land;
  }

  private stream(): THREE.Mesh {
    const s = this.f.streams![0];
    const pos: number[] = [];
    const idx: number[] = [];
    const pts: [number, number][] = [];
    for (let i = 0; i < s.pts.length - 1; i++) {
      const [a, b] = [s.pts[i], s.pts[i + 1]];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
      for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    pts.push(s.pts[s.pts.length - 1]);
    // Wider than the rules' water: the banks hide the spare.
    pts.forEach(([x, z], i) => {
      pos.push(x, WATER_Y, z - s.w * 0.78, x, WATER_Y, z + s.w * 0.78);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = streamWaterMaterial();
    m.color.set('#2f86b8');
    m.opacity = 0.88;
    // Light on the water: streaks sliding downstream, and foam round the bridge's feet.
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      base.call(m, sh, r);
      sh.uniforms.uTime = windUniforms.uTime;
      sh.uniforms.uSky = this.skyTint;
      sh.uniforms.uFlow = { value: s.current ? s.current * 1.5 : 0.55 };
      const ford = s.bridges.find((q) => q.ford);
      sh.uniforms.uFord = { value: new THREE.Vector2(ford?.x ?? 0, ford ? ford.w / 2 : -9) };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uTime, uFlow; uniform vec2 uFord; uniform vec3 uSky;
          float wH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float wN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wH(i), wH(i + vec2(1, 0)), f.x), mix(wH(i + vec2(0, 1)), wH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 fl = vCbWorld.xz * vec2(0.55, 2.6) - vec2(uTime * uFlow, 0.0);
          float st = smoothstep(0.64, 0.86, wN(fl) * 0.65 + wN(fl * 2.3 + 7.0) * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, uSky, 0.12) + (uSky * 0.4 + 0.1) * st;
          // The ford: pale, thin water over shingle, broken up into riffles.
          float fk = 1.0 - smoothstep(uFord.y - 0.9, uFord.y + 0.5, abs(vCbWorld.x - uFord.x));
          float rf = smoothstep(0.52, 0.7, wN(vCbWorld.xz * vec2(1.6, 4.2) - vec2(uTime * uFlow * 2.2, 0.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.76, 0.74) + rf * 0.35, fk * 0.7);
          diffuseColor.a *= 1.0 - 0.38 * fk * (1.0 - rf);`);
    };
    m.customProgramCacheKey = () => 'cb-valley-water';
    const w = new THREE.Mesh(g, m);
    w.receiveShadow = true;
    return w;
  }
  private skyTint = { value: new THREE.Color() };

  /** Dry-stone along the lanes and the yard; the meadow is hedged (see trees()). */
  private walls(): THREE.Object3D {
    const f = this.f;
    const d = f.drive!;
    const lines: { ax: number; az: number; bx: number; bz: number }[] = [];
    const inner = d.walls ?? [];
    for (const s of [...edgeSegs(d), ...inner]) {
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      const n = Math.max(1, Math.round(len / 1.6));
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [i / n, (i + 1) / n];
        const q = { ax: s.ax + (s.bx - s.ax) * t0, az: s.az + (s.bz - s.az) * t0, bx: s.ax + (s.bx - s.ax) * t1, bz: s.az + (s.bz - s.az) * t1 };
        const [mx, mz] = [(q.ax + q.bx) / 2, (q.az + q.bz) / 2];
        if (riverDist(f, mx, mz) < 1.4 || roadDist(d, mz) < 2.5 || (this.hedged(mz) && !inner.includes(s))) continue;
        lines.push(q);
      }
    }
    return dryStone(lines, (x, z) => groundAt(f, x, z), this.q === 'high' ? 0.5 : 0.72, this.land_.cope);
  }
  private hedged = (z: number) => this.f.drive!.hedged.some(([hi, lo]) => z < hi && z > lo);

  private trees(): TreeSpot[] {
    const f = this.f;
    const d = f.drive!;
    const rng = new Rng(2024);
    const out: TreeSpot[] = [];
    const { greens: GREENS, gold: GOLD, firs: FIR, turned } = this.land_;
    const put = (x: number, z: number, kind: TreeKind, s: number, near: boolean) => {
      const pal = kind === 'pine' ? FIR : kind === 'bush' ? GREENS : rng.next() < turned ? GOLD : GREENS;
      out.push({ x, z, y: groundAt(f, x, z) - 0.08, s, turn: rng.range(0, 6.28), kind, tint: new THREE.Color(rng.pick(pal)).multiplyScalar(rng.range(0.92, 1.12)), near });
    };
    // Trees the rules know about.
    for (const o of f.obstacles) if (o.kind === 'tree') put(o.x, o.z, 'oak', o.r > 1.2 ? 1.5 : 0.95, true);
    // Hedges round River Meadow.
    for (const s of edgeSegs(d)) {
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      for (let t = 0.3; t < len; t += 0.8) {
        const [x, z] = [s.ax + ((s.bx - s.ax) * t) / len, s.az + ((s.bz - s.az) * t) / len];
        if (this.hedged(z) && riverDist(f, x, z) > 1.6) put(x + rng.range(-0.15, 0.15), z, 'bush', rng.range(0.95, 1.3), true);
      }
    }
    const clear = (x: number, z: number, r: number) => riverDist(f, x, z) > 2.5 + r && roadDist(d, z) > 3 + r
      && !(z > 80 && z < 112 && Math.abs(x) < 32) && !(z < -66 && z > -132 && Math.abs(x) < 34);
    // The woods: thick either side of the lane, pines and birches with a few oaks.
    for (const [hi, lo] of d.woods) for (let i = 0; i < ((this.q === 'high' ? 210 : 130) * (hi - lo)) / 46; i++) {
      const z = rng.range(lo - 1, hi - 1);
      const side = rng.next() < 0.5 ? -1 : 1;
      const x = d.look ? trackAt(d, z) + side * rng.range(3, 40) : side < 0 ? rng.range(-40, 0) : rng.range(4, 44);
      const o = -inside(d, x, z);
      if (o < 1.9 || !clear(x, z, 0.5) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 1.9)) continue;
      const r = rng.next();
      put(x, z, r < 0.5 ? 'pine' : r < 0.78 ? 'birch' : 'oak', rng.range(0.95, 1.5), o < 14);
    }
    // Along the lane and round the farm: the odd oak and birch.
    for (let i = 0; i < 90; i++) {
      const [x, z] = [rng.range(-44, 44), rng.range(d.look ? -60 : -20, 112)];
      const o = -inside(d, x, z);
      // Never between the camera and you: only well outside the walls.
      if (o < 3 || !clear(x, z, 1) || out.some((t) => t.kind !== 'bush' && Math.hypot(t.x - x, t.z - z) < 6)) continue;
      put(x, z, rng.next() < 0.6 ? 'oak' : rng.next() < 0.6 ? 'birch' : 'bush', rng.range(0.9, 1.5), o < 16);
    }
    // Copses and hedgerow trees up the hillsides and beyond the village.
    for (let i = 0; i < (this.q === 'high' ? 420 : 240); i++) {
      const a = rng.next() < 0.5 ? -1 : 1;
      const x = a * rng.range(38, 165);
      const z = rng.range(-230, 100);
      if (!clear(x, z, 1) || noise(x * 0.045 + 7, z * 0.045) < 0.52) continue;
      put(x, z, rng.next() < 0.5 ? 'oak' : 'pine', rng.range(1.2, 2.2), false);
    }
    for (let i = 0; i < 90; i++) put(rng.range(-60, 60), rng.range(-185, -134), rng.next() < 0.5 ? 'pine' : 'oak', rng.range(1.2, 2), false);
    return out;
  }

  private bunting(): THREE.InstancedMesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const cols = ['#d8453a', '#f0c33c', '#3f86c4', '#f4eee0', '#4c9a5c'].map((c) => new THREE.Color(c));
    for (const [a, b] of this.places.bunting) {
      const n = Math.round(a.distanceTo(b) / 0.52);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const p = a.clone().lerp(b, t);
        p.y -= Math.sin(t * Math.PI) * a.distanceTo(b) * 0.09;
        this.flagAt.push({ p, turn: -Math.atan2(b.z - a.z, b.x - a.x), ph: i * 0.8 + a.x });
      }
    }
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), this.flagAt.length);
    this.flagAt.forEach((_, i) => m.setColorAt(i, cols[i % cols.length]));
    m.frustumCulled = false;
    return m;
  }

  /** Fireflies that come out at dusk, round Owl Wood and the green. */
  private fireflies(): THREE.Points {
    const n = 220;
    const rng = new Rng(5);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const z = rng.range(-104, -14);
      const x = trackAt(this.f.drive!, z) + rng.range(-20, 20);
      pos.set([x, groundAt(this.f, x, z) + rng.range(0.4, 2.4), z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: windUniforms.uTime, uOn: { value: 0 }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime, uOn, uPx; varying float vA;
        void main() { vec3 p = position; float s = p.x * 3.1 + p.z * 1.7;
          p += vec3(sin(uTime * 0.6 + s), sin(uTime * 0.9 + s * 2.0) * 0.4, cos(uTime * 0.5 + s * 1.3)) * 0.8;
          vA = uOn * pow(0.5 + 0.5 * sin(uTime * 1.8 + s * 5.0), 3.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPx * 110.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.86, 0.4, 1.0) * vA * smoothstep(0.5, 0.0, d) * 1.5; }`,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  private m = new THREE.Matrix4();
  private qn = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();

  /**
   * `day`: how far through the clock (0..1). `look`: where the camera is looking on the ground.
   * `feet`: every dog and sheep on screen, for the grass to part round.
   */
  update(stage: Stage, pub: PublicView, you: { x: number; z: number } | null, look: { x: number; z: number }, day: number, time: number, dt: number, feet: { x: number; z: number; r: number }[]): void {
    this.day.mist += (Number(pub.weather.kind === 'mist') - this.day.mist) * Math.min(1, dt * 0.55);
    this.gate?.update(!!pub.shut, time, dt, you);
    this.day.gloom += ((pub.weather.kind === 'storm' ? 1 : pub.weather.kind === 'rain' ? 0.7 : 0) - this.day.gloom) * Math.min(1, dt * 0.8);
    advanceAir(dt, pub.wind);
    windUniforms.uTime.value = time;
    this.dayT += (day - this.dayT) * (Math.abs(day - this.dayT) > 0.2 ? 1 : 1 - Math.exp(-dt * 1.2));
    const y = groundAt(this.f, look.x, look.z);
    this.day.apply(stage, this.dayT, this.v.set(look.x, y, look.z), time);
    this.hills.tint(this.day);
    if (you) seeThrough.uDog.value.set(you.x, groundAt(this.f, you.x, you.z) + 0.6, you.z);
    else seeThrough.uDog.value.set(0, -999, 0);
    this.skyTint.value.copy(this.day.horizon);
    this.hills.group.position.set(stage.camera.position.x * 0.9, 0, stage.camera.position.z * 0.85);
    // The grass patch reaches further ahead than behind.
    const span = grassUniforms.uSpan.value;
    grassUniforms.uCentre.value.set(look.x, look.z - span.y * 0.3);
    grassUniforms.uBack.value.copy(this.day.sunColor).multiplyScalar(0.28 + 0.4 * (1 - Math.abs(this.dayT - 0.6)));
    const near = feet.map((p) => ({ p, d: Math.hypot(p.x - look.x, p.z - look.z) })).sort((a, b) => a.d - b.d).slice(0, FEET);
    grassUniforms.uFeet.value.forEach((v, i) => (near[i] ? v.set(near[i].p.x, near[i].p.z, near[i].p.r) : v.set(9999, 9999, 0)));

    // Windows light up as it gets dark (not all at once).
    (this.places.glass.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.max(0, this.day.night - 0.12) * 2.2;
    animateProps(this.group, time, dt, 0.35 + pub.wind.s);
    this.wildlife.update(pub, you, time, dt);

    // Chimney smoke: puffs that rise, drift and spread.
    const { m: sm, from } = this.smoke;
    from.forEach((p, c) => {
      for (let i = 0; i < PUFFS; i++) {
        const t = (time * 0.11 + i / PUFFS + c * 0.13) % 1;
        this.v.set(p.x + t * t * 3 * (pub.wind.x + 0.4) + Math.sin(time + i * 2 + c) * 0.2 * t, p.y + t * 3.6, p.z + t * t * 2 * pub.wind.z);
        const s = (0.35 + t * 1.25) * Math.sin(Math.min(1, t * 6) * 1.57) * (1 - t ** 3);
        sm.setMatrixAt(c * PUFFS + i, this.m.compose(this.v, this.qn.identity(), this.s.setScalar(s)));
      }
    });
    sm.instanceMatrix.needsUpdate = true;

    this.flagAt.forEach((q, i) => {
      this.qn.setFromEuler(this.e.set(Math.sin(time * 3.2 + q.ph) * (0.25 + pub.wind.s * 0.7), q.turn, 0, 'YXZ'));
      this.flags.setMatrixAt(i, this.m.compose(q.p, this.qn, this.s.setScalar(1)));
    });
    this.flags.instanceMatrix.needsUpdate = true;

    const fm = this.flies.material as THREE.ShaderMaterial;
    fm.uniforms.uOn.value = Math.max(0, this.day.night - 0.25) * 1.3;
    fm.uniforms.uPx.value = stage.renderer.getPixelRatio();
    this.flies.visible = fm.uniforms.uOn.value > 0;

    this.drive(pub, time, dt);
  }

  /** The tractors and vans, where the room says they are. */
  private drive(pub: PublicView, time: number, dt: number): void {
    let puff = 0;
    this.traffic.forEach((v, n) => {
      const t = pub.traffic?.[n];
      const { root: r, wheels, lamps } = v.rig;
      r.visible = !!t;
      if (!t) return void (v.x = null);
      if (v.x === null || Math.abs(v.x - t.x) > 12) v.x = t.x;
      const before = v.x;
      v.x += (t.x - v.x) * (1 - Math.exp(-dt * (t.kind === 'van' ? 16 : 10)));
      const x = v.x;
      const y = (k: number) => groundAt(this.f, k, t.z);
      const tilt = Math.atan2(y(x + 1.2) - y(x - 0.8), 2);
      r.position.set(x, y(x) + (t.stopped ? 0.012 : 0.03) * Math.sin(time * 34), t.z);
      r.rotation.set(0, t.dir > 0 ? 0 : Math.PI, tilt * t.dir);
      for (const w of wheels) w.rotation.z -= Math.abs(x - before) / w.position.y;
      lamps.emissiveIntensity = (t.kind === 'van' ? 0.9 : 0.2) + this.day.night * 3;
      r.updateMatrixWorld();
      const stack = this.v.copy(v.rig.stack).applyMatrix4(r.matrixWorld).clone();
      for (let i = 0; i < 6; i++) {
        const k = (time * 1.1 + i / 6) % 1;
        this.exhaust.setMatrixAt(puff++, this.m.compose(this.v.set(stack.x - t.dir * k * 0.9, stack.y + k * (t.kind === 'van' ? 0.5 : 1.3), stack.z), this.qn.identity(), this.s.setScalar((0.35 + k * 1.3) * (1 - k * k))));
      }
    });
    this.exhaust.count = puff;
    this.exhaust.visible = puff > 0;
    this.exhaust.instanceMatrix.needsUpdate = true;
  }

  private slow = 0;
  /** Once a second: if this device can't keep up, thin the grass (evenly), then draw at fewer pixels. */
  ease(fps: number, stage: Stage): void {
    this.slow = fps > 0 && fps < 38 ? this.slow + 1 : 0;
    if (this.slow < 3) return;
    this.slow = 0;
    const geo = this.blades.geometry as THREE.InstancedBufferGeometry;
    if (geo.instanceCount > 6000) geo.instanceCount = Math.floor(geo.instanceCount * 0.6);
    else if (stage.renderer.getPixelRatio() > 1) stage.renderer.setPixelRatio(Math.max(1, stage.renderer.getPixelRatio() - 0.25));
  }

  ripples(dt: number, dogs: Iterable<[string, { x: number; z: number }]>, focus: { x: number; z: number }): void {
    this.water.update(dt, dogs, 0, focus);
  }
}

export { walkAt, MAP, mat };
