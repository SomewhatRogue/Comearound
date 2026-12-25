/**
 * What a dog leaves behind it: the wardrobe's trails (leaves, hearts, bubbles, flowers, stars and a
 * rainbow), and the puffs some treats make. One batch of little shapes per kind, so a whole pack of
 * them costs a handful of draws.
 */
import * as THREE from 'three';

export type Puff = 'leaves' | 'hearts' | 'bubbles' | 'flowers' | 'stars' | 'zoom' | 'stink';
const CAP = 170;

function outline(draw: (s: THREE.Shape) => void, size: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  draw(s);
  return new THREE.ShapeGeometry(s, 8).scale(size, size, size);
}
const heart = () => outline((s) => (s.moveTo(0, -0.9), s.bezierCurveTo(-1.6, 0.2, -0.9, 1.3, 0, 0.55), s.bezierCurveTo(0.9, 1.3, 1.6, 0.2, 0, -0.9)), 0.11);
const star = () => outline((s) => { for (let i = 0; i < 10; i++) { const [a, r] = [(i / 10) * Math.PI * 2, i % 2 ? 0.46 : 1]; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } }, 0.12);
const leaf = () => outline((s) => (s.moveTo(0, -1), s.quadraticCurveTo(-0.95, 0, 0, 1), s.quadraticCurveTo(0.95, 0, 0, -1)), 0.13);
/** Five petals round a middle, lying flat. */
function flower(): THREE.BufferGeometry {
  const g = outline((s) => { for (let i = 0; i <= 50; i++) { const a = (i / 50) * Math.PI * 2; const r = 0.62 + 0.4 * Math.abs(Math.cos(a * 2.5)); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } }, 0.16);
  return g.rotateX(-Math.PI / 2);
}

interface Kind { geo: () => THREE.BufferGeometry; colours: string[]; life: number; every: number; face: 'camera' | 'free' | 'ground'; opacity: number; lit?: boolean }
const KINDS: Record<Puff, Kind> = {
  leaves: { geo: leaf, colours: ['#d9702b', '#e8a13a', '#b5482c', '#c98a2e'], life: 1.7, every: 0.34, face: 'free', opacity: 1 },
  hearts: { geo: heart, colours: ['#ef5f8a', '#f58bab', '#e8466f'], life: 1.4, every: 0.42, face: 'camera', opacity: 1 },
  bubbles: { geo: () => new THREE.SphereGeometry(0.1, 10, 8), colours: ['#e2f5ff', '#cdeafb', '#f4e4ff'], life: 2, every: 0.36, face: 'free', opacity: 0.72 },
  flowers: { geo: flower, colours: ['#ffffff', '#f49ac0', '#b79be6', '#ffd65c'], life: 4.5, every: 0.6, face: 'ground', opacity: 1, lit: true },
  stars: { geo: star, colours: ['#ffd23f', '#ffe27a', '#fff3bf'], life: 1.5, every: 0.3, face: 'camera', opacity: 1 },
  zoom: { geo: () => new THREE.SphereGeometry(0.13, 8, 6), colours: ['#fff1d6', '#f3d9a4'], life: 0.55, every: 0.35, face: 'free', opacity: 0.7 },
  stink: { geo: () => new THREE.SphereGeometry(0.12, 8, 6), colours: ['#9db84a', '#b7c96a', '#7f9c3c'], life: 1.5, every: 0.5, face: 'free', opacity: 0.45 },
};

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; s: number; spin: number; a: number; b: number; ground: number }

class Batch {
  readonly mesh: THREE.InstancedMesh;
  private bits: (Bit | null)[] = Array.from({ length: CAP }, () => null);
  private next = 0;
  private live = 0;
  private middle: THREE.InstancedMesh | null = null;

  constructor(private kind: Puff, scene: THREE.Scene) {
    const k = KINDS[kind];
    const opts = { color: '#ffffff', side: THREE.DoubleSide, transparent: k.opacity < 1, opacity: k.opacity, depthWrite: k.opacity === 1 };
    this.mesh = new THREE.InstancedMesh(k.geo(), k.lit ? new THREE.MeshLambertMaterial({ ...opts, emissive: '#ffffff', emissiveIntensity: 0.12 }) : new THREE.MeshBasicMaterial(opts), CAP);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < CAP; i++) this.mesh.setColorAt(i, new THREE.Color(k.colours[i % k.colours.length]));
    scene.add(this.mesh);
    if (kind === 'flowers') {
      this.middle = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 5).scale(1, 0.6, 1), new THREE.MeshLambertMaterial({ color: '#f5b92e' }), CAP);
      this.middle.frustumCulled = false;
      this.middle.count = 0;
      scene.add(this.middle);
    }
  }

  add(x: number, y: number, z: number, ground: number, size: number): void {
    const r = () => Math.random() - 0.5;
    const up = { leaves: 1.2, hearts: 0.7, bubbles: 0.55, flowers: 0, stars: 0.9, zoom: 0.4, stink: 0.8 }[this.kind];
    this.bits[this.next] = { x: x + r() * 0.3, y, z: z + r() * 0.3, vx: r() * 0.7, vy: up * (0.8 + Math.random() * 0.5), vz: r() * 0.7, t: 0, s: size * (0.75 + Math.random() * 0.55), spin: r() * 7, a: Math.random() * 6, b: Math.random() * 6, ground };
    this.next = (this.next + 1) % CAP;
  }

  tick(dt: number, cam: THREE.Quaternion): void {
    const life = KINDS[this.kind].life;
    const face = KINDS[this.kind].face;
    let n = 0;
    this.bits.forEach((b, i) => {
      if (!b) return;
      b.t += dt;
      if (b.t > life) return void (this.bits[i] = null);
      n = i + 1;
      const k = b.t / life;
      if (this.kind === 'leaves' || this.kind === 'stars') b.vy -= dt * (this.kind === 'leaves' ? 2.6 : 1.9);
      if (this.kind === 'leaves') b.vx += Math.sin(b.t * 6 + b.a) * dt * 2.5;
      if (this.kind === 'bubbles') b.vx = Math.sin(b.t * 3 + b.a) * 0.25;
      if (face !== 'ground') [b.x, b.y, b.z] = [b.x + b.vx * dt, Math.max(b.ground + 0.04, b.y + b.vy * dt), b.z + b.vz * dt];
      else b.y = b.ground + 0.1 * b.s;
      b.a += b.spin * dt * (face === 'free' ? 1 : 0);
    });
    if (!n && !this.live) return;
    this.live = n;
    for (let i = 0; i < n; i++) {
      const b = this.bits[i];
      const k = b ? b.t / life : 1;
      // Flowers spring up and stay a while; the rest swell a little, then shrink away.
      const grow = !b ? 0 : face === 'ground' ? Math.min(1, b.t * 5) * (1 + 0.25 * Math.sin(Math.min(1, b.t * 3) * Math.PI)) * Math.min(1, (1 - k) * 6) : (this.kind === 'zoom' || this.kind === 'stink' ? 0.6 + k * 1.3 : Math.min(1, b.t * 8)) * Math.min(1, (1 - k) * 3);
      if (b) {
        P.set(b.x, b.y, b.z);
        if (face === 'camera') Q.copy(cam).multiply(Q2.setFromAxisAngle(FWD, Math.sin(b.t * 5 + b.a) * 0.3));
        else if (face === 'ground') Q.setFromEuler(E.set(0.6 + 0.3 * Math.sin(b.a), b.b, 0.3 * Math.cos(b.a)));
        else Q.setFromEuler(E.set(b.a, b.b, b.a * 0.6));
        S.setScalar(Math.max(0.0001, b.s * grow));
      } else S.setScalar(0.0001);
      this.mesh.setMatrixAt(i, T.compose(P, Q, S));
      this.middle?.setMatrixAt(i, T);
    }
    for (const m of [this.mesh, this.middle]) if (m) (m.count = n, m.instanceMatrix.needsUpdate = true);
  }
}
const [P, S, Q, Q2, E, T, FWD] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Matrix4(), new THREE.Vector3(0, 0, 1)];

/** A six-striped ribbon following a dog. */
class Ribbon {
  static readonly N = 26;
  private pts: { x: number; y: number; z: number }[] = [];
  readonly mesh: THREE.Mesh;
  seen = 0;

  constructor(scene: THREE.Scene) {
    const { N } = Ribbon;
    const cols = ['#e8574a', '#f39a3b', '#f7d548', '#6dbb5a', '#4f97d8', '#8d6bcf'].map((c) => new THREE.Color(c));
    const g = new THREE.BufferGeometry();
    const color = new Float32Array(N * 12 * 4);
    const index: number[] = [];
    for (let i = 0; i < N; i++) for (let c = 0; c < 6; c++) for (const e of [0, 1]) color.set([cols[c].r, cols[c].g, cols[c].b, 0.92 * (1 - i / (N - 1)) ** 0.7], (i * 12 + c * 2 + e) * 4);
    for (let i = 0; i + 1 < N; i++) for (let c = 0; c < 6; c++) { const a = i * 12 + c * 2; index.push(a, a + 1, a + 12, a + 1, a + 13, a + 12); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(color, 4));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** `at`: the dog's tail. `still`: standing on the stone, so lay out a pretend one behind it. */
  draw(at: { x: number; y: number; z: number }, facing: number, size: number, still: boolean, time: number): void {
    const { N } = Ribbon;
    const h = this.pts[0];
    if (still) this.pts = Array.from({ length: N }, (_, i) => ({ x: at.x - Math.sin(facing) * i * 0.1, y: at.y + Math.sin(i * 0.3 - time * 3) * 0.045 * Math.min(1, i / 6), z: at.z - Math.cos(facing) * i * 0.1 }));
    else if (!h || Math.hypot(h.x - at.x, h.z - at.z) > 4) this.pts = Array.from({ length: N }, () => ({ ...at }));
    else if (Math.hypot(h.x - at.x, h.z - at.z) > 0.16) this.pts = [{ ...at }, ...this.pts.slice(0, N - 1)];
    else {
      // Standing still, it catches up with the dog.
      for (let i = N - 1; i > 0; i--) { const [p, q] = [this.pts[i], this.pts[i - 1]]; p.x += (q.x - p.x) * 0.08; p.y += (q.y - p.y) * 0.08; p.z += (q.z - p.z) * 0.08; }
      this.pts[0] = { ...at };
    }
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    // Out on the road it lies back like a carpet, since you see it from behind; on the stone it stands up.
    const [flat, up] = still ? [0.2, 1] : [0.95, 0.3];
    const w = (still ? 0.05 : 0.068) * size;
    this.pts.forEach((p, i) => {
      const [a, b] = [this.pts[Math.max(0, i - 1)], this.pts[Math.min(N - 1, i + 1)]];
      const l = Math.hypot(a.x - b.x, a.z - b.z) || 1;
      const [sx, sz] = l < 0.01 ? [Math.cos(facing), -Math.sin(facing)] : [(a.z - b.z) / l, -(a.x - b.x) / l];
      for (let c = 0; c < 6; c++) for (const e of [0, 1]) {
        const o = (3 - c - e) * w * Math.min(1, (i + 1) / 5);
        pos.setXYZ(i * 12 + c * 2 + e, p.x + sx * o * flat, p.y + o * up, p.z + sz * o * flat);
      }
    });
    pos.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

export class Trails {
  private batches = new Map<Puff, Batch>();
  private ribbons = new Map<string, Ribbon>();
  private run = new Map<string, number>();
  private frame = 0;

  constructor(private scene: THREE.Scene) {}

  /** A dog with a trail, once a frame. `show`: on the stone in the wardrobe, where it does its thing standing still. */
  follow(id: string, kind: string, at: THREE.Vector3, facing: number, speed: number, size: number, show: boolean, ground: number, dt: number, time: number): void {
    const back = { x: at.x - Math.sin(facing) * 0.42 * size, y: at.y + 0.36 * size, z: at.z - Math.cos(facing) * 0.42 * size };
    if (kind === 'rainbow') {
      let r = this.ribbons.get(id);
      if (!r) this.ribbons.set(id, (r = new Ribbon(this.scene)));
      r.seen = this.frame;
      return r.draw(back, facing, size, show, time);
    }
    if (kind in KINDS) this.puff(id, kind as Puff, back, speed, size, show, ground, dt);
  }

  puff(id: string, kind: Puff, at: { x: number; y: number; z: number }, speed: number, size: number, show: boolean, ground: number, dt: number): void {
    // So much for every stretch of ground covered; on show, as if at a trot.
    const key = `${id}|${kind}`;
    const gone = (this.run.get(key) ?? 0) + (show ? 2.2 : speed > 0.8 || kind === 'stink' ? Math.max(kind === 'stink' ? 1.6 : 0, speed) : 0) * dt;
    const every = KINDS[kind].every;
    this.run.set(key, gone % every);
    if (gone < every) return;
    let b = this.batches.get(kind);
    if (!b) this.batches.set(kind, (b = new Batch(kind, this.scene)));
    const wide = show ? 0.9 : 0.15;
    const off = () => (Math.random() - 0.5) * wide;
    b.add(at.x + off(), kind === 'flowers' ? ground : at.y + (show ? Math.random() * 0.4 : 0), at.z + off(), ground, (0.6 + size * 0.5) * (show ? 1 : 1.35));
  }

  tick(dt: number, camera: THREE.Camera): void {
    for (const b of this.batches.values()) b.tick(dt, camera.quaternion);
    for (const [id, r] of this.ribbons) if (r.seen !== this.frame) (r.dispose(), this.ribbons.delete(id));
    this.frame++;
  }
}
