/**
 * The sheets that open from the signpost (home.ts): Friends (code, invite, who's here), The Long
 * Drive (with friends), Trials (pick a course) and Versus. The host starts. The dog creator is its
 * own thing (creator.ts).
 */
import { COURSES, DRIVES, VERSUS_POOL, type CourseId } from '../shared/field';
import { botSeats, type Mode, type PrivateView, type PublicView } from '../shared/protocol';
import { fieldMap } from './home';
import { goLabel, packRow, whosGoing } from './pack';
import { castList } from './valley/hud';
import { routeCards } from './valley/routes';

/** `play` is Trials (its old name, kept in links and tests). */
export type Sheet = 'dog' | 'friends' | 'drive' | 'play' | 'versus';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const head = (title: string) => `<div class="sheet-head"><button class="x" data-act="sheet" data-v="" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2>${title}</h2></div>`;

/** Your pack: who's in, and how to get more in. `rooms`: the online layer's own part, if there is one. */
export function friendsSheet(pub: PublicView, me: PrivateView, rooms: string | null, roomCode: string): string {
  const own = rooms ?? `<p class="quiet">Room <b>${esc(roomCode)}</b> <button class="link" data-act="copy">copy invite link</button></p>`;
  return `${head('Your pack')}${packRow(pub, me.you, { invite: false })}${own}`;
}

export interface PlayState { course: CourseId; /** Which of the drives. */ route: CourseId; bots: boolean; showBots: boolean; bests: Record<CourseId, number> }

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

/** The drives: which road, who's going, and who you're driving. */
export function driveSheet(pub: PublicView, me: PrivateView, s: PlayState): string {
  return `${head('Pick a road')}${whosGoing(pub, me, 'trials', s)}${routeCards(s.route, s.bests, pub.hostId === me.you)}<h3 class="flock-head">Your flock, five of whom have opinions</h3>${castList()}${foot(pub, me, 'go', '', `Set off: ${esc(COURSES[s.route].name)}`)}`;
}

/** The host's big button; for everyone else, who they're waiting on. */
function foot(pub: PublicView, me: PrivateView, act: string, v: string, what: string): string {
  if (pub.hostId === me.you) return `<div class="sheet-foot"><button class="big" data-act="${act}" data-v="${v}">${goLabel(pub, me, what)}</button></div>`;
  const name = pub.dogs.find((d) => d.id === pub.hostId)?.look.name ?? 'The host';
  return `<p class="wait"><b>${esc(name)} starts it</b>, and you go in together. There's an agility course in the meadow while you wait.</p>`;
}

export function trialsSheet(pub: PublicView, me: PrivateView, s: PlayState): string {
  const host = pub.hostId === me.you;
  const courses = (Object.keys(COURSES) as CourseId[]).filter((id) => !DRIVES.includes(id)).map((id) => {
    const c = COURSES[id];
    const best = s.bests[id] ? `<em>Best ${s.bests[id]}</em>` : '';
    return `<button class="course ${id === s.course ? 'on' : ''}" data-act="course" data-v="${id}" ${host ? '' : 'disabled'}><span class="maps">${c.fields.slice(0, 4).map(fieldMap).join('')}</span><b>${c.name}${best}</b><span>${c.blurb}</span></button>`;
  }).join('');
  return `${head('Trials')}<p class="quiet">Pen the flock on each field, together. Calm herding scores as well as speed.</p>${whosGoing(pub, me, 'trials', s)}<div class="courses">${courses}</div>${how}${foot(pub, me, 'start', 'trials', `Start ${esc(COURSES[s.course].name)}`)}`;
}

export function versusSheet(pub: PublicView, me: PrivateView, s: PlayState): string {
  return `${head('Versus')}<div class="sides"><span class="t0">Blue</span><i>against</i><span class="t1">Orange</span></div>
    <p>Two teams, two pens. Your sheep wear your colour: pen yours, or go and stir up theirs. Teams are picked for you, evenly.</p>
    ${whosGoing(pub, me, 'versus', s)}<div class="label">Three fields, drawn from</div><div class="pool">${VERSUS_POOL.map((f) => `<figure>${fieldMap(f)}<figcaption>${esc(f.name)}</figcaption></figure>`).join('')}</div>${how}${foot(pub, me, 'start', 'versus', 'Start the match')}`;
}
