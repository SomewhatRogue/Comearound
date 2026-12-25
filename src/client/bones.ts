/**
 * Bones, and what you've got to show for them: kept in this browser, like your best scores. Every
 * field you finish pays (shared/wardrobe.ts says how much); a few things only come from doing
 * something, and those are counted here too.
 */
import { fieldById } from '../shared/field';
import type { FieldScore, PrivateView, PublicView } from '../shared/protocol';
import { needFor, parseLeg } from '../shared/route';
import { CAST } from '../shared/valley';
import { SLOTS, WARDROBE, bonesFor, itemOf, type Feat, type Item, type Wear } from '../shared/wardrobe';
import { boneIcon } from './icons';

const KEY = 'cb-bones';
const STARTER = 40;
/** For anyone who was herding before there were bones. */
const OLD_HAND = 120;
const BUTTON = CAST.find((c) => c.habit === 'lamb')!.id;

export class Bones {
  n = STARTER;
  private owned = new Set<string>();
  private counts: Partial<Record<Feat, number>> = {};
  /** What the last field paid, and the run so far. */
  last = 0;
  run = 0;
  /** Unlocked since the last field began. */
  fresh: Item[] = [];
  /** The field being played, and how many had been scored before it. */
  private playing: { id: string; n: number } | null = null;
  private field = '';
  onUnlock: (i: Item) => void = () => {};

  constructor(now = new Date()) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { n: number; owned: string[]; counts: Partial<Record<Feat, number>> } | null;
      if (saved) [this.n, this.owned, this.counts] = [Number(saved.n) || 0, new Set(saved.owned), saved.counts ?? {}];
      else if (Object.keys(localStorage).some((k) => k.startsWith('tac-best-') && Number(localStorage.getItem(k)))) this.n = OLD_HAND;
    } catch { /* private mode: this visit only */ }
    // Presents: free in their month, and yours to keep.
    for (const i of WARDROBE) if (i.gift === now.getMonth() + 1) this.owned.add(i.id);
    this.save();
  }

  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify({ n: this.n, owned: [...this.owned], counts: this.counts })); } catch { /* private mode */ }
  }

  has(id: string | undefined): boolean {
    const i = itemOf(id);
    return !!i && (this.owned.has(i.id) || (!!i.feat && this.count(i) >= i.feat.n));
  }

  /** How far along something you have to earn is. */
  count(i: Item): number {
    return i.feat ? Math.min(i.feat.n, this.counts[i.feat.what] ?? 0) : 0;
  }

  /** Only what's yours. */
  mine(w: Wear | undefined): Wear {
    return Object.fromEntries(SLOTS.filter((s) => this.has(w?.[s])).map((s) => [s, w![s]])) as Wear;
  }

  all(): Item[] {
    return WARDROBE.filter((i) => this.has(i.id));
  }

  buy(id: string): boolean {
    const i = itemOf(id);
    if (!i?.bones || this.has(id) || this.n < i.bones) return false;
    this.n -= i.bones;
    this.owned.add(id);
    this.save();
    return true;
  }

  /** `n` more of something (or, for gates, as far as you've ever got). */
  feat(what: Feat, n = 1, most = false): void {
    const had = new Set(this.all().map((i) => i.id));
    this.counts[what] = most ? Math.max(this.counts[what] ?? 0, n) : (this.counts[what] ?? 0) + n;
    this.save();
    for (const i of this.all()) if (!had.has(i.id)) (this.fresh.push(i), this.onUnlock(i));
  }

  /**
   * Watch the run: a field you were playing in has been scored, so pay up. Only ever for one we saw
   * being played: a reload, or a spell in your own lobby while the host comes back, can't pay twice.
   */
  watch(pub: PublicView, me: PrivateView): void {
    const at = `${pub.fieldId}:${pub.fieldIdx}`;
    if (pub.phase === 'intro' && at !== this.field) [this.field, this.last, this.fresh] = [at, 0, []];
    if (pub.phase === 'lobby') return void ([this.playing, this.run] = [null, 0]);
    const self = pub.dogs.find((d) => d.id === me.you);
    const p = this.playing;
    if (p && self && pub.fieldScores.length > p.n) {
      this.playing = null;
      this.pay(pub, pub.fieldScores[p.n], p.id, self.team);
    }
    if (pub.phase === 'playing' && self && !self.spectator) this.playing = { id: pub.fieldId, n: pub.fieldScores.length };
  }

  private pay(pub: PublicView, scores: FieldScore[], id: string, team: 0 | 1): void {
    const versus = pub.mode === 'versus';
    const s = scores.find((f) => !versus || f.team === team);
    if (!s) return;
    const leg = parseLeg(id);
    const drove = leg?.kind === 'drove';
    const gate = drove && s.penned >= needFor(leg.n) ? leg.n + 1 : null;
    const drive = !!fieldById(id).drive;
    this.last = bonesFor(s, { drive: drive && !drove, gate, versus });
    this.n += this.last;
    this.run += this.last;
    this.save();
    this.feat('sheep', s.penned);
    if (s.goatBonus) this.feat('goat');
    if (gate) this.feat('gates', gate, true);
    if (drive && s.total && s.penned >= s.total) this.feat('allhome');
    if (s.roll?.some((r) => r.id === BUTTON && r.order > 0)) this.feat('button');
  }

  /** For the card after a field (or, at the end, the whole run's worth). */
  earnedHtml(whole = false): string {
    const n = whole ? this.run : this.last;
    return n ? `<span class="earned">${boneIcon}${n} bones</span>` : '';
  }
  freshHtml(): string {
    return this.fresh.map((i) => `<p class="unlocked">New in your wardrobe: ${i.name}</p>`).join('');
  }
}
