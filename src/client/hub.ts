/**
 * The sheets that open from the signpost (home.ts): Friends (code, invite, who's here), The Long
 * Drive (with friends), Trials (pick a course) and Versus. The host starts. The dog creator is its
 * own thing (creator.ts).
 */
import { COURSES, VERSUS_POOL, type CourseId } from '../shared/field';
import { BREED_NAMES } from '../shared/looks';
import { botSeats, type Mode, type PrivateView, type PublicView } from '../shared/protocol';
import { fieldMap } from './home';
import { castList } from './valley/hud';

/** `play` is Trials (its old name, kept in links and tests). */
export type Sheet = 'dog' | 'friends' | 'drive' | 'play' | 'versus';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const head = (title: string) => `<div class="sheet-head"><button class="x" data-act="sheet" data-v="" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2>${title}</h2></div>`;

/** Who's here: everyone in the room (not the bots). */
function packList(pub: PublicView, me: PrivateView): string {
  const humans = pub.dogs.filter((d) => !d.bot);
  const li = humans.map((d) => `<li><i style="background:${esc(d.look.collar)}"></i>${esc(d.look.name)} <span class="quiet">${BREED_NAMES[d.look.breed]}</span>${d.id === me.you ? ' <span class="quiet">(you)</span>' : ''}${d.id === pub.hostId ? ' <em>host</em>' : ''}${d.connected ? '' : ' <span class="quiet">(away)</span>'}</li>`).join('');
  return `<div class="label">Here now (${humans.length})</div><ul class="who">${li}</ul>`;
}

/** `rooms`: the online layer's own part (solo or with friends, code, invite, join), if there is one. */
export function friendsSheet(pub: PublicView, me: PrivateView, rooms: string | null, roomCode: string): string {
  // The online layer lists who's here itself once you're in a room.
  const own = rooms ?? `<p class="quiet">Room <b>${esc(roomCode)}</b> <button class="link" data-act="copy">copy invite link</button></p>`;
  return `${head('Friends')}${own}${rooms && rooms.includes('class="who"') ? '' : packList(pub, me)}`;
}

export interface PlayState { course: CourseId; bots: boolean; showBots: boolean; bests: Record<CourseId, number> }

/**
 * The host's choice of bot dogs, said plainly: on (and how many will join, for who's here now) or
 * off (just the people). Shown before every start, so nobody's surprised by a stranger dog.
 */
export function botsPick(pub: PublicView, mode: Mode, on: boolean): string {
  const humans = pub.dogs.filter((d) => !d.bot && d.connected).length;
  const n = botSeats(mode, humans);
  const people = humans === 1 ? 'just you' : `just the ${humans} of you`;
  const note = !n ? `No bot dogs needed: there are ${humans} of you.` : on ? `${n} bot dog${n > 1 ? 's' : ''} will join ${humans === 1 ? 'you' : `the ${humans} of you`}${mode === 'versus' ? ' to even up the teams' : ''}.` : `No bot dogs: ${people}.`;
  return `<div class="bots-pick"><div class="label">Bot dogs</div><div class="seg"><button class="${on ? 'on' : ''}" data-act="bots" data-v="on">Fill in</button><button class="${on ? '' : 'on'}" data-act="bots" data-v="off">Off</button></div><p class="quiet">${note}</p></div>`;
}

const how = `<button class="link how" data-act="help">New to this? How to herd</button>`;

/** The Long Drive, with friends: who you're driving, and whether bot dogs come along. */
export function driveSheet(pub: PublicView, me: PrivateView, s: PlayState): string {
  const host = pub.hostId === me.you;
  return `${head('The Long Drive')}<p>Fourteen sheep, one valley, home before dark. Five of them have opinions.</p>${castList()}
    ${host ? `<div class="sheet-foot">${s.showBots ? botsPick(pub, 'trials', s.bots) : ''}<button class="big" data-act="go">Set off</button></div>` : ''}`;
}

export function trialsSheet(pub: PublicView, me: PrivateView, s: PlayState): string {
  const host = pub.hostId === me.you;
  const courses = (Object.keys(COURSES) as CourseId[]).filter((id) => id !== 'drive').map((id) => {
    const c = COURSES[id];
    const best = s.bests[id] ? `<em>Best ${s.bests[id]}</em>` : '';
    return `<button class="course ${id === s.course ? 'on' : ''}" data-act="course" data-v="${id}" ${host ? '' : 'disabled'}><span class="maps">${c.fields.slice(0, 4).map(fieldMap).join('')}</span><b>${c.name}${best}</b><span>${c.blurb}</span></button>`;
  }).join('');
  return `${head('Trials')}${waiting(pub, me)}<p class="quiet">Pen the flock on each field, together. Calm herding scores as well as speed.</p><div class="courses">${courses}</div>${how}
    ${host ? `<div class="sheet-foot">${s.showBots ? botsPick(pub, 'trials', s.bots) : ''}<button class="big" data-act="start" data-v="trials">Start ${esc(COURSES[s.course].name)}</button></div>` : ''}`;
}

export function versusSheet(pub: PublicView, me: PrivateView, s: PlayState): string {
  const host = pub.hostId === me.you;
  return `${head('Versus')}${waiting(pub, me)}<div class="sides"><span class="t0">Blue</span><i>against</i><span class="t1">Orange</span></div>
    <p>Two teams, two pens. Your sheep wear your colour: pen yours, or go and stir up theirs. Teams are picked for you, evenly.</p>
    <div class="label">Three fields, drawn from</div><div class="pool">${VERSUS_POOL.map((f) => `<figure>${fieldMap(f)}<figcaption>${esc(f.name)}</figcaption></figure>`).join('')}</div>${how}
    ${host ? `<div class="sheet-foot">${s.showBots ? botsPick(pub, 'versus', s.bots) : ''}<button class="big" data-act="start" data-v="versus">Start the match</button></div>` : ''}`;
}

/** You're in someone else's game: they start it. */
function waiting(pub: PublicView, me: PrivateView): string {
  if (pub.hostId === me.you) return '';
  const name = pub.dogs.find((d) => d.id === pub.hostId)?.look.name ?? 'The host';
  return `<p class="wait">${esc(name)} picks the course and starts it. There's an agility course in the meadow while you wait.</p>`;
}
