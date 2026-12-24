/**
 * The dog creator: your dog on a stone in the evening light (valley/stand.ts draws that), its name
 * above it, and a rack of pictures below to choose from. Drag the dog to turn it; tap it for a pat.
 * The buttons use the same data-act names as the rest of the panels.
 */
import { BREEDS, BREED_NAMES, BUILDS, COLLARS, DEFAULT_COAT, EYES, VOICES, coatsFor, type Breed } from '../shared/looks';
import type { Look } from '../shared/protocol';
import { portrait, type Shot } from './portraits';

/** Three-quarters on: you see its face and its side. */
const FRONT = 0.6;

/** What everyone says about them. */
const TRAITS: Record<Breed, string> = {
  collie: 'Has already counted the sheep. Twice.',
  keeshond: 'Ninety percent ruff.',
  malinois: 'Did not come with an off switch.',
  shepherd: 'Takes this extremely seriously.',
  poodle: 'Knows exactly how good that looks.',
  golden: 'Would like to be friends with the sheep.',
  corgi: 'Short legs, long opinions.',
  husky: 'Wants to discuss it. Loudly.',
  pug: 'Mostly here for the snacks.',
  chihuahua: 'Fears nothing, and really should.',
  aussie: 'Will herd the children too.',
  heeler: 'Has opinions about ankles.',
  sheepdog: 'Can see fine, thanks.',
  bernese: 'Leans on people. Heavily.',
  labrador: 'Already ate something.',
  beagle: 'Following a smell. Back soon.',
  dachshund: 'Believes the sheep are smaller.',
  dalmatian: 'Has never once been hard to spot.',
  shiba: 'Heard you. Considering it.',
  frenchie: 'Snores with conviction.',
  greyhound: 'Very fast, then a very long nap.',
  chicken: 'Nobody has said anything yet.',
};

const TABS = ['breed', 'coat', 'build', 'eyes', 'collar', 'voice'] as const;
type Tab = (typeof TABS)[number];
const TAB_NAMES: Record<Tab, string> = { breed: 'Breed', coat: 'Coat', build: 'Build', eyes: 'Eyes', collar: 'Collar', voice: 'Bark' };
/** A bark as a picture: deeper is wider and slower. */
const wave = (v: number) => {
  const n = 3 + v + 2;
  const pts = Array.from({ length: 41 }, (_, i) => `${i},${(12 - Math.sin((i / 40) * Math.PI * 2 * n) * 9 * Math.sin((i / 40) * Math.PI)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 40 24" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};

export class Creator {
  /** How far round the dog is turned, and how fast it's still turning. */
  turn = FRONT;
  private spin = 0;
  /** Turning itself to face you (after you pick something, or a surprise). */
  private to: number | null = null;
  /** Counts up each time you pat it. */
  pats = 0;
  private tab: Tab = 'breed';
  private look: Look | null = null;
  private racked = '';
  private root = document.getElementById('creator')!;

  constructor(private random: (l: Look) => void, private fitness: () => string) {
    this.root.innerHTML = `<div class="turn" aria-hidden="true"></div>
      <header><label class="name"><input id="name-input" maxlength="14" aria-label="Your dog's name" autocomplete="off" spellcheck="false" enterkeyhint="done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></label><p></p></header>
      <section class="wardrobe"><div class="tabs" role="tablist">${TABS.map((t) => `<button role="tab" data-tab="${t}">${TAB_NAMES[t]}</button>`).join('')}</div><div class="rack"></div>
      <div class="foot"><button class="surprise" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="8.5" cy="8.5" r="1.6"/><circle cx="15.5" cy="15.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/></g></svg>Surprise me</button><button class="big" data-act="sheet" data-v="">Done</button></div></section>`;
    this.root.querySelector('.tabs')!.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab as Tab | undefined;
      if (t) [this.tab] = [t], this.draw();
    });
    this.root.querySelector('.surprise')!.addEventListener('click', () => this.surprise());
    const name = this.root.querySelector<HTMLInputElement>('#name-input')!;
    name.addEventListener('keydown', (e) => e.key === 'Enter' && name.blur());
    name.addEventListener('input', () => this.fit());
    this.dragging(this.root.querySelector('.turn')!);
  }

  private dragging(el: HTMLElement): void {
    let from: { id: number; x: number; far: number } | null = null;
    el.addEventListener('pointerdown', (e) => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      this.to = null;
      from = { id: e.pointerId, x: e.clientX, far: 0 };
      try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      from.x = e.clientX;
      from.far += Math.abs(dx);
      this.turn += dx * 0.011;
      this.spin = dx * 0.011 * 60;
    });
    const up = (e: PointerEvent) => {
      if (from && e.pointerId === from.id && from.far < 6 && e.type === 'pointerup') this.pats++;
      from = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /** Let it coast after a flick. */
  tick(dt: number): void {
    if (this.to !== null) {
      this.turn += (this.to - this.turn) * (1 - Math.exp(-dt * 4.5));
      if (Math.abs(this.to - this.turn) < 0.01) this.to = null;
      return;
    }
    this.turn += this.spin * dt * 0.35;
    this.spin *= Math.exp(-dt * 4);
  }

  private surprise(): void {
    if (!this.look) return;
    const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
    const breed = pick(BREEDS);
    this.random({ ...this.look, breed, coat: Math.random() < 0.35 ? DEFAULT_COAT[breed] : pick(coatsFor(breed)).id, eyes: pick(EYES).id, collar: pick(COLLARS), build: pick([-1, 0, 0, 0, 1, 2, -2]) });
    this.face(1);
  }

  /** Turn to three-quarters on, the short way round, plus any whole extra turns for show. */
  private face(turns = 0): void {
    const full = Math.PI * 2;
    this.to = FRONT + Math.round((this.turn - FRONT) / full) * full + turns * full;
    this.spin = 0;
  }

  /** Show it (with this look), or put it away (null). */
  show(look: Look | null): void {
    this.root.hidden = !look;
    if (!look) return void (this.look = null);
    const was = this.look;
    const fresh = !was;
    this.look = look;
    if (!was) {
      this.turn = FRONT - 2.4;
      this.face();
    } else if (this.to === null && was.name === look.name && Math.cos(this.turn) < 0.25) this.face();
    this.draw(fresh);
  }

  private fit(): void {
    const name = this.root.querySelector<HTMLInputElement>('#name-input')!;
    name.style.width = `${Math.max(3, name.value.length + 0.6)}ch`;
  }

  private draw(fresh = false): void {
    const l = this.look!;
    const name = this.root.querySelector<HTMLInputElement>('#name-input')!;
    if (document.activeElement !== name && name.value !== l.name) name.value = l.name;
    this.fit();
    this.root.querySelector('header p')!.innerHTML = `<b>${BREED_NAMES[l.breed]}.</b> ${TRAITS[l.breed]}${this.fitness()}`;
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-tab]')) {
      b.setAttribute('aria-selected', String(b.dataset.tab === this.tab));
      if (b.dataset.tab === 'voice') b.textContent = l.breed === 'chicken' ? 'Bawk' : 'Bark';
    }
    const { items, key } = this.items(l);
    const rack = this.root.querySelector<HTMLElement>('.rack')!;
    if (key !== this.racked) {
      this.racked = key;
      rack.dataset.tab = this.tab;
      rack.innerHTML = items.map((i) => `<button class="card" data-act="${this.tab}" data-v="${i.v}" aria-label="${i.name}">${i.pic ?? '<canvas width="8" height="8"></canvas>'}<span>${i.label ?? i.name}</span></button>`).join('');
      rack.querySelectorAll('canvas').forEach((c, i) => items[i].look && portrait(c, items[i].look!, items[i].shot!));
      fresh = true;
    }
    rack.querySelectorAll<HTMLElement>('.card').forEach((c, i) => c.setAttribute('aria-pressed', String(items[i].on)));
    if (fresh) {
      const on = rack.querySelector<HTMLElement>('[aria-pressed="true"]');
      rack.scrollLeft = on ? on.offsetLeft - rack.clientWidth / 2 + on.offsetWidth / 2 : 0;
    }
  }

  private items(l: Look): { key: string; items: { v: string; name: string; label?: string; on: boolean; look?: Look; shot?: Shot; pic?: string }[] } {
    const plain = (breed: Breed): Look => ({ name: '', breed, coat: DEFAULT_COAT[breed], collar: l.collar, eyes: l.eyes ?? 'brown' });
    const coat = coatsFor(l.breed);
    switch (this.tab) {
      case 'breed':
        return { key: `breed|${l.eyes}|${l.collar}`, items: BREEDS.map((b) => ({ v: b, name: BREED_NAMES[b], on: b === l.breed, look: plain(b), shot: 'head' as const })) };
      case 'coat':
        return { key: `coat|${l.breed}|${l.eyes}|${l.collar}`, items: coat.map((c) => ({ v: c.id, name: c.name, on: c.id === l.coat, look: { ...plain(l.breed), coat: c.id }, shot: 'body' as const })) };
      case 'build':
        return { key: `build|${l.breed}|${l.coat}|${l.eyes}|${l.collar}`, items: BUILDS.map((b) => ({ v: String(b.v), name: b.name, on: b.v === (l.build ?? 0), look: { ...l, build: b.v }, shot: 'body' as const })) };
      case 'eyes':
        return { key: `eyes|${l.breed}|${l.coat}|${l.collar}`, items: EYES.map((e) => ({ v: e.id, name: e.name, on: e.id === l.eyes, look: { ...plain(l.breed), coat: l.coat, eyes: e.id }, shot: 'face' as const })) };
      case 'collar':
        return { key: 'collar', items: COLLARS.map((c, i) => ({ v: c, name: `Collar ${i + 1}`, label: '', on: c === l.collar, pic: `<i class="strap" style="--c:${c}"></i>` })) };
      case 'voice': {
        const auto = l.voice === undefined || l.voice === null;
        return { key: 'voice', items: [{ v: 'auto', name: 'Natural', on: auto, pic: wave(0.5) }, ...VOICES.map((o) => ({ v: String(o.v), name: o.name, on: !auto && o.v === l.voice, pic: wave(o.v) }))] };
      }
    }
  }
}
