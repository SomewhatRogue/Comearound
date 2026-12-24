/**
 * Thick grass everywhere you look, at a fixed cost: one patch of tufts that travels with the
 * camera, wrapping round as you run (a tuft that falls off the back comes in at the front). Each
 * tuft reads the land's height, colour and how much grass grows there from two small textures, so
 * it sits on the ground and melts into it. Gusts roll through it, and it parts round your feet.
 */
import * as THREE from 'three';
import type { FieldDef } from '../../shared/field';
import { AIR_GLSL, windUniforms } from '../windshader';
import { groundAt, groundLook } from './ground';

/** The area the textures cover. */
export const MAP = { x0: -44, z0: -116, w: 88, d: 232 };
export const FEET = 20;

export interface GroundMaps { look: THREE.DataTexture; height: THREE.DataTexture }

export function groundMaps(f: FieldDef, fine: boolean): GroundMaps {
  const [W, H] = fine ? [288, 760] : [208, 548];
  const look = new Uint8Array(W * H * 4);
  const c = new THREE.Color();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const g = groundLook(f, MAP.x0 + ((i + 0.5) / W) * MAP.w, MAP.z0 + ((j + 0.5) / H) * MAP.d, c);
    const o = (j * W + i) * 4;
    // Stored gamma-ish (square root), so the darks keep their steps.
    look[o] = Math.sqrt(Math.min(1, c.r)) * 255;
    look[o + 1] = Math.sqrt(Math.min(1, c.g)) * 255;
    look[o + 2] = Math.sqrt(Math.min(1, c.b)) * 255;
    look[o + 3] = g * 255;
  }
  const [w, h] = [130, 340];
  const hs = new Uint16Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) hs[j * w + i] = THREE.DataUtils.toHalfFloat(groundAt(f, MAP.x0 + ((i + 0.5) / w) * MAP.w, MAP.z0 + ((j + 0.5) / h) * MAP.d));
  const lt = new THREE.DataTexture(look, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  const ht = new THREE.DataTexture(hs, w, h, THREE.RedFormat, THREE.HalfFloatType);
  for (const t of [lt, ht]) {
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
  }
  return { look: lt, height: ht };
}

/** What the grass and flowers read each frame. */
export const grassUniforms = {
  uCentre: { value: new THREE.Vector2() },
  uSpan: { value: new THREE.Vector2(44, 60) },
  uLook: { value: null as THREE.Texture | null },
  uHeight: { value: null as THREE.Texture | null },
  uMap: { value: new THREE.Vector4(MAP.x0, MAP.z0, MAP.w, MAP.d) },
  uFeet: { value: Array.from({ length: FEET }, () => new THREE.Vector3(9999, 9999, 0)) },
  uBack: { value: new THREE.Color() },
  /** Kept clear for a close-up (x, z, radius): no flowers, short grass. */
  uClear: { value: new THREE.Vector3(0, 0, 0) },
};

const HEAD = /* glsl */ `
uniform vec2 uCentre; uniform vec2 uSpan; uniform sampler2D uLook; uniform sampler2D uHeight; uniform vec4 uMap;
uniform vec3 uFeet[${FEET}]; uniform vec3 uClear;
attribute vec4 aSeed;
varying vec3 vCol; varying float vTip; varying float vLight;
${AIR_GLSL}`;

const PLACE = /* glsl */ `
  // Where this tuft stands: its cell in the patch, wrapped round the camera.
  vec2 lo = uCentre - uSpan * 0.5;
  vec2 xz = lo + mod(aSeed.xy * uSpan - lo, uSpan);
  vec2 uv = (xz - uMap.xy) / uMap.zw;
  vec4 look = texture2D(uLook, uv);
  vec3 ground = look.rgb * look.rgb;
  float y = texture2D(uHeight, uv).r;
  // Sinks away toward the edge of the patch, and off the edge of the map.
  vec2 e = abs(xz - uCentre) / (uSpan * 0.5);
  float edge = (1.0 - smoothstep(0.78, 1.0, e.x)) * (1.0 - smoothstep(0.8, 1.0, e.y));
  edge *= step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
`;

function wrapped(geo: THREE.BufferGeometry, count: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geo.index;
  for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
  const seed = new Float32Array(count * 4);
  // A jittered grid (even cover, no rows), shuffled so any first part of it is even too.
  let s = 77;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = Math.ceil(Math.sqrt(count));
  const cells = Array.from({ length: n * n }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  for (let i = 0; i < count; i++) seed.set([((cells[i] % n) + rnd()) / n, (Math.floor(cells[i] / n) + rnd()) / n, rnd(), rnd()], i * 4);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = count;
  return g;
}

/** A tuft: a few curved blades leaning out from the middle. */
function tuftGeo(blades: number, w: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + i * 0.7;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const lean = 0.22 + (i % 3) * 0.13;
    const tall = 1 - (i % 2) * 0.22;
    const base = 0.09;
    // Root left, root right, tip.
    for (const [across, up, out] of [[-w, 0, base], [w, 0, base], [0, tall, base + lean]]) {
      pos.push(c * out - s * across, up, s * out + c * across);
      nor.push(c * 0.35, 1, s * 0.35);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function material(place: string, colour: string): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, windUniforms, grassUniforms);
    sh.vertexShader = HEAD + sh.vertexShader.replace('#include <begin_vertex>', `${PLACE}\n${place}`);
    sh.fragmentShader = `varying vec3 vCol; varying float vTip; varying float vLight; uniform vec3 uBack;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', colour)
      // Every blade is lit as if it faced the sky: no dark backs.
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => place.length + ':' + colour.length;
  return m;
}

export function grass(count: number, blades: number, wide: number): THREE.Mesh {
  const m = material(/* glsl */ `
    float a = aSeed.z * 6.283;
    float len = look.a * edge * (0.2 + 0.27 * aSeed.w) * (length(xz - uClear.xy) < uClear.z ? 0.6 : 1.0);
    // Thin out where little grows, rather than shrinking it all to stubble.
    len *= step(aSeed.z * 0.55, look.a + 0.05);
    vec3 transformed = vec3(position.x * cos(a) - position.z * sin(a), position.y, position.x * sin(a) + position.z * cos(a));
    vTip = position.y;
    float far = clamp(length(xz - uCentre) / 26.0, 0.0, 1.0);
    transformed.xz *= (0.75 + 0.6 * aSeed.w + far * 0.5) * step(0.02, len);
    transformed.y *= len;
    float gust = cbGust(xz);
    float sway = sin(uTime * 1.5 + xz.x * 0.4 + xz.y * 0.3) * 0.06 + sin(uTime * 4.0 + xz.x * 2.0) * 0.02;
    vec2 bend = uWindDir * (uWind * 0.22 + sway + gust * 0.5);
    for (int i = 0; i < ${FEET}; i++) {
      vec2 d = xz - uFeet[i].xy;
      float r = uFeet[i].z;
      float q = max(0.0, 1.0 - length(d) / max(r, 0.01));
      bend += normalize(d + 0.001) * q * 1.1;
      transformed.y *= 1.0 - 0.6 * q;
    }
    transformed.xz += bend * position.y * (0.35 + len);
    transformed.y -= dot(bend, bend) * position.y * len * 0.5;
    transformed += vec3(xz.x, y - 0.02, xz.y);
    vCol = ground;
    vLight = gust * position.y;
    vCol *= 1.0 - 0.2 * cbCloud(xz);
    vCol *= 0.9 + 0.2 * aSeed.z;`, /* glsl */ `
    // Roots melt into the ground; tips are lighter and yellower, more so with the sun behind them.
    vec3 tip = vCol * vec3(1.42, 1.4, 1.05) + vec3(0.03, 0.035, 0.0);
    diffuseColor.rgb = mix(vCol * 0.86, tip, vTip) + vec3(0.09, 0.09, 0.05) * vLight + uBack * vCol * vTip * vTip;`);
  const mesh = new THREE.Mesh(wrapped(tuftGeo(blades, wide), count), m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** Wildflowers: drifts of them, in the longer grass. */
export function flowers(count: number): THREE.Mesh {
  // Six petals round a heart, slightly cupped.
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < 6; i++) {
    const [a, b] = [(i / 6) * Math.PI * 2, ((i + 0.85) / 6) * Math.PI * 2];
    pos.push(0, 1, 0, Math.cos(b) * 0.1, 1.06, Math.sin(b) * 0.1, Math.cos(a) * 0.1, 1.06, Math.sin(a) * 0.1);
  }
  // A stem.
  pos.push(-0.012, 0, 0, 0.012, 0, 0, 0, 1, 0);
  for (let i = 0; i < pos.length / 3; i++) nor.push(0, 1, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = material(/* glsl */ `
    float drift = cbNoise(xz * 0.16 + 3.0);
    float on = step(0.56, drift + (aSeed.z - 0.5) * 0.22) * step(0.5, look.a) * step(0.03, edge) * step(uClear.z, length(xz - uClear.xy));
    float len = (0.3 + 0.22 * aSeed.w) * on * edge;
    float big = 0.8 + 0.7 * aSeed.z;
    float gust = cbGust(xz);
    vec2 bend = uWindDir * (uWind * 0.2 + sin(uTime * 1.7 + xz.x) * 0.07 + gust * 0.4);
    for (int i = 0; i < ${FEET}; i++) {
      vec2 d = xz - uFeet[i].xy;
      float q = max(0.0, 1.0 - length(d) / max(uFeet[i].z, 0.01));
      bend += normalize(d + 0.001) * q;
      len *= 1.0 - 0.5 * q;
    }
    vec3 transformed = vec3(position.x * big * on, position.y * len, position.z * big * on);
    transformed.xz += bend * min(position.y, 1.0) * len;
    transformed += vec3(xz.x, y, xz.y);
    // Which flowers: each drift leans to one colour.
    float k = fract(cbNoise(xz * 0.05 + 20.0) * 3.0 + aSeed.w * 0.35);
    vec3 petal = k < 0.3 ? vec3(0.95, 0.9, 0.8) : k < 0.52 ? vec3(0.95, 0.62, 0.05) : k < 0.72 ? vec3(0.82, 0.12, 0.1) : k < 0.88 ? vec3(0.35, 0.28, 0.8) : vec3(0.9, 0.38, 0.55);
    vTip = step(0.99, position.y);
    float heart = 1.0 - step(0.02, length(position.xz));
    vCol = mix(ground * 0.8, mix(petal, vec3(0.85, 0.5, 0.05), heart * 0.9), vTip);
    vLight = gust;`, /* glsl */ `
    diffuseColor.rgb = vCol + uBack * vCol * 0.4 * vTip;`);
  const mesh = new THREE.Mesh(wrapped(g, count), m);
  mesh.frustumCulled = false;
  return mesh;
}
