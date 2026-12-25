/**
 * Learn by doing: one short tip at a time during your first runs, pointing at the button it's about,
 * gone for good once you've done the thing. Sneak first (it's what herding is), then lying down, then
 * sprint, then bark. The menu can bring them back.
 */
import type { PublicView } from '../shared/protocol';
import { isTouch } from './input';

type Step = 'sneak' | 'lie' | 'sprint' | 'bark' | 'treat';
const ORDER: Step[] = ['sneak', 'lie', 'sprint', 'bark'];
/** Not a lesson, just the first time you're holding one. */
const ALL: Step[] = [...ORDER, 'treat'];
const BUTTON: Record<Step, string> = { sneak: '.sneak', lie: '.sneak', sprint: '.run', bark: '.bark', treat: '.treat' };
const KEY = 'cb-coach';
const key = (k: string) => `<kbd>${k}</kbd>`;

const say = (s: Step, touch: boolean): string => ({
  sneak: `Sheep bolt from a running dog. ${touch ? 'Tap <b>Sneak</b>' : `Hold ${key('Space')}`} and creep up behind them: they walk on calmly.`,
  lie: `Now stop moving${touch ? '' : ' (keep holding)'}. You <b>lie down</b>, and the sheep near you settle and stay.`,
  sprint: `${touch ? 'Hold <b>Sprint</b>' : `Hold ${key('Shift')}`} to race round behind them. Run out of puff and you have to get your breath back.`,
  bark: `${touch ? '<b>Bark</b>' : key('E')} makes them run. Good for one that won't budge, bad for a calm flock.`,
  treat: `You've got a treat. ${touch ? 'Tap its button' : `Press ${key('F')}`} when you need it.`,
}[s]);
const WELL: Record<Step, string> = {
  sneak: 'Lovely. That pale cone is your stare: they walk away from it.',
  lie: 'Good dog. Everyone in the green ring is settling down.',
  sprint: 'Fast! The more you sprint, the fitter your dog gets.',
  bark: 'That got them moving.',
  treat: 'Good dog.',
};

export class Coach {
  private done: Set<Step>;
  private held = 0;
  private shown: Step | null = null;
  private since = 0;
  private rest = 0;
  private praise = 0;
  private barks = -1;
  private used = 0;
  private el = document.getElementById('coach')!;

  constructor() {
    let v = '';
    try { v = localStorage.getItem(KEY) ?? ''; } catch { /* private mode: shown each visit */ }
    this.done = new Set(v.split(',').filter((s) => ALL.includes(s as Step)) as Step[]);
  }

  again(): void {
    this.done.clear();
    this.save();
  }

  private save(): void {
    try { localStorage.setItem(KEY, [...this.done].join(',')); } catch { /* private mode */ }
  }

  private show(html: string, s: Step | null, well = false): void {
    this.shown = s;
    this.el.hidden = !html;
    this.el.innerHTML = html;
    this.el.classList.toggle('well', well);
    this.el.dataset.at = s ? BUTTON[s].slice(1) : '';
    document.querySelectorAll('#touch .buttons button').forEach((b) => b.classList.toggle('hint', !!s && !well && b.matches(BUTTON[s])));
  }

  /** Put it away, and say nothing for this many seconds. */
  private hide(rest: number): void {
    this.show('', null);
    this.rest = rest;
  }

  update(pub: PublicView, you: string, dt: number): void {
    const me = pub.dogs.find((d) => d.id === you);
    if (!me || me.spectator || pub.phase !== 'playing') {
      if (!this.el.hidden) this.show('', null);
      this.barks = -1;
      return;
    }
    const holding = !!me.trick && !this.done.has('treat');
    if (this.praise <= 0 && !holding && ORDER.every((s) => this.done.has(s))) return void (this.el.hidden || this.show('', null));
    const loose = pub.sheep.filter((s) => !s.penned && !s.lost);
    const near = Math.min(...loose.map((s) => Math.hypot(s.x - me.x, s.z - me.z)));
    const barked = this.barks >= 0 && me.barks > this.barks;
    this.barks = me.barks;
    const doing: Record<Step, boolean> = {
      sneak: me.posture === 'crouch' && !me.down && !me.cower && near < 9,
      lie: me.down && near < 12,
      sprint: me.posture === 'sprint',
      bark: barked,
      treat: me.used > this.used,
    };
    this.used = me.used;
    if (this.praise > 0) {
      if ((this.praise -= dt) <= 0) this.hide(2);
      return;
    }
    // Did the thing being taught (or, for the last two, did it unprompted): that one's learned.
    const now = this.shown ?? (holding ? 'treat' : ORDER.find((s) => !this.done.has(s))!);
    this.held = doing[now] ? this.held + dt : 0;
    if (this.held > (now === 'bark' || now === 'treat' ? 0 : now === 'sprint' ? 0.6 : 0.9) || (now === 'bark' && barked) || (now === 'treat' && doing.treat)) {
      this.done.add(now);
      this.save();
      this.held = 0;
      this.show(WELL[now], now, true);
      this.praise = 3.6;
      return;
    }
    if (this.shown) {
      // Not now, then: come back to it later rather than sitting on the screen.
      if ((this.since += dt) > 14) this.hide(20);
      return;
    }
    if ((this.rest -= dt) > 0) return;
    const ready = { sneak: near < 11, lie: me.posture === 'crouch' && near < 12, sprint: true, bark: near < 7, treat: true }[now];
    // The name of the place is up: wait for it to go.
    if (!ready || document.getElementById('place')!.getAnimations().some((q) => q.playState === 'running')) return;
    this.since = 0;
    this.show(say(now, isTouch || document.body.classList.contains('touch')), now);
  }
}
