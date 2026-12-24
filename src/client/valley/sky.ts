/**
 * The valley's daylight: late afternoon when you set off, gold by the river, dusk at the green.
 * One number (0 to 1) moves everything together: sky, sun, haze, shadows, and the windows' glow.
 */
import * as THREE from 'three';
import type { Stage } from '../scene';

interface Key { t: number; zenith: string; horizon: string; glow: string; sun: string; sunI: number; sky: string; bounce: string; hemiI: number; elev: number; az: number; near: number; far: number; night: number }
/** az: degrees round from west (0) toward the north (90), which is straight ahead. */
const KEYS: Key[] = [
  { t: 0, zenith: '#4f8fc9', horizon: '#cfe3e6', glow: '#fff3cf', sun: '#fff0cf', sunI: 3.1, sky: '#dcecff', bounce: '#8aa35c', hemiI: 1.75, elev: 42, az: 8, near: 70, far: 330, night: 0 },
  { t: 0.42, zenith: '#5488bd', horizon: '#f3dcae', glow: '#ffe09a', sun: '#ffd894', sunI: 3.3, sky: '#fbecd8', bounce: '#a39f5c', hemiI: 1.9, elev: 27, az: 18, near: 55, far: 290, night: 0.05 },
  { t: 0.72, zenith: '#5a6fa8', horizon: '#ffb676', glow: '#ff9a52', sun: '#ffae62', sunI: 3.4, sky: '#f3cfc4', bounce: '#a08a5c', hemiI: 2.1, elev: 16, az: 28, near: 45, far: 260, night: 0.45 },
  { t: 1, zenith: '#2c3767', horizon: '#c9788a', glow: '#ff7d5c', sun: '#ff8f78', sunI: 2.1, sky: '#a9abe0', bounce: '#6c6680', hemiI: 2.3, elev: 9, az: 38, near: 35, far: 230, night: 1 },
];

const vert = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`;
const frag = /* glsl */ `
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGlow, uSunDir;
uniform float uTime, uNight;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, up), 0.62));
  float s = max(dot(d, uSunDir), 0.0);
  c += uGlow * (0.55 * pow(s, 6.0) * (1.0 - up) + 0.35 * pow(s, 40.0));
  c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.99935, 0.99965, s));
  // Clouds: long soft banks, lit on the sun's side.
  if (d.y > 0.015) {
    vec2 p = d.xz / (d.y + 0.16) * 1.15 + vec2(uTime * 0.006, 0.0);
    float a = n(p * vec2(0.9, 1.9)) * 0.55 + n(p * vec2(2.1, 4.1) + 4.0) * 0.3 + n(p * vec2(5.0, 9.0) + 9.0) * 0.15;
    float m = smoothstep(0.52, 0.72, a) * smoothstep(0.015, 0.12, d.y);
    vec3 lit = mix(mix(uHorizon, vec3(1.0), 0.55), uGlow, 0.45 * pow(s, 2.0));
    c = mix(c, mix(lit, uZenith, 0.35 * smoothstep(0.6, 0.85, a)), m * 0.8);
  }
  // First stars.
  float st = step(0.9975, h(floor(d.xz / (d.y + 0.4) * 130.0)));
  c += st * uNight * uNight * smoothstep(0.25, 0.6, d.y) * 0.8;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

const A = new THREE.Color();
const B = new THREE.Color();

export class Daylight {
  readonly dome: THREE.Mesh;
  readonly sunDir = new THREE.Vector3();
  readonly horizon = new THREE.Color();
  readonly sunColor = new THREE.Color();
  readonly glow = new THREE.Color();
  night = 0;
  /** The land's own air (lands.ts), and how dull the weather is (0 fine to 1 pouring). */
  air = { c: new THREE.Color('#ffffff'), k: 0 };
  gloom = 0;
  /** Mist: 0 clear to 1, when you can't see the next field. */
  mist = 0;
  private u = { uZenith: { value: new THREE.Color() }, uHorizon: { value: this.horizon }, uGlow: { value: this.glow }, uSunDir: { value: this.sunDir }, uTime: { value: 0 }, uNight: { value: 0 } };

  constructor() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: true }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
  }

  /** `t`: how far through the day (0 setting off, 1 dark). */
  apply(stage: Stage, t: number, focus: THREE.Vector3, time: number): void {
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const [a, b] = [KEYS[i], KEYS[i + 1]];
    const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    const mixC = (out: THREE.Color, x: string, y: string) => out.copy(A.set(x)).lerp(B.set(y), k);
    const num = (key: 'sunI' | 'hemiI' | 'elev' | 'az' | 'near' | 'far' | 'night') => a[key] + (b[key] - a[key]) * k;
    mixC(this.u.uZenith.value, a.zenith, b.zenith);
    mixC(this.horizon, a.horizon, b.horizon);
    mixC(this.glow, a.glow, b.glow);
    mixC(this.sunColor, a.sun, b.sun);
    const lit = 1 - 0.55 * num('night');
    for (const [c, k2] of [[this.u.uZenith.value, 0.6], [this.horizon, 1], [this.glow, 0.5]] as const) {
      c.lerp(A.copy(this.air.c).multiplyScalar(lit), this.air.k * k2);
      c.lerp(A.set('#74818e').multiplyScalar(lit), this.gloom * 0.85);
      c.lerp(A.set('#cdd6d8').multiplyScalar(1 - 0.4 * num('night')), this.mist * 0.94);
    }
    this.night = num('night');
    this.u.uNight.value = this.night;
    this.u.uTime.value = time;
    const [el, az] = [(num('elev') * Math.PI) / 180, (num('az') * Math.PI) / 180];
    this.sunDir.set(-Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el));
    stage.sun.color.copy(this.sunColor);
    stage.sun.intensity = num('sunI') * (1 - 0.68 * this.gloom) * (1 - 0.62 * this.mist);
    // Snap the light to whole steps so shadow edges don't crawl as you run.
    const sx = Math.round(focus.x / 0.5) * 0.5;
    const sz = Math.round(focus.z / 0.5) * 0.5;
    stage.sun.target.position.set(sx, focus.y, sz);
    stage.sun.position.copy(stage.sun.target.position).addScaledVector(this.sunDir, 60);
    mixC(stage.hemi.color, a.sky, b.sky);
    mixC(stage.hemi.groundColor, a.bounce, b.bounce);
    stage.hemi.intensity = num('hemiI') * (1 - 0.18 * this.gloom);
    (stage.scene.background as THREE.Color).copy(this.horizon);
    const fog = stage.scene.fog as THREE.Fog;
    fog.color.copy(this.horizon);
    fog.near = num('near');
    // Rain shuts the valley in; mist does it properly.
    fog.far = num('far') * (1 - 0.76 * this.gloom);
    fog.near *= 1 - 0.75 * this.gloom;
    fog.far += (40 - fog.far) * this.mist;
    fog.near += (7 - fog.near) * this.mist;
  }
}

/** Three lines of far fells, each paler than the last. */
export function farHills(tone = '#5c7a63'): { group: THREE.Group; tint: (d: Daylight) => void } {
  const group = new THREE.Group();
  const rows: { m: THREE.MeshBasicMaterial; k: number }[] = [];
  [[300, 34, 0.42, 3], [380, 62, 0.62, 11], [470, 96, 0.8, 23]].forEach(([r, h, k, seed], row) => {
    const pos: number[] = [];
    const idx: number[] = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI * 1.08 + (i / N) * Math.PI * 1.16;
      const w = Math.sin(a * 5.3 + seed) * 0.3 + Math.sin(a * 11.7 + seed * 2) * 0.22 + Math.sin(a * 23 + seed * 5) * 0.1 + Math.sin(a * 2.1 + seed) * 0.28;
      const y = h * (0.62 + 0.55 * w);
      pos.push(Math.cos(a) * r, -30, Math.sin(a) * r, Math.cos(a) * r, y, Math.sin(a) * r);
      if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = -9 + (2 - row);
    mesh.frustumCulled = false;
    group.add(mesh);
    rows.push({ m, k });
  });
  const base = new THREE.Color(tone);
  const dusk = new THREE.Color('#3b3d63');
  return { group, tint: (d) => rows.forEach(({ m, k }) => m.color.copy(base).lerp(dusk, d.night).lerp(d.horizon, Math.max(k, d.mist, d.gloom * 0.85))) };
}
