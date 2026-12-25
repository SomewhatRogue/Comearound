/**
 * The dog creator: your dog on a stone in the evening light (valley/stand.ts draws that), its name
 * above it, and a rack of pictures below to choose from. Drag the dog to turn it; tap it for a pat.
 * The buttons use the same data-act names as the rest of the panels. Its other page is the wardrobe:
 * tap anything to try it on, and buy it (or not) from there.
 */
import { BREEDS, BREED_NAMES, BUILDS, COLLARS, DEFAULT_COAT, EYES, VOICES, coatsFor, type Breed } from '../shared/looks';
import type { Look } from '../shared/protocol';
import { SLOTS, SLOT_NAMES, inSlot, itemOf, type Item, type Slot, type Wear } from '../shared/wardrobe';
import type { Bones } from './bones';
import { boneIcon, lockIcon, noneIcon, trailIcon } from './icons';
import { portrait, type Shot } from './portraits';
import { sfx } from './sfx';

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
  private page: 'dog' | 'wear' = 'dog';
  private slot: Slot = 'hat';
  /** Something it's trying on that isn't yours yet. */
  private trying: Item | null = null;
  private look: Look | null = null;
  private racked = '';
  private root = document.getElementById('creator')!;

  /** They've found the wardrobe. */
  onWardrobe = () => {};

  constructor(private random: (l: Look) => void, private fitness: () => string, private bones: Bones) {
    this.root.innerHTML = `<div class="turn" aria-hidden="true"></div>
      <header><label class="name"><input id="name-input" maxlength="14" aria-label="Your dog's name" autocomplete="off" spellcheck="false" enterkeyhint="done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></label><p></p></header>
      <section class="wardrobe"><div class="pages"><button data-page="dog">My dog</button><button data-page="wear">Wardrobe</button><span class="purse"></span></div>
      <div class="tabs" role="tablist"></div><div class="rack"></div><div class="foot"></div></section>`;
    this.root.querySelector('.pages')!.addEventListener('click', (e) => {
      const p = (e.target as HTMLElement).closest<HTMLElement>('[data-page]')?.dataset.page as 'dog' | 'wear' | undefined;
      if (!p || p === this.page) return;
      sfx.click();
      this.turnTo(p);
    });
    this.root.querySelector('.tabs')!.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab;
      if (!t) return;
      this.trying = null;
      if (this.page === 'dog') this.tab = t as Tab;
      else this.slot = t as Slot;
      this.draw();
    });
    this.root.querySelector('.foot')!.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.surprise')) this.surprise();
    });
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

  turnTo(page: 'dog' | 'wear'): void {
    [this.page, this.trying] = [page, null];
    if (page === 'wear') this.onWardrobe();
    this.draw(true);
  }

  /** How the dog on the stone should look: your dog, and whatever it's trying on. */
  wearing(look: Look): Look {
    return this.trying ? { ...look, wear: { ...look.wear, [this.trying.slot]: this.trying.id } } : look;
  }

  /** A card in the wardrobe: `hat:straw`, or `hat:` for nothing. */
  pick(v: string): void {
    if (!this.look) return;
    const [slot, id] = v.split(':') as [Slot, string];
    if (id && !this.bones.has(id)) this.trying = this.trying?.id === id ? null : itemOf(id)!;
    else {
      this.trying = null;
      this.dress({ ...this.look.wear, [slot]: this.look.wear?.[slot] === id ? undefined : id || undefined });
    }
    if (Math.cos(this.turn - FRONT) < 0.3) this.face();
    this.draw();
  }

  buy(): void {
    const i = this.trying;
    if (!i || !this.look || !this.bones.buy(i.id)) return;
    sfx.treat();
    this.trying = null;
    this.pats++;
    this.face(1);
    this.dress({ ...this.look.wear, [i.slot]: i.id });
    this.draw();
  }

  putBack(): void {
    this.trying = null;
    this.draw();
  }

  private dress(w: Wear): void {
    const wear = Object.fromEntries(Object.entries(w).filter(([, id]) => id)) as Wear;
    this.random({ ...this.look!, wear });
  }

  private surprise(): void {
    if (!this.look) return;
    const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
    if (this.page === 'wear') {
      this.trying = null;
      const mine = this.bones.all();
      this.dress(Object.fromEntries(SLOTS.map((s) => [s, Math.random() < 0.7 ? pick(mine.filter((i) => i.slot === s))?.id : undefined])));
      return this.face(1);
    }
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
    if (!look) return void ([this.look, this.trying, this.page] = [null, null, 'dog']);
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
    const wear = this.page === 'wear';
    this.root.dataset.page = this.page;
    this.root.querySelector('header p')!.innerHTML = this.trying ? `<b>${this.trying.name}.</b> Just trying it on.` : `<b>${BREED_NAMES[l.breed]}.</b> ${TRAITS[l.breed]}${wear ? '' : this.fitness()}`;
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-page]')) {
      b.setAttribute('aria-pressed', String(b.dataset.page === this.page));
      if (b.dataset.page === 'dog') b.textContent = l.breed === 'chicken' ? 'My chicken' : 'My dog';
    }
    this.root.querySelector('.purse')!.innerHTML = `${boneIcon}<b>${this.bones.n}</b>`;
    const names: [string, string][] = wear ? SLOTS.map((s) => [s, SLOT_NAMES[s]]) : TABS.map((t) => [t, t === 'voice' && l.breed === 'chicken' ? 'Bawk' : TAB_NAMES[t]]);
    const on = wear ? this.slot : this.tab;
    const html = names.map(([t, n]) => `<button role="tab" data-tab="${t}" aria-selected="${t === on}">${n}</button>`).join('');
    const tabs = this.root.querySelector('.tabs')!;
    if (tabs.innerHTML !== html) tabs.innerHTML = html;
    this.foot();
    const { items, key } = this.items(l);
    const rack = this.root.querySelector<HTMLElement>('.rack')!;
    if (key !== this.racked) {
      this.racked = key;
      rack.dataset.tab = wear ? 'wear' : this.tab;
      rack.innerHTML = items.map((i) => `<button class="card" data-act="${wear ? 'wear' : this.tab}" data-v="${i.v}" aria-label="${i.name}">${i.pic ?? '<canvas width="8" height="8"></canvas>'}<span>${i.label ?? i.name}</span></button>`).join('');
      const drawn = items.filter((i) => i.look);
      rack.querySelectorAll('canvas').forEach((c, i) => portrait(c, drawn[i].look!, drawn[i].shot!));
      fresh = true;
    }
    rack.querySelectorAll<HTMLElement>('.card').forEach((c, i) => {
      c.setAttribute('aria-pressed', String(items[i].on));
      if (items[i].label !== undefined && wear) c.querySelector('span')!.innerHTML = items[i].label!;
    });
    if (fresh) {
      const on = rack.querySelector<HTMLElement>('[aria-pressed="true"]');
      rack.scrollLeft = on ? on.offsetLeft - rack.clientWidth / 2 + on.offsetWidth / 2 : 0;
    }
  }

  private foot(): void {
    const i = this.trying;
    const short = i?.bones ? i.bones - this.bones.n : 0;
    const wear = this.page === 'wear';
    const dice = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="8.5" cy="8.5" r="1.6"/><circle cx="15.5" cy="15.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/></g></svg>';
    const html = i
      ? `<button class="surprise back" data-act="putback">Put it back</button>${i.feat ? `<p class="earn">${lockIcon}<span><b>${i.feat.say}</b>${this.bones.count(i) ? `${this.bones.count(i)} so far` : 'Then it is yours'}</span></p>` : short > 0 ? `<p class="earn">${boneIcon}<span><b>${short} more bones</b>Every field you play earns some</span></p>` : `<button class="big buy" data-act="buy">Buy for ${boneIcon}${i.bones}</button>`}`
      : `${wear && this.bones.all().length < 2 ? '' : `<button class="surprise" type="button">${dice}Surprise me</button>`}<button class="big" data-act="sheet" data-v="">Done</button>`;
    const el = this.root.querySelector<HTMLElement>('.foot')!;
    if (el.dataset.is !== html) [el.dataset.is, el.innerHTML] = [html, html];
  }

  /** The things on this rail, on your own dog. */
  private rail(l: Look): { key: string; items: { v: string; name: string; label?: string; on: boolean; look?: Look; shot?: Shot; pic?: string }[] } {
    const s = this.slot;
    const cur = this.trying ? this.trying.id : l.wear?.[s];
    const shot: Shot = s === 'back' ? 'body' : s === 'neck' ? 'bust' : 'head';
    const tag = (i: Item): string => {
      if (this.bones.has(i.id)) return i.gift ? `${i.name}<em class="mine">a present</em>` : `${i.name}<em class="mine">yours</em>`;
      if (i.feat) return `${i.name}<em class="feat">${lockIcon}${this.bones.count(i)} of ${i.feat.n}</em>`;
      return `${i.name}<em class="price ${i.bones! > this.bones.n ? 'short' : ''}">${boneIcon}${i.bones}</em>`;
    };
    const items = inSlot(s).map((i) => ({ v: `${s}:${i.id}`, name: i.name, label: tag(i), on: cur === i.id, ...(s === 'trail' ? { pic: trailIcon(i.id) } : { look: { ...l, name: '', wear: { [s]: i.id } }, shot }) }));
    // Yours first, then what you could buy, cheapest first, then the ones you earn.
    const rank = (v: string) => (this.bones.has(v) ? 0 : itemOf(v)!.feat ? 2 : 1);
    items.sort((a, b) => rank(a.v.split(':')[1]) - rank(b.v.split(':')[1]));
    return { key: `wear|${s}|${l.breed}|${l.coat}|${l.eyes}|${l.collar}|${l.build}|${items.map((i) => i.v)}`, items: [{ v: `${s}:`, name: 'Nothing', label: 'Nothing', on: !cur, pic: noneIcon }, ...items] };
  }

  private items(l: Look): { key: string; items: { v: string; name: string; label?: string; on: boolean; look?: Look; shot?: Shot; pic?: string }[] } {
    if (this.page === 'wear') return this.rail(l);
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
