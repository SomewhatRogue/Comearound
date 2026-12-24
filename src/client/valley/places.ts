/**
 * The valley's places, built from primitives: High Fold Farm, the stone bridge, the farm road's
 * gates, Owl Wood's edge, and Thistlewick with its green, church and inn. Everything solid is baked
 * into one mesh; the windows are another, so they can light up together at dusk.
 */
import * as THREE from 'three';
import { bridgeEnds, penWalls, gateOf, type FieldDef } from '../../shared/field';
import { leftAt, rightAt } from '../../shared/valley';
import { Rng } from '../../shared/rng';
import { Baker, gable } from './kit';
import { WATER_Y, groundAt, turnipPatches } from './ground';
import { LANDS } from './lands';

const STONE = '#c9bda3';
const SLATE = '#5d6672';
const THATCH = '#b8934f';
const OAK = '#6d4c33';
const WHITE = '#efe6d2';

interface House { w: number; d: number; h: number; roof: number; wall: string; top: string; door: string; thatch?: boolean; beams?: boolean }

export interface Places { solid: THREE.Mesh; glass: THREE.Mesh; signs: THREE.Group; smoke: THREE.Vector3[]; bunting: THREE.Vector3[][] }

function house(b: Baker, g: Baker, x: number, y: number, z: number, turn: number, o: House, smoke: THREE.Vector3[]): void {
  b.place(x, y, z, turn);
  g.place(x, y, z, turn);
  b.box(o.w, o.h + 0.6, o.d, o.wall, 0, o.h / 2 - 0.3, 0);
  // The gable ends in the wall's colour, then the roof over them with deep eaves.
  b.add(gable(o.w, o.roof - 0.12, o.d), o.wall, 0, o.h, 0);
  const slope = Math.atan2(o.roof, o.d / 2);
  const run = Math.hypot(o.roof, o.d / 2) + 0.45;
  const thick = o.thatch ? 0.34 : 0.16;
  for (const s of [-1, 1]) {
    const g2 = new THREE.BoxGeometry(o.w + 0.7, thick, run, Math.round(o.w), 1, 4);
    b.add(g2, o.top, 0, o.h + o.roof / 2 - 0.12, (s * (o.d / 2 + 0.16)) / 2, s * slope, 0, 0, o.thatch ? 0.16 : 0.1);
  }
  b.box(o.w + 0.75, 0.14, 0.3, o.thatch ? '#a27f40' : '#4d5560', 0, o.h + o.roof + 0.05, 0);
  // Door, step and porch on the +z side (it faces the way it's turned).
  b.box(0.95, 1.75, 0.12, o.door, -o.w * 0.12, 0.87, o.d / 2 + 0.04);
  b.box(1.25, 0.14, 0.5, '#a39d90', -o.w * 0.12, 0.05, o.d / 2 + 0.25);
  b.box(1.35, 0.12, 0.6, o.top, -o.w * 0.12, 1.98, o.d / 2 + 0.24, 0.3);
  const win = (wx: number, wy: number, side: 1 | -1) => {
    b.box(0.92, 0.92, 0.1, '#f4ecd8', wx, wy, side * (o.d / 2 + 0.03));
    g.box(0.72, 0.72, 0.06, '#ffffff', wx, wy, side * (o.d / 2 + 0.08));
    b.box(0.07, 0.74, 0.05, '#f4ecd8', wx, wy, side * (o.d / 2 + 0.12));
    b.box(0.74, 0.07, 0.05, '#f4ecd8', wx, wy, side * (o.d / 2 + 0.12));
  };
  for (const side of [1, -1] as const) {
    for (const wx of [o.w * 0.3, -o.w * 0.37]) win(wx, 1.35, side);
    if (o.h > 3) for (const wx of [o.w * 0.28, -o.w * 0.1, -o.w * 0.36]) win(wx, 2.95, side);
  }
  // A window in each gable end.
  for (const s of [-1, 1]) {
    b.box(0.1, 0.9, 0.8, '#f4ecd8', s * (o.w / 2 + 0.03), o.h * 0.55, 0);
    g.box(0.06, 0.7, 0.6, '#ffffff', s * (o.w / 2 + 0.08), o.h * 0.55, 0);
  }
  if (o.beams) for (const s of [1, -1]) {
    for (const bx of [-0.5, -0.24, 0.05, 0.5]) b.box(0.14, o.h, 0.08, OAK, bx * o.w * 0.98, o.h / 2, s * (o.d / 2 + 0.02));
    b.box(o.w, 0.14, 0.08, OAK, 0, o.h * 0.62, s * (o.d / 2 + 0.03));
  }
  // Chimney, with its smoke.
  const cx = o.w * 0.36;
  b.box(0.75, 1.9, 0.75, '#a4553f', cx, o.h + o.roof + 0.1, 0);
  b.box(0.95, 0.16, 0.95, '#8a4534', cx, o.h + o.roof + 1.05, 0);
  smoke.push(new THREE.Vector3(cx, o.h + o.roof + 1.3, 0).applyMatrix4(b.at));
}

/** A painted board, lettered in the game's own font. */
export function signboard(text: string, w: number, h: number, x: number, y: number, z: number, turn: number): THREE.Mesh {
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, Math.round((512 * h) / w)];
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const draw = () => {
    const g = c.getContext('2d')!;
    g.fillStyle = '#f3e7c6';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#4a3423';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = c.height * 0.74;
    const font = () => (g.font = `700 ${px}px ${getComputedStyle(document.body).fontFamily}`);
    font();
    while (g.measureText(text).width > c.width * 0.9) (px *= 0.95), font();
    g.fillText(text, c.width / 2, c.height * 0.54);
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  // Lit a little from within, so it reads with the sun behind it.
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3 }));
  m.position.set(x, y, z);
  m.rotation.y = turn;
  return m;
}

export function buildPlaces(f: FieldDef): Places {
  const d = f.drive!;
  const b = new Baker();
  const g = new Baker();
  const rng = new Rng(99);
  const smoke: THREE.Vector3[] = [];
  const Y = (x: number, z: number) => groundAt(f, x, z);

  // Each generated road gets its own farm and village: sides swapped, walls and doors repainted,
  // some houses not there at all. `look` 0 is the Long Drive's, just as it was.
  const own = d.look > 0;
  const vary = new Rng(d.look || 1);
  const snow = LANDS[d.land].roof;
  const S = own && vary.next() < 0.5 ? -1 : 1;
  const WALLS = [WHITE, STONE, '#e9cfa4', '#dfc2b0', '#e6dcc0', '#d9d2c4'];
  const DOORS = ['#4a6da0', '#a8442f', '#3d6b58', '#7a4a8a', '#8a2f2a', '#40708a', '#5a6b38', '#a85a2f'];
  const paint = (o: House): House => ({ ...o, ...(own ? { wall: vary.pick(WALLS), door: vary.pick(DOORS) } : {}), ...(snow ? { top: snow } : {}) });
  const BARN = own ? vary.pick(['#a8442f', '#8c6a4a', '#5f7a6a', '#9a8f7c']) : '#a8442f';

  // The farm: the house one side, a barn the other.
  house(b, g, -19 * S, Y(-17 * S, 93), 93, 1.25 * S, paint({ w: 9, d: 5.4, h: 3.9, roof: 2.4, wall: WHITE, top: SLATE, door: '#3d6b58' }), smoke);
  const by = Y(18 * S, 92);
  b.place(20.5 * S, by, 91, -1.2 * S);
  b.box(10, 4.6, 7, BARN, 0, 2, 0);
  b.add(gable(10, 2.8, 7), BARN, 0, 4.3, 0);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(10.8, 0.2, 5, 10, 1, 3), snow ?? '#6b6f76', 0, 5.72, s * 1.86, s * Math.atan2(2.8, 3.5), 0, 0, 0.1);
  b.box(3.2, 3.2, 0.14, '#7d2f20', 0, 1.6, 3.5);
  for (const [w, h, x, y, r] of [[0.2, 3.3, -1.6, 1.6, 0], [0.2, 3.3, 1.6, 1.6, 0], [3.4, 0.2, 0, 3.25, 0], [0.18, 4.3, 0, 1.6, 0.76], [0.18, 4.3, 0, 1.6, -0.76]]) b.box(w, h, 0.1, WHITE, x, y, 3.6, 0, 0, r);
  b.box(1.2, 1.2, 0.12, WHITE, 0, 5.2, 3.5);
  b.box(0.95, 0.95, 0.12, '#4a2a1e', 0, 5.2, 3.55);
  // A trough, a cart and milk churns in the yard's corners.
  b.place(10.6, Y(10.6, 97), 97, 0.1).box(0.9, 0.5, 2.4, '#8f8a7c', 0, 0.3, 0).box(0.64, 0.1, 2.1, '#6fa7bf', 0, 0.52, 0);
  for (const [x, z] of [[-10.7, 90], [-10.2, 89.2]]) b.place(x, Y(x, z), z).add(new THREE.CylinderGeometry(0.22, 0.27, 0.7, 9), '#c3c9cc', 0, 0.35).add(new THREE.CylinderGeometry(0.15, 0.17, 0.2, 9), '#aeb5b9', 0, 0.78);
  // The yard gate's posts, with the farm's name over them.
  const gz = 84;
  for (const x of [leftAt(d, gz), rightAt(d, gz)]) b.place(x, Y(x, gz), gz).box(0.36, 3.1, 0.36, OAK, 0, 1.4, 0);
  b.place(0, Y(0, gz), gz).box(rightAt(d, gz) - leftAt(d, gz) + 0.9, 0.3, 0.24, OAK, 0, 2.95, 0).box(3.9, 0.84, 0.1, OAK, 0, 2.42, 0.1);
  const signs = new THREE.Group();
  signs.add(signboard(`${d.from} Farm`, 3.7, 0.68, 0, Y(0, gz) + 2.42, gz + 0.17, 0));

  // Straw blown about the yard.
  for (let i = 0; i < 130; i++) {
    const [x, z] = [rng.range(-10.5, 11.5), rng.range(86, 105)];
    b.place(x, Y(x, z), z, rng.range(0, 3)).box(rng.range(0.2, 0.6), 0.02, 0.045, rng.pick(['#e3c873', '#cdb05e', '#efd98f']), 0, 0.02, 0);
  }
  // The stone bridge: a humped deck, parapets, and two arches' worth of shadow.
  for (const s of f.streams ?? []) for (const br of s.bridges) {
    if (br.ford) continue;
    const e = bridgeEnds(s, br);
    const half = s.w / 2 + 2;
    b.place(br.x, 0, br.z, Math.atan2(e.ux, e.uz) + (Math.abs(e.uz) > 0.5 ? -Math.atan2(e.ux, e.uz) : 0));
    const N = 14;
    for (let i = 0; i < N; i++) {
      const t = ((i + 0.5) / N) * 2 - 1;
      const y = 0.06 + 0.72 * Math.cos((t * Math.PI) / 2) ** 1.4;
      const tone = ['#a9a190', '#b8af9b', '#9d9686'][i % 3];
      b.box(br.w + 0.5, 0.24, (half * 2) / N + 0.03, tone, 0, y - 0.12, t * half);
      for (const side of [-1, 1]) {
        b.box(0.42, 0.62, (half * 2) / N + 0.02, ['#b5ac98', '#a39c8b', '#c0b7a2'][(i + 1) % 3], side * (br.w / 2 + 0.28), y + 0.26, t * half);
        b.box(0.54, 0.13, (half * 2) / N + 0.03, '#c9c1ac', side * (br.w / 2 + 0.28), y + 0.62, t * half);
      }
      // The arch's face: stonework above the curve of the opening.
      const open = Math.max(0, 1 - (t * half / (s.w / 2 - 0.2)) ** 2) ** 0.5 * 0.62;
      const lo = WATER_Y - 0.5 + open * 1.15;
      for (const side of [-1, 1]) if (y - 0.2 > lo) b.box(0.3, y - 0.2 - lo, (half * 2) / N + 0.02, tone, side * (br.w / 2 + 0.24), (y - 0.2 + lo) / 2, t * half);
    }
  }

  // The farm road: open field gates either side, and a warning sign.
  for (const road of d.roads) for (const side of [-1, 1]) {
    const x = side < 0 ? leftAt(d, road.z) : rightAt(d, road.z);
    for (const dz of [-2.6, 2.6]) b.place(x, Y(x, road.z + dz), road.z + dz).box(0.28, 1.5, 0.28, OAK, 0, 0.7, 0);
    b.place(x + side * 0.1, Y(x, road.z - 2.6), road.z - 2.6, side < 0 ? Math.PI : 0);
    for (const y of [0.35, 0.65, 0.95]) b.box(3, 0.09, 0.07, '#d8cba8', 1.6, y, 0);
    b.box(0.09, 0.8, 0.07, '#d8cba8', 3, 0.65, 0).box(3, 0.08, 0.06, '#d8cba8', 1.6, 0.65, 0, 0, 0, 0.21);
  }

  // Thistlewick: cottages round the green, the inn, the church beyond.
  const homes: [number, number, number, House][] = [
    [-24.5, -76, 1.35, { w: 7.5, d: 4.8, h: 2.6, roof: 2.5, wall: WHITE, top: THATCH, door: '#4a6da0', thatch: true, beams: true }],
    [-25, -89, 1.6, { w: 8, d: 5, h: 3.9, roof: 2.3, wall: STONE, top: SLATE, door: '#a8442f' }],
    [-24, -101, 1.9, { w: 7, d: 4.8, h: 2.6, roof: 2.4, wall: '#e9cfa4', top: THATCH, door: '#3d6b58', thatch: true }],
    [23.5, -75, -1.4, { w: 7.5, d: 4.8, h: 2.6, roof: 2.4, wall: STONE, top: THATCH, door: '#7a4a8a', thatch: true }],
    [25, -88, -1.6, { w: 10, d: 5.6, h: 4.2, roof: 2.6, wall: WHITE, top: SLATE, door: '#8a2f2a', beams: true }],
    [23, -101, -1.9, { w: 7.5, d: 4.8, h: 2.6, roof: 2.4, wall: '#dfc2b0', top: THATCH, door: '#40708a', thatch: true }],
    [-12, -112, 0.2, { w: 8, d: 5, h: 3.8, roof: 2.3, wall: '#e6dcc0', top: SLATE, door: '#5a6b38' }],
    [-1, -114, 0, { w: 7, d: 4.8, h: 2.6, roof: 2.4, wall: STONE, top: THATCH, door: '#a85a2f', thatch: true, beams: true }],
  ];
  for (const [x, z, t, o] of homes) if (!own || vary.next() < 0.8) house(b, g, x * S, Y(x * S, z), z, t * S, paint(o), smoke);
  // The inn's sign.
  b.place(18.6 * S, Y(18.6 * S, -84), -84).box(0.2, 3.2, 0.2, OAK, 0, 1.6, 0).box(1.3, 0.12, 0.12, OAK, -0.55, 3.05, 0).box(0.95, 0.8, 0.08, '#2f5d4a', -0.65, 2.5, 0).add(new THREE.CircleGeometry(0.24, 10), '#f3eee2', -0.65, 2.52, 0.05);
  // St Wendelin's: a tower and a tall spire you can see from the farm.
  const cy = Y(15 * S, -118);
  b.place(15 * S, cy, -120, 0);
  g.place(15 * S, cy, -120, 0);
  b.box(7, 5.2, 12, STONE, 0, 2.3, -4);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(5, 0.2, 12.6, 3, 1, 8), snow ?? SLATE, s * 1.9, 6.35, -4, 0, 0, -s * 0.72, 0.1);
  b.add(gable(12, 3.2, 7), STONE, 0, 4.9, -4, 0, Math.PI / 2);
  b.box(4.4, 13, 4.4, '#d3c8ae', 0, 6, 4);
  b.box(4.9, 0.5, 4.9, '#b5ab93', 0, 12.6, 4);
  b.add(new THREE.ConeGeometry(3, 11.5, 8), snow ?? '#59636f', 0, 18.4, 4, 0, Math.PI / 8);
  b.box(0.14, 1.6, 0.14, '#e8c65a', 0, 24.7, 4).box(0.8, 0.14, 0.14, '#e8c65a', 0, 24.8, 4);
  g.box(1, 2.2, 0.1, '#ffffff', 0, 9.6, 6.22);
  g.box(1.3, 2, 0.1, '#ffffff', 0, 4.6, 6.22);
  b.box(1.5, 2.6, 0.14, '#5b3b26', 0, 1.2, 6.2);

  // The fold: hurdles round it, straw down, the gate standing open.
  const p = f.pens[0];
  const py = Y(p.x, p.z);
  for (const w of penWalls(p)) {
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az);
    if (len < 0.1) continue;
    const turn = -Math.atan2(w.bz - w.az, w.bx - w.ax);
    b.place((w.ax + w.bx) / 2, py, (w.az + w.bz) / 2, turn);
    const n = Math.max(1, Math.round(len / 1.5));
    for (let i = 0; i <= n; i++) b.box(0.18, 1.3, 0.18, '#7a5a3a', -len / 2 + (len * i) / n, 0.6, 0);
    for (const y of [0.3, 0.62, 0.94]) b.box(len, 0.1, 0.08, y > 0.9 ? '#e4cda0' : '#d2b684', 0, y, 0);
  }
  const gt = gateOf(p);
  b.place(gt.x + p.gateW / 2 + 0.1, py, gt.z + 0.1, -0.12);
  for (const y of [0.35, 0.65, 0.95]) b.box(p.gateW * 0.9, 0.09, 0.07, '#f0dcae', p.gateW * 0.45, y, 0);
  b.box(p.gateW * 0.9, 0.08, 0.06, '#f0dcae', p.gateW * 0.45, 0.65, 0, 0, 0, 0.14);
  b.place(p.x, py, p.z);
  for (let i = 0; i < 70; i++) b.box(rng.range(0.3, 0.7), 0.02, 0.04, rng.pick(['#e3c873', '#d3b45c', '#efd98f']), rng.range(-p.w / 2 + 0.4, p.w / 2 - 0.4), 0.05 + rng.next() * 0.03, rng.range(-p.d / 2 + 0.4, p.d / 2 - 0.4), 0, rng.range(0, 3), 0);

  // Bunting across the green, from pole to pole.
  const poles: [number, number][] = [[-14, -72.5], [-13.5, -86], [-6.8, -97.5], [6.8, -97.5], [13.5, -86], [12.5, -72.5]];
  const tops = poles.map(([x, z]) => {
    const y = Y(x, z);
    b.place(x, y, z).box(0.14, 3.8, 0.14, '#e8dcc0', 0, 1.8, 0).add(new THREE.SphereGeometry(0.14, 8, 6), '#e4a13a', 0, 3.78, 0);
    return new THREE.Vector3(x, y + 3.6, z);
  });
  const bunting = tops.slice(1).map((q, i) => [tops[i], q]);

  // Fingerposts: at the yard gate and past the bridge.
  const over = own ? f.streams?.[0]?.bridges[0] : undefined;
  const posts = own ? [[3, 80.8, 0.12], ...(over ? [[over.x + (over.ford ? over.w / 2 + 2.6 : 4.4), over.z - 6.5, -0.2]] : [])] : [[3.2, 80.5, 0.12], [12, -12, -0.2]];
  for (const [x, z, t] of posts) {
    b.place(x, Y(x, z), z, t).box(0.16, 2.3, 0.16, WHITE, 0, 1.1, 0).box(1.9, 0.4, 0.06, WHITE, 0.2, 1.95, 0.1);
    signs.add(signboard(d.to, 1.8, 0.34, x + 0.2, Y(x, z) + 1.95, z + 0.18, t));
  }
  // The village's own sign, where the lane opens on to the green.
  b.place(-7.2, Y(-7.2, -67), -67, 0.15).box(0.16, 2.4, 0.16, OAK, -1.3, 1.1, 0).box(0.16, 2.4, 0.16, OAK, 1.3, 1.1, 0).box(3, 0.95, 0.1, OAK, 0, 1.85, 0.05);
  signs.add(signboard(`${d.to} Green`, 2.8, 0.78, -7.2, Y(-7.2, -67) + 1.85, -66.88, 0.15));

  const solid = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true }));
  const glass = g.mesh(new THREE.MeshStandardMaterial({ color: '#7fa0b5', roughness: 0.25, emissive: '#ffb648', emissiveIntensity: 0 }));
  glass.castShadow = false;
  return { solid, glass, signs, smoke, bunting };
}

/** Turnips in rows: fat purple-and-white shoulders out of the soil, leaves on top. */
export function turnips(f: FieldDef): THREE.Group {
  const g = new THREE.Group();
  const rng = new Rng(7);
  const at: { x: number; z: number; s: number; r: number }[] = [];
  for (const t of turnipPatches(f.drive!)) for (let x = t.x - t.r; x <= t.x + t.r; x += 1.1) for (let z = t.z - t.r; z <= t.z + t.r; z += 0.8) if (Math.hypot(x - t.x, z - t.z) < t.r) at.push({ x: x + rng.range(-0.1, 0.1), z: z + rng.range(-0.15, 0.15), s: rng.range(0.8, 1.3), r: rng.range(0, 6) });
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: '#b56a9c', roughness: 0.7, flatShading: true }), at.length);
  const leafGeo = new THREE.ConeGeometry(0.09, 0.5, 4);
  leafGeo.translate(0, 0.25, 0);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: '#6fae45', roughness: 0.9, flatShading: true }), at.length * 4);
  const m = new THREE.Matrix4();
  at.forEach((q, i) => {
    const y = groundAt(f, q.x, q.z);
    bulb.setMatrixAt(i, m.compose(new THREE.Vector3(q.x, y + 0.07, q.z), new THREE.Quaternion(), new THREE.Vector3(q.s, q.s * 0.85, q.s)));
    for (let k = 0; k < 4; k++) leaves.setMatrixAt(i * 4 + k, m.compose(new THREE.Vector3(q.x, y + 0.16, q.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.65, q.r + (k * Math.PI) / 2, 0, 'YXZ')), new THREE.Vector3(q.s, q.s, q.s)));
  });
  bulb.castShadow = leaves.castShadow = leaves.receiveShadow = true;
  g.add(bulb, leaves);
  return g;
}

export interface TractorRig { root: THREE.Group; wheels: THREE.Mesh[]; lamps: THREE.MeshStandardMaterial; stack: THREE.Vector3 }
/** A little old red tractor with a farmer in a flat cap. Faces +x. */
export function tractorRig(): TractorRig {
  const root = new THREE.Group();
  const b = new Baker();
  b.place(0, 0, 0);
  b.box(1.9, 0.7, 0.8, '#c8372d', 0.65, 1.05, 0).box(1.5, 0.12, 0.7, '#e25546', 0.7, 1.44, 0);
  b.box(0.08, 0.6, 0.7, '#e8e2d2', 1.63, 1.05, 0);
  b.box(1, 0.5, 0.9, '#a82d25', -0.55, 0.95, 0);
  for (const s of [-1, 1]) b.box(1.1, 0.1, 0.42, '#c8372d', -0.7, 1.55, s * 0.72).box(0.1, 0.5, 0.42, '#c8372d', -0.2, 1.32, s * 0.72);
  b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), '#4a4a4c', 0.95, 1.85, 0.2);
  b.add(new THREE.TorusGeometry(0.22, 0.035, 5, 12), '#2c2c2e', -0.12, 1.68, 0, 0, Math.PI / 2 - 0.4);
  // The farmer: green jersey, flat cap, unbothered.
  b.box(0.42, 0.62, 0.5, '#4d7a52', -0.72, 1.62, 0).add(new THREE.IcosahedronGeometry(0.2, 1), '#e8b48c', -0.7, 2.12, 0);
  b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 9), '#6b6250', -0.67, 2.27, 0).box(0.2, 0.05, 0.3, '#6b6250', -0.45, 2.24, 0);
  for (const s of [-1, 1]) b.box(0.6, 0.13, 0.13, '#4d7a52', -0.42, 1.72, s * 0.26, 0, -s * 0.2, -0.1);
  root.add(b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true })));
  const lamps = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffe08a', emissiveIntensity: 0.2 });
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lamps);
    l.position.set(1.68, 1.22, s * 0.27);
    root.add(l);
  }
  const wheels: THREE.Mesh[] = [];
  for (const [x, r, w] of [[-0.75, 0.82, 0.36], [1.2, 0.46, 0.24]]) for (const s of [-1, 1]) {
    const k = new Baker();
    k.place(0, 0, 0).add(new THREE.CylinderGeometry(r, r, w, 14), '#2e2c2b', 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.04, 8), '#e6c04a', 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 9; i++) k.box(0.1, 0.14, w + 0.02, '#1f1d1c', Math.cos((i / 9) * 6.283) * r, Math.sin((i / 9) * 6.283) * r, 0, 0, 0, (i / 9) * 6.283);
    const wh = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    wh.position.set(x, r, s * 0.62);
    root.add(wh);
    wheels.push(wh);
  }
  return { root, wheels, lamps, stack: new THREE.Vector3(0.95, 2.35, 0.2) };
}

/** The post van: a small red van with POST on the side and somewhere to be. Faces +x. */
export function vanRig(): TractorRig {
  const root = new THREE.Group();
  const b = new Baker();
  b.place(0, 0, 0);
  const [red, dark] = ['#c22f2a', '#8f211e'];
  b.box(2.5, 1.5, 1.5, red, -0.45, 1.3, 0).box(1.1, 0.75, 1.42, red, 1.3, 0.92, 0);
  b.box(0.1, 0.62, 1.2, '#39505f', 0.86, 1.62, 0, 0, 0, 0.3).box(0.62, 0.5, 1.54, '#39505f', 0.4, 1.62, 0);
  b.box(3.7, 0.16, 1.56, dark, 0.05, 0.5, 0).box(0.12, 0.2, 1.5, '#d8d2c4', 1.9, 0.62, 0).box(0.12, 0.2, 1.5, '#d8d2c4', -1.76, 0.62, 0);
  b.box(2, 0.14, 1.3, '#e25546', -0.5, 2.08, 0);
  root.add(b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, flatShading: true })));
  for (const s of [-1, 1]) root.add(signboard('POST', 1.1, 0.42, -0.85, 1.3, s * 0.77, s > 0 ? 0 : Math.PI));
  const lamps = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffe08a', emissiveIntensity: 0.9 });
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lamps);
    l.position.set(1.84, 0.95, s * 0.5);
    root.add(l);
  }
  const wheels: THREE.Mesh[] = [];
  for (const x of [-1.05, 1.15]) for (const s of [-1, 1]) {
    const k = new Baker();
    k.place(0, 0, 0).add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 12), '#2a2827', 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.2, 0.2, 0.27, 8), '#d8d2c4', 0, 0, 0, Math.PI / 2).box(0.1, 0.34, 0.28, '#b9b2a4', 0, 0, 0);
    const w = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    w.position.set(x, 0.4, s * 0.68);
    root.add(w);
    wheels.push(w);
  }
  return { root, wheels, lamps, stack: new THREE.Vector3(-1.9, 0.5, 0.4) };
}
