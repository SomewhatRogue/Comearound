/**
 * Your puff: the ring round the Sprint button on a phone, the bar at the bottom on a computer. A
 * fitter dog's extra stamina shows as a second ring outside the first (or a longer bar). Also keeps
 * count of the metres you've sprinted, which is what makes your dog fitter.
 */
import { MAX_FIT, levelAt, metresFor } from '../shared/fitness';
import type { PrivateView } from '../shared/protocol';
import { DOG } from '../shared/tuning';

const KEY = 'cb-sprinted';
const read = (): number => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };

export class Fitness {
  metres = read();
  private unsaved = 0;
  onLevel: (level: number) => void = () => {};

  get level(): number {
    return levelAt(this.metres);
  }

  ran(m: number): void {
    // Snapped back by the room, or moved to a new field: not running.
    if (!(m > 0) || m > 1) return;
    const before = this.level;
    this.metres += m;
    this.unsaved += m;
    if (this.level > before) this.onLevel(this.level);
    else if (this.unsaved < 12) return;
    this.unsaved = 0;
    try { localStorage.setItem(KEY, String(Math.round(this.metres))); } catch { /* private mode: this visit only */ }
  }

  /** For the My dog page. */
  html(): string {
    const n = this.level;
    const next = n < MAX_FIT ? `Sprint ${Math.max(1, Math.ceil(metresFor(n + 1) - this.metres))} m more to get fitter` : 'As fit as a dog gets';
    return `<span class="fit"><b>Stamina</b><i>${Array.from({ length: MAX_FIT }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i>${next}</span>`;
  }
}

/** Round the button: r is in the ring's own 100-wide box. */
const R = [41, 48];
const LEN = R.map((r) => 2 * Math.PI * r);
export const RING = `<svg class="puff" width="100" height="100" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)">${R.map((r, i) => `<circle class="track t${i}" cx="50" cy="50" r="${r}"/><circle class="fill f${i}" cx="50" cy="50" r="${r}"/>`).join('')}</g></svg>`;

const $ = (id: string) => document.getElementById(id)!;
export function drawStamina(me: PrivateView): void {
  const extra = me.staminaMax - DOG.staminaMax;
  const low = me.winded || me.stamina < 25;
  $('stamina').style.width = `${Math.round(me.staminaMax * 1.6)}px`;
  $('stamina-fill').style.width = `${(me.stamina / me.staminaMax) * 100}%`;
  $('dogbar').classList.toggle('low', low);
  $('dogbar').classList.toggle('winded', me.winded);
  const run = document.querySelector<HTMLElement>('#touch .run');
  // No ring until the first touch turns the buttons on (input.ts): a computer has the bar.
  if (!run?.querySelector('.puff')) return;
  run.classList.toggle('low', low);
  run.classList.toggle('winded', me.winded);
  run.querySelector('b')!.textContent = me.winded ? 'PUFFED' : 'SPRINT';
  // The outer ring (the extra) empties first, then the main one.
  const part = [Math.min(1, me.stamina / DOG.staminaMax), extra ? Math.max(0, me.stamina - DOG.staminaMax) / 100 : 0];
  const track = [1, extra / 100];
  for (const i of [0, 1]) {
    for (const [c, share] of [[`.f${i}`, part[i]], [`.t${i}`, track[i]]] as const) {
      const s = run.querySelector<SVGElement>(c)!.style;
      s.strokeDasharray = `${share * LEN[i]} 999`;
      // The extra sits over the top, the same either side, so the button never looks lopsided.
      if (i) s.transform = `rotate(${-share * 180}deg)`;
      // A round-ended line of no length still draws a dot.
      s.opacity = share > 0.005 ? '1' : '0';
    }
  }
}
