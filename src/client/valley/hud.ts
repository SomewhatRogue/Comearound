/**
 * The drive's own bits of HUD: who's who, the name of each place as the flock reaches it,
 * pointers to sheep you can't see, and the roll call at the end. DOM over the canvas.
 */
import * as THREE from 'three';
import type { FieldDef } from '../../shared/field';
import type { PublicView } from '../../shared/protocol';
import { CAST, MOOD, castOf } from '../../shared/valley';

const $ = (id: string) => document.getElementById(id)!;

/** Who's who, for the menu. */
export function castList(): string {
  return `<ul class="cast">${CAST.map((c) => `<li class="c-${c.habit}"><i></i><b>${c.name}</b><span>${c.line}</span></li>`).join('')}</ul>`;
}

const NOTES: Record<string, (n: number) => string> = {
  leader: (n) => (n === 0 ? 'At the front all day. Naturally.' : `Pushed past everyone ${times(n)}.`),
  bolter: (n) => (n === 0 ? 'Kept her nerve all day. Nobody believes it.' : `Fled in terror ${times(n)}. Of what, nobody knows.`),
  greedy: (n) => (n < 1 ? 'Walked past the turnips. A first.' : `${n} seconds in the turnips. No regrets.`),
  loner: (n) => (n === 0 ? 'Stayed with the flock. Suspicious.' : `Tried to leave ${times(n)}.`),
  lamb: (n) => (n < 2 ? 'Never left your side.' : `Lost you and found you again ${times(n - 1)}.`),
};
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const ORD = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

export function rollHtml(roll: { id: number; order: number; count: number }[] | undefined): string {
  if (!roll?.length) return '';
  return `<ul class="cast roll">${roll.map((r, i) => {
    const c = castOf(r.id)!;
    return `<li class="c-${c.habit} ${r.order ? '' : 'out'}" style="--d:${0.3 + i * 0.3}s"><i></i><b>${c.name}</b><em>${r.order ? `home ${ORD(r.order)}` : 'still out there'}</em><span>${NOTES[c.habit](r.count)}</span></li>`;
  }).join('')}</ul>`;
}

export class DriveHud {
  private stage = -1;
  private run = '';
  private chips: HTMLElement[] = [];
  private at = 0;
  private v = new THREE.Vector3();
  /** The place the flock has reached, for the top bar. */
  place = '';

  constructor() {
    // Below, left and right for sheep; the last one for a fox.
    for (let i = 0; i < 4; i++) {
      const el = document.createElement('div');
      el.className = i < 3 ? 'stray' : 'stray fox';
      el.hidden = true;
      $('hud').appendChild(el);
      this.chips.push(el);
    }
  }

  update(pub: PublicView, f: FieldDef | null, sheepAt: (id: number) => THREE.Vector3 | undefined, camera: THREE.Camera, now: number): void {
    const d = f?.drive;
    const playing = !!d && pub.phase === 'playing';
    if (!d || !playing) {
      for (const c of this.chips) c.hidden = true;
      if (pub.phase === 'intro' || pub.phase === 'lobby') this.stage = -1;
      this.place = d ? d.stages[Math.max(0, this.stage)].name : '';
      if (!d || pub.phase === 'intro' || pub.phase === 'lobby') $('place').hidden = true;
      return;
    }
    // Where most of the flock is.
    const zs = pub.sheep.filter((s) => !s.lost).map((s) => s.z).sort((a, b) => a - b);
    const mid = zs[Math.floor(zs.length * 0.4)] ?? 0;
    let i = d.stages.findIndex((s) => mid > s.z) - 1;
    if (i < 0) i = mid > d.stages[1].z ? 0 : d.stages.length - 1;
    const run = `${pub.fieldIdx}`;
    if (i > this.stage || run !== this.run) {
      this.stage = i;
      this.run = run;
      const el = $('place');
      el.hidden = false;
      el.innerHTML = `<h2>${d.stages[i].name}</h2><p>${d.stages[i].tip}</p>`;
      el.classList.remove('play');
      void el.offsetWidth;
      el.classList.add('play');
    }
    this.place = d.stages[Math.max(0, this.stage)].name;
    if (now - this.at < 140) return;
    this.at = now;
    this.strays(pub, sheepAt, camera);
    this.fox(pub, camera);
  }

  /** A fox after somebody, off the screen: which way to run. */
  private fox(pub: PublicView, camera: THREE.Camera): void {
    const el = this.chips[3];
    const f = pub.foxes?.find((q) => q.mood === 'drag') ?? pub.foxes?.find((q) => q.mood === 'dash') ?? pub.foxes?.find((q) => q.mood === 'stalk');
    this.v.set(f?.x ?? 0, 0, f?.z ?? 0).applyMatrix4(camera.matrixWorldInverse);
    const behind = this.v.z > -0.5;
    this.v.applyMatrix4((camera as THREE.PerspectiveCamera).projectionMatrix);
    const [x, y] = behind ? [Math.sign((f?.x ?? 0) - camera.position.x) * 0.5, -2] : [this.v.x, this.v.y];
    el.hidden = !f || (Math.abs(x) < 0.98 && y > -0.98 && y < 0.9);
    if (el.hidden) return;
    const [W, H] = [innerWidth, innerHeight];
    const way = y < -0.98 ? '\u25BC' : y > 0.9 ? '\u25B2' : x < 0 ? '\u25C0' : '\u25B6';
    const got = f!.mood === 'drag' ? castOf(pub.sheep.find((s) => s.mood === MOOD.carried)?.id ?? -1)?.name : '';
    const t = `${way} ${f!.mood === 'drag' ? `Fox has ${got || 'a sheep'}!` : 'Fox!'}`;
    if (el.textContent !== t) el.textContent = t;
    // Against the edge it's past, whole; clear of a sheep's pointer on the same side.
    const side = way === '\u25C0' ? 1 : way === '\u25B6' ? 2 : 0;
    const near = side ? this.chips[side] : null;
    let top = Math.max(150, Math.min(H - (document.body.classList.contains('touch') ? 190 : 100), (0.5 - Math.max(-1, Math.min(1, y)) * 0.5) * H));
    if (near && !near.hidden && Math.abs(parseFloat(near.style.top) - top) < 38) top = parseFloat(near.style.top) - 38;
    el.style.top = `${top}px`;
    el.style.left = side === 1 ? '8px' : side === 2 ? `${W - 8}px`   : `${Math.max(100, Math.min(W - (y < -0.98 && document.body.classList.contains('touch') ? (W > H ? 300 : 210) : 100), (0.5 + Math.max(-1, Math.min(1, x)) * 0.5) * W))}px`;
    el.style.translate = `${side === 1 ? 0 : side === 2 ? -100 : -50}% -50%`;
  }

  /** Sheep off the screen: a pointer at the edge, by name if we know them. */
  private strays(pub: PublicView, sheepAt: (id: number) => THREE.Vector3 | undefined, camera: THREE.Camera): void {
    const [W, H] = [innerWidth, innerHeight];
    const sides: { names: string[]; n: number; x: number; y: number }[] = [0, 1, 2].map(() => ({ names: [], n: 0, x: 0, y: 0 }));
    for (const s of pub.sheep) {
      // One waiting to be found only calls out once somebody's close.
      if (s.penned || s.lost || (s.mood === MOOD.waiting && Math.hypot(s.x - camera.position.x, s.z - camera.position.z) > 26)) continue;
      const p = sheepAt(s.id);
      if (!p) continue;
      this.v.copy(p).applyMatrix4(camera.matrixWorldInverse);
      const behind = this.v.z > -0.5;
      this.v.applyMatrix4((camera as THREE.PerspectiveCamera).projectionMatrix);
      const [x, y] = behind ? [Math.sign(p.x - camera.position.x) * 0.3, -2] : [this.v.x, this.v.y];
      if (Math.abs(x) < 1.02 && y > -1.02) continue;
      // Below the screen, or off to the left or right.
      const side = y < -1.02 ? 0 : x < 0 ? 1 : 2;
      const q = sides[side];
      const who = castOf(s.id);
      if (who) q.names.push(s.mood === MOOD.waiting ? 'baa?' : who.name);
      q.n++;
      q.x += Math.max(-1, Math.min(1, x));
      q.y += Math.max(-1, Math.min(1, y));
    }
    const touch = document.body.classList.contains('touch');
    sides.forEach((q, i) => {
      const el = this.chips[i];
      el.hidden = !q.n;
      if (!q.n) return;
      const rest = q.n - Math.min(2, q.names.length);
      const text = [...q.names.slice(0, 2), ...(rest > 0 ? [`${q.names.length ? '+' : ''}${rest}${q.names.length ? '' : ' sheep'}`] : [])].join(', ');
      const t = `${i === 1 ? '\u25C0 ' : ''}${text}${i === 2 ? ' \u25B6' : ''}${i === 0 ? ' \u25BC' : ''}`;
      if (el.textContent !== t) el.textContent = t;
      const y = i === 0 ? H - (touch ? 150 : 62) : (0.5 - (q.y / q.n) * 0.5) * H;
      const x = i === 0 ? (0.5 + (q.x / q.n) * 0.5) * W : i === 1 ? 10 : W - 10;
      // Clear of the Sprint and Sneak buttons on a phone.
      el.style.left = `${Math.max(90, Math.min(W - (touch && i === 0 ? (W > H ? 300 : 210) : 90), x))}px`;
      if (i === 1) el.style.left = '8px';
      if (i === 2) el.style.left = `${W - 8}px`;
      el.style.translate = i === 0 ? '-50% 0' : i === 1 ? '0 -50%' : '-100% -50%';
      el.style.top = `${Math.max(120, Math.min(H - 60, y))}px`;
    });
  }
}
