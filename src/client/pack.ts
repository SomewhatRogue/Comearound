/**
 * Your pack: everyone who's playing with you, as pictures of their dogs. The same row sits on the
 * main menu, on every start screen (with the bot dogs who'd come along) and on the Friends sheet;
 * during a game it's a small strip of faces at the edge.
 */
import { botLook } from '../shared/looks';
import { botSeats, type Look, type Mode, type PrivateView, type PublicView } from '../shared/protocol';
import { portrait } from './portraits';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** A host and seven friends. */
export const MAX_PACK = 8;

export interface PartyStatus { /** The room's code, once you're playing with friends. */ code: string; state: string }

const CROWN = '<svg class="crown" viewBox="0 0 24 16" aria-hidden="true"><path d="M2 14L1 3l6 4 5-6 5 6 6-4-1 11z" fill="#ffd23f" stroke="#2b2a22" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const face = (l: Look) => `<span class="face" style="--c:${esc(l.collar)}"><canvas width="8" height="8" data-look="${esc(JSON.stringify(l))}"></canvas></span>`;

export const humansIn = (pub: PublicView) => pub.dogs.filter((d) => !d.bot && (d.connected || pub.phase !== 'lobby'));

/** Fill in the pictures, once the row is on the page. */
export function hydrate(root: HTMLElement): void {
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-look]').forEach((c) => portrait(c, JSON.parse(c.dataset.look!) as Look, 'badge'));
}

/** `bots`: how many bot dogs would come too. `invite`: leave a place for one more. */
export function packRow(pub: PublicView, you: string, { bots = 0, invite = true } = {}): string {
  const people = humansIn(pub).sort((a, b) => Number(b.id === you) - Number(a.id === you));
  const li = people.map((d) => `<li class="${d.connected ? '' : 'away'}">${face(d.look)}${d.id === pub.hostId && people.length > 1 ? CROWN : ''}<b>${d.id === you ? 'You' : esc(d.look.name)}</b>${d.connected ? '' : '<small>away</small>'}</li>`);
  for (let i = 0; i < bots; i++) {
    const l = botLook(people.length + i);
    li.push(`<li class="bot">${face(l)}<b>${esc(l.name)}</b><small>bot</small></li>`);
  }
  if (invite && people.length < MAX_PACK) li.push(`<li class="add"><button data-act="sheet" data-v="friends"><span class="face"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></span><b>Invite</b></button></li>`);
  return `<ul class="pack">${li.join('')}</ul>`;
}

/** "Sam", "Sam and Ava", "Sam, Ava and Bo". */
export const listNames = (n: string[]): string => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);

/** The main menu's card: who's in, and what that means. */
export function homePack(pub: PublicView, me: PrivateView, party: PartyStatus | null): string {
  const others = humansIn(pub).filter((d) => d.id !== me.you).map((d) => esc(d.look.name));
  const host = pub.dogs.find((d) => d.id === pub.hostId);
  const [title, note] = pub.hostId !== me.you ? [`${esc(host?.look.name ?? 'Your friend')}'s pack`, `${esc(host?.look.name ?? 'The host')} picks what's next. You all go together.`]
    : others.length ? [listNames(['You', ...others]), 'Pick anything below and you all go together.']
      : party?.code ? [`Room ${esc(party.code)} is open`, 'Friends show up here as they join.']
        : ['Just you, for now', 'Invite friends, or join one with a code, and you play everything together.'];
  return `<section class="home-pack">${packRow(pub, me.you)}<button class="about" data-act="sheet" data-v="friends"><b>${title}</b>${note}</button></section>`;
}

/** On a start screen: exactly who'll be on the field when you press go. */
export function whosGoing(pub: PublicView, me: PrivateView, mode: Mode, s: { bots: boolean; showBots: boolean }): string {
  const people = humansIn(pub).length;
  const spare = botSeats(mode, people);
  const bots = s.bots || !s.showBots ? spare : 0;
  const host = pub.hostId === me.you;
  const pick = host && s.showBots && spare ? `<div class="bots-pick"><span class="label">Bot dogs</span><div class="seg"><button class="${s.bots ? 'on' : ''}" data-act="bots" data-v="on">Fill in</button><button class="${s.bots ? '' : 'on'}" data-act="bots" data-v="off">Off</button></div></div>` : '';
  return `<div class="going"><h3>Who's going</h3>${packRow(pub, me.you, { bots })}${pick}</div>`;
}

/** What the big button says. */
export function goLabel(pub: PublicView, me: PrivateView, what: string): string {
  const others = humansIn(pub).filter((d) => d.id !== me.you).map((d) => esc(d.look.name));
  return `${what}${others.length ? `<small>with ${others.length > 3 ? `${others.length} friends` : listNames(others)}</small>` : ''}`;
}

/** During a game: your friends' faces at the edge of the screen (not when you're on your own). */
let shown = '';
export function packStrip(pub: PublicView, you: string): void {
  const people = pub.phase === 'lobby' ? [] : humansIn(pub).filter((d) => d.id !== you);
  const key = JSON.stringify(people.map((d) => [d.id, d.look, d.connected, d.team, pub.mode]));
  if (key === shown) return;
  shown = key;
  const el = document.getElementById('packstrip')!;
  el.hidden = !people.length;
  el.innerHTML = people.map((d) => `<div class="${d.connected ? '' : 'away'} ${pub.mode === 'versus' ? `team${d.team}` : ''}">${face(d.look)}<b>${esc(d.look.name)}</b></div>`).join('');
  hydrate(el);
}
