/**
 * The minimap: the whole field from above, small, in a corner. Sheep as dots (white, black, or team
 * colours), goats in brown, dogs in their collar colours, you with a ring. Water, mud, pens and
 * the broken fence drawn in. Redrawn a few times a second.
 */
import { gateOf, penWalls, type FieldDef } from '../shared/field';
import type { PublicView } from '../shared/protocol';
import { MOOD, edgeSegs, gateSeg, type Land } from '../shared/valley';
import { TEAM_COLORS } from './scene';

/** Hillside, and the way through. */
const TONES: Record<Land, [string, string]> = { green: ['#6f9450', '#b4cf83'], harvest: ['#b08a42', '#e3c878'], moor: ['#6f5a70', '#a98fa8'], snow: ['#a9bccb', '#e6edf3'] };

export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private at = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  draw(pub: PublicView, f: FieldDef, you: string, now: number): void {
    const show = pub.phase === 'playing' || pub.phase === 'intro';
    this.canvas.hidden = !show;
    if (!show || now - this.at < 120) return;
    this.at = now;
    const keen = !!pub.dogs.find((d) => d.id === you)?.perks.includes('nose');
    // Smaller on a short screen (a phone held sideways) so it doesn't take a third of the height.
    const W0 = innerHeight < 500 && innerWidth > innerHeight ? 104 : 150;
    // The valley is long and thin: fit its height instead.
    const tall = Math.min(innerWidth < 560 ? 168 : 230, innerHeight * 0.3);
    const scale = f.drive ? tall / f.d : W0 / f.w;
    const W = f.drive ? Math.round(f.w * scale) : W0;
    const H = Math.round(f.d * scale);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== W * dpr || this.canvas.height !== H * dpr) {
      [this.canvas.width, this.canvas.height] = [W * dpr, H * dpr];
      this.canvas.style.width = `${W}px`;
      this.canvas.style.height = `${H}px`;
      // Your powerups line up beside it (hud.ts).
      for (const [k, v] of [['w', W], ['h', H]] as const) document.body.style.setProperty(`--map-${k}`, `${v}px`);
    }
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (x: number) => (x + f.w / 2) * scale;
    const Z = (z: number) => (z + f.d / 2) * scale;
    c.fillStyle = '#8fb565';
    c.fillRect(0, 0, W, H);
    if (f.drive) {
      // The way through, lighter than the hillsides.
      const [hill, way] = TONES[f.drive.land];
      c.fillStyle = hill;
      c.fillRect(0, 0, W, H);
      const n = f.drive.left.length;
      c.fillStyle = way;
      c.beginPath();
      f.drive.left.forEach(([z, x], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))));
      for (const [z, x] of [...f.drive.right].reverse()) c.lineTo(X(x), Z(z));
      c.fill();
      c.strokeStyle = '#8d8570';
      c.lineWidth = 1;
      edgeSegs(f.drive).slice(0, n * 2).forEach((q) => { c.beginPath(); c.moveTo(X(q.ax), Z(q.az)); c.lineTo(X(q.bx), Z(q.bz)); c.stroke(); });
      const line = (q: { ax: number; az: number; bx: number; bz: number }) => { c.beginPath(); c.moveTo(X(q.ax), Z(q.az)); c.lineTo(X(q.bx), Z(q.bz)); c.stroke(); };
      f.drive.walls?.forEach(line);
      const g = f.drive.gate;
      if (g && pub.shut) {
        c.strokeStyle = '#c2463b';
        c.lineWidth = 2.4;
        line(gateSeg(g));
        // The bell, winking.
        c.fillStyle = Math.floor(now / 400) % 2 ? '#ffd23f' : '#fff6d0';
        c.strokeStyle = '#5a4030';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(X(g.bell.x), Z(g.bell.z), 2.8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.fillStyle = f.drive.land === 'snow' ? '#7d7f86' : '#b9b2a2';
      for (const r of f.drive.roads) c.fillRect(0, Z(r.z) - 1, W, 2.4);
      c.fillStyle = '#c8372d';
      for (const t of pub.traffic ?? []) c.fillRect(X(t.x) - 2, Z(t.z) - 1.8, t.kind === 'van' ? 6 : 4, 4);
    }
    // Water and mud.
    c.lineCap = 'round';
    for (const s of f.streams ?? []) {
      c.strokeStyle = '#5aa2c8';
      c.lineWidth = s.w * scale;
      c.beginPath();
      s.pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))));
      c.stroke();
      c.strokeStyle = '#b08a5a';
      c.lineWidth = s.w * scale * 0.9;
      for (const b of s.bridges) {
        if (b.ford) {
          c.strokeStyle = '#a9d3e6';
          c.lineWidth = s.w * scale;
          c.beginPath();
          c.moveTo(X(b.x - b.w / 2), Z(b.z));
          c.lineTo(X(b.x + b.w / 2), Z(b.z));
          c.stroke();
          continue;
        }
        c.beginPath();
        c.arc(X(b.x), Z(b.z), (b.w / 2) * scale, 0, Math.PI * 2);
        c.fillStyle = '#b08a5a';
        c.fill();
      }
    }
    for (const o of f.obstacles) {
      c.fillStyle = o.kind === 'pond' ? '#5aa2c8' : o.kind === 'bramble' ? '#3f5e2c' : o.kind === 'tree' ? '#557f3e' : o.kind === 'windmill' ? '#f1e7d0' : '#a39d90';
      c.beginPath();
      c.arc(X(o.x), Z(o.z), Math.max(1.5, o.r * scale), 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#6e5236';
    for (const m of f.mud ?? []) {
      c.beginPath();
      c.arc(X(m.x), Z(m.z), m.r * scale, 0, Math.PI * 2);
      c.fill();
    }
    // Pens: floor, fence, and the gate marked.
    for (const p of f.pens) {
      c.fillStyle = p.team === null ? '#cdb489' : f.sort ? (p.team ? '#3d3634' : '#fffaf0') : TEAM_COLORS[p.team];
      c.globalAlpha = p.team === null || f.sort ? 0.9 : 0.55;
      c.fillRect(X(p.x - p.w / 2), Z(p.z - p.d / 2), p.w * scale, p.d * scale);
      c.globalAlpha = 1;
      c.strokeStyle = '#5a4030';
      c.lineWidth = 1.5;
      for (const w of penWalls(p)) {
        c.beginPath();
        c.moveTo(X(w.ax), Z(w.az));
        c.lineTo(X(w.bx), Z(w.bz));
        c.stroke();
      }
      const g = gateOf(p);
      c.fillStyle = '#f2c84b';
      c.beginPath();
      c.arc(X(g.x + g.ox * 0.6), Z(g.z + g.oz * 0.6), 2, 0, Math.PI * 2);
      c.fill();
    }
    // The broken fence.
    c.strokeStyle = '#c2463b';
    c.lineWidth = 3;
    for (const gap of f.gaps ?? []) {
      c.beginPath();
      if (gap.side === 'n' || gap.side === 's') {
        const z = gap.side === 'n' ? 1.5 : H - 1.5;
        c.moveTo(X(gap.at - gap.w / 2), z);
        c.lineTo(X(gap.at + gap.w / 2), z);
      } else {
        const x = gap.side === 'w' ? 1.5 : W - 1.5;
        c.moveTo(x, Z(gap.at - gap.w / 2));
        c.lineTo(x, Z(gap.at + gap.w / 2));
      }
      c.stroke();
    }
    // Sheep, goats, dogs.
    // In mist the map only knows what you can see.
    const me = pub.dogs.find((d) => d.id === you);
    const hid = (o: { x: number; z: number }) => pub.weather.kind === 'mist' && !!me && Math.hypot(o.x - me.x, o.z - me.z) > 20;
    for (const s of pub.sheep) {
      if (s.lost || hid(s)) continue;
      // Somebody waiting to be found.
      if (s.mood === MOOD.waiting) {
        c.fillStyle = '#f2c84b';
        c.strokeStyle = '#5a4030';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(X(s.x), Z(s.z), 3, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        continue;
      }
      c.fillStyle = f.sort ? (s.team ? '#2b2624' : '#ffffff') : s.team !== null && pub.mode === 'versus' ? TEAM_COLORS[s.team] : '#ffffff';
      c.beginPath();
      c.arc(X(s.x), Z(s.z), 2, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#8a5a34';
    for (const g of pub.goats) {
      c.beginPath();
      c.arc(X(g.x), Z(g.z), 2.6, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#e2571f';
    for (const q of pub.foxes ?? []) {
      // Lying low: only a keen nose knows.
      if (q.mood === 'hide' && !keen) continue;
      if (q.mood !== 'hide' && hid(q)) continue;
      c.globalAlpha = q.mood === 'hide' ? 0.75 : 1;
      c.beginPath();
      c.moveTo(X(q.x), Z(q.z) - 3.6);
      c.lineTo(X(q.x) + 3.4, Z(q.z) + 2.6);
      c.lineTo(X(q.x) - 3.4, Z(q.z) + 2.6);
      c.fill();
    }
    c.globalAlpha = 1;
    // The picnic: a little red and white square.
    const b = pub.basket ? f.drive?.basket : undefined;
    if (b) {
      c.fillStyle = '#d8443c';
      c.strokeStyle = '#fff6e4';
      c.lineWidth = 1.4;
      c.fillRect(X(b.x) - 3, Z(b.z) - 3, 6, 6);
      c.strokeRect(X(b.x) - 3, Z(b.z) - 3, 6, 6);
    }
    for (const d of pub.dogs) {
      if (d.spectator) continue;
      c.fillStyle = d.look.collar;
      c.strokeStyle = d.id === you ? '#f2c84b' : '#2b2a22';
      c.lineWidth = d.id === you ? 2 : 1;
      c.beginPath();
      c.arc(X(d.x), Z(d.z), d.id === you ? 3.6 : 2.8, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.strokeStyle = '#5a4030';
    c.lineWidth = 2;
    c.strokeRect(1, 1, W - 2, H - 2);
  }
}
