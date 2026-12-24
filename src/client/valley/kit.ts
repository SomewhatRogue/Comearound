/**
 * Building kit for the valley: many small coloured pieces baked into one mesh (one draw call), and
 * the trees and dry-stone walls, instanced.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../shared/rng';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();

/** Collects coloured pieces, then bakes them into a single flat-shaded mesh. */
export class Baker {
  private parts: THREE.BufferGeometry[] = [];
  /** Where the next pieces go (a building's own space). */
  readonly at = new THREE.Matrix4();

  place(x: number, y: number, z: number, turn = 0, s = 1): this {
    this.at.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(0, turn, 0)), new THREE.Vector3(s, s, s));
    return this;
  }

  add(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, vary = 0): this {
    const g = flat(geo).clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)).premultiply(this.at);
    g.applyMatrix4(M);
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // Each face can differ a little (thatch, stone).
      const k = vary ? 1 + (((Math.sin(Math.floor(i / 3) * 12.9898 + n) * 43758.5453) % 1) * vary) : 1;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const g = mergeGeometries(this.parts);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  get empty(): boolean {
    return !this.parts.length;
  }
}

/** A gable roof (a prism lying along x), eaves at y 0. */
export function gable(w: number, h: number, d: number): THREE.BufferGeometry {
  const [x, z] = [w / 2, d / 2];
  const v = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, 0], [x, h, 0]];
  const f = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5], [0, 1, 2], [0, 2, 3]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((t) => t.flatMap((i) => v[i])), 3));
  return g;
}

const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

export type TreeKind = 'oak' | 'birch' | 'pine' | 'bush';
export interface TreeSpot { x: number; y: number; z: number; s: number; turn: number; kind: TreeKind; tint: THREE.Color; near: boolean }

/** A lump of leaves: a ball, pushed in and out, dark underneath and light on top. */
function lump(r: number, x: number, y: number, z: number, detail: number, low: number, high: number, dark: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = flat(new THREE.IcosahedronGeometry(r, detail));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.13 * Math.sin(v.x * 7.1 / r + x * 9) * Math.sin(v.y * 6.3 / r + z * 7) + 0.09 * Math.sin(v.z * 8.7 / r + y * 5);
    v.multiplyScalar(k).add(new THREE.Vector3(x, y, z));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // Colour by face, by how high it is in the whole crown.
  for (let i = 0; i < p.count; i += 3) {
    const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const t = Math.max(0, Math.min(1, (h - low) / (high - low)));
    c.copy(dark).lerp(light, t ** 0.8 * (0.86 + 0.28 * Math.abs(Math.sin(i * 3.7 + x))));
    for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
  }
  for (const k of ['normal', 'uv']) g.deleteAttribute(k);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function trunk(r0: number, r1: number, h: number, color: string): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r0, r1, h, 6, 1, true).toNonIndexed();
  g.translate(0, h / 2, 0);
  for (const k of ['normal', 'uv']) g.deleteAttribute(k);
  const c = new THREE.Color(color);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}

function treeGeo(kind: TreeKind, near: boolean): THREE.BufferGeometry {
  const D = near ? 1 : 0;
  // White at the top, so each tree's own tint shows; dark below for depth.
  const [dark, light] = [new THREE.Color('#5f6f58'), new THREE.Color('#ffffff')];
  const parts: THREE.BufferGeometry[] = [];
  const L = (r: number, x: number, y: number, z: number, lo: number, hi: number) => parts.push(lump(r, x, y, z, D, lo, hi, dark, light));
  // Trunks are divided by nothing: tint multiplies them too, so they start pale.
  if (kind === 'oak') {
    parts.push(trunk(0.22, 0.38, 2.1, '#8d7a66'));
    for (const [r, x, y, z] of [[1.35, 0, 3.1, 0], [1, 1.15, 2.6, 0.3], [1, -1.1, 2.7, -0.2], [0.95, 0.2, 2.5, 1.05], [0.9, -0.2, 2.7, -1.1], [0.95, 0.35, 4, 0.1]]) L(r, x, y, z, 1.7, 4.7);
  } else if (kind === 'birch') {
    parts.push(trunk(0.09, 0.15, 2.6, '#f4efe2'));
    for (const [r, x, y, z] of [[0.8, 0, 2.7, 0], [0.75, 0.2, 3.6, 0.1], [0.55, -0.1, 4.5, 0], [0.55, 0.45, 2.3, -0.2]]) L(r, x, y, z, 1.8, 5);
  } else if (kind === 'pine') {
    parts.push(trunk(0.12, 0.2, 1.2, '#7d6b5c'));
    for (const [r, y, h] of [[1.25, 1, 1.8], [1, 2.1, 1.7], [0.7, 3.2, 1.7]]) {
      const g = new THREE.ConeGeometry(r, h, near ? 9 : 6, 1).toNonIndexed();
      g.translate(0, y + h / 2, 0);
      const p = g.attributes.position;
      const col: number[] = [];
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, Math.min(1, (p.getY(i) - y) / h));
        const c = dark.clone().lerp(light, 0.25 + 0.75 * t);
        col.push(c.r, c.g, c.b);
      }
      for (const k of ['normal', 'uv']) g.deleteAttribute(k);
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      parts.push(g);
    }
  } else for (const [r, x, y, z] of [[0.62, 0, 0.42, 0], [0.5, 0.5, 0.34, 0.1], [0.48, -0.45, 0.36, -0.1]]) L(r, x, y, z, 0, 1.05);
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Leaves between the camera and your dog (or the flock just ahead) thin out, so you never lose either. */
export const seeThrough = { uDog: { value: new THREE.Vector3(0, -999, 0) } };

/** Trees and walls are split into bands this long, so whatever is behind you isn't drawn. */
const BAND = 48;

/** All the trees, one instanced mesh per kind and band (near ones rounder, and casting shadows). */
export function plant(spots: TreeSpot[]): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, seeThrough);
    sh.vertexShader = 'varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vAt; uniform vec3 uDog;
      float toSeg(vec3 p, vec3 a, vec3 b) { vec3 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float gap = min(toSeg(vAt, cameraPosition, uDog), toSeg(vAt, cameraPosition, uDog + vec3(0.0, 0.0, -7.0)));
      float keep = mix(0.12, 1.0, smoothstep(1.1, 2.4, gap)) + step(vAt.y, uDog.y + 0.5);
      if (keep < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;`);
  };
  const groups = new Map<string, TreeSpot[]>();
  for (const s of spots) {
    const k = `${s.kind}:${s.near ? 1 : 0}:${Math.floor(s.z / BAND)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(s);
  }
  const mt = new THREE.Matrix4();
  const shapes = new Map<string, THREE.BufferGeometry>();
  for (const [k, list] of groups) {
    const [kind, near] = k.split(':');
    const shape = shapes.get(kind + near) ?? treeGeo(kind as TreeKind, near === '1');
    shapes.set(kind + near, shape);
    const inst = new THREE.InstancedMesh(shape, m, list.length);
    list.forEach((s, i) => {
      inst.setMatrixAt(i, mt.compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.turn, 0)), new THREE.Vector3(s.s, s.s * (0.92 + 0.16 * ((s.turn * 7) % 1)), s.s)));
      inst.setColorAt(i, s.tint);
    });
    inst.castShadow = near === '1';
    inst.receiveShadow = near === '1';
    g.add(inst);
  }
  return g;
}

/** Dry-stone walling along lines: courses of rough stones and a row of cope stones on edge. */
export function dryStone(lines: { ax: number; az: number; bx: number; bz: number }[], y: (x: number, z: number) => number, step: number, cope = '#7d8f55'): THREE.Group {
  const rng = new Rng(4711);
  const geo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  // Knock the corners about a bit.
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, yy, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.86 + 0.14 * Math.abs(Math.sin(x * 12.3 + yy * 45.1 + z * 78.7));
    p.setXYZ(i, x * k, yy * (1.9 - k) * 0.95, z * k);
  }
  geo.computeVertexNormals();
  const at: THREE.Matrix4[] = [];
  const tint: THREE.Color[] = [];
  const tones = ['#a8a294', '#948e80', '#bcb4a0', '#8a8878', '#9d9a84'].map((c) => new THREE.Color(c));
  const moss = new THREE.Color(cope);
  // Snow lies thicker than moss.
  const lies = moss.getHSL({ h: 0, s: 0, l: 0 }).l > 0.75 ? 0.95 : 0.45;
  for (const l of lines) {
    const len = Math.hypot(l.bx - l.ax, l.bz - l.az);
    const dir = Math.atan2(-(l.bz - l.az), l.bx - l.ax);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) {
      const cope = c === 3;
      const t = (i + 0.5 + (c % 2) * 0.5 - 0.25 + rng.range(-0.12, 0.12)) / n;
      const x = l.ax + (l.bx - l.ax) * t;
      const z = l.az + (l.bz - l.az) * t;
      const h = cope ? 0.2 : 0.25;
      at.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, y(x, z) + (cope ? 0.8 : 0.1 + c * 0.235), z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rng.range(-0.08, 0.08), dir + rng.range(-0.1, 0.1), rng.range(-0.07, 0.07))),
        new THREE.Vector3(step * (cope ? 0.62 : rng.range(0.92, 1.18)), h * rng.range(0.9, 1.15), (0.56 - c * 0.07) * rng.range(0.9, 1.1)),
      ));
      tint.push(rng.pick(tones).clone().multiplyScalar(rng.range(0.85, 1.12)).lerp(moss, (c >= 2 ? lies : 0.15) * (lies > 0.5 && c === 3 ? 0.75 + 0.25 * rng.next() : rng.next())));
    }
  }
  const bands = new Map<number, number[]>();
  at.forEach((m, i) => {
    const b = Math.floor(m.elements[14] / BAND);
    if (!bands.has(b)) bands.set(b, []);
    bands.get(b)!.push(i);
  });
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  for (const list of bands.values()) {
    const inst = new THREE.InstancedMesh(geo, stone, list.length);
    list.forEach((k, i) => (inst.setMatrixAt(i, at[k]), inst.setColorAt(i, tint[k])));
    inst.castShadow = inst.receiveShadow = true;
    g.add(inst);
  }
  return g;
}
