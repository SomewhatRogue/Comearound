/**
 * The words and pictures round the drives: the cards you pick a road from, the rest between legs of
 * The Drove, and how a drive ends.
 */
import { COURSES, DRIVES, fieldById, type CourseId } from '../../shared/field';
import type { FieldScore, PrivateView, PublicView } from '../../shared/protocol';
import { SAY_NEW, legId, needFor, parseLeg, troublesOf, type Trouble } from '../../shared/route';
import { TREATS } from '../../shared/treats';
import { MOOD, STRAY_ID, castOf, type Land } from '../../shared/valley';
import { treatIcon } from '../icons';
import { rollHtml } from './hud';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** Sky, far hills, near hills, the road and what grows, for a little painting of each road. */
const PAINT: Record<Land, [string, string, string, string, string]> = {
  green: ['#bfe0ea', '#7fa06a', '#8db35a', '#d9c08f', '#4d7a4c'],
  harvest: ['#fbe0a8', '#b98f45', '#ddb452', '#b98d58', '#c4582c'],
  moor: ['#d9d2ea', '#7c7391', '#9a6f9b', '#b39c7c', '#3f6248'],
  snow: ['#cfe0f0', '#a9bccd', '#eef3f7', '#a79f97', '#7f9c94'],
};
const scene = (l: Land, x: number, w: number) => {
  const [sky, far, near, road, tree] = PAINT[l];
  const fir = (px: number, py: number, s: number) => `<path d="M${px} ${py - 11 * s}l${4.4 * s} ${11 * s}h${-8.8 * s}z" fill="${tree}"/>`;
  return `<svg x="${x}" width="${w}" height="46" viewBox="${60 - w / 2} 0 ${w} 46"><rect width="120" height="46" fill="${sky}"/><circle cx="88" cy="12" r="5" fill="#fff6d8"/><path d="M0 26Q22 13 46 22T120 17V46H0z" fill="${far}"/><path d="M0 34Q34 21 64 29T120 27V46H0z" fill="${near}"/><path d="M52 46Q63 38 58 33T63 27.5L64.5 27.6Q62 32 66 35T74 46z" fill="${road}"/>${fir(20, 32, 1)}${fir(29, 31, 0.8)}${fir(98, 30, 1.05)}${fir(107, 30, 0.8)}${[[49, 37], [45, 40], [52, 41]].map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx="2.6" ry="1.9" fill="#fffdf6"/><circle cx="${a + 2.4}" cy="${b - 0.6}" r="1" fill="#3a322c"/>`).join('')}</svg>`;
};
function painting(id: CourseId): string {
  const lands: Land[] = id === 'drove' ? ['green', 'harvest', 'moor', 'snow'] : [id === 'drive' ? 'green' : (id as Land)];
  return `<svg class="scene" viewBox="${id === 'drove' ? '0 16 120 26' : '0 0 120 46'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${lands.map((l, i) => scene(l, (i * 120) / lands.length, 120 / lands.length)).join('')}</svg>`;
}

/** The five roads, as cards. In The Drove what counts is how many gates you got through. */
export function routeCards(picked: CourseId, bests: Record<CourseId, number>, host: boolean): string {
  return `<div class="courses routes">${DRIVES.map((id) => {
    const best = bests[id] ? `<em>${id === 'drove' ? `Furthest: ${many(bests[id], 'gate')}` : `Best ${bests[id]}`}</em>` : id === 'drove' ? '<em>Endless</em>' : '';
    return `<button class="course ${id === picked ? 'on' : ''} ${id === 'drove' ? 'endless' : ''}" data-act="route" data-v="${id}" ${host ? '' : 'disabled'}>${painting(id)}<b>${COURSES[id].name}${best}</b><span>${COURSES[id].blurb}</span></button>`;
  }).join('')}</div>`;
}

/** Gates got through on a run of The Drove. */
export const gatesOf = (fs: FieldScore[][]): number => fs.filter((f, i) => f[0].penned >= needFor(i)).length;

const CHIP: Record<Trouble, string> = { river: 'River', current: 'Fast river', gate: 'Shut gate', mist: 'Mist', fox: 'Fox', tractor: 'Tractor', goat: 'Goat', van: 'Post van', mud: 'Bogs', rain: 'Rain', brambles: 'Brambles', foxes: 'Foxes', storm: 'Storm' };

/** The Drove goes in waves. */
export const MOODS = { quiet: '<b class="new easy">Quiet</b> Nothing on this road but sunshine and a few lost sheep. Fill up.', rough: '<b class="new rough">Rough</b> The worst of it, all at once. A quiet one comes after.' };

/** Three on offer: tap one. `offer` is yours alone; everyone in the pack has their own three. */
function picks(pub: PublicView, me: PrivateView): string {
  if (!me.offer) return '';
  const wait = pub.dogs.filter((d) => !d.bot && d.connected && !d.spectator && !d.picked && d.id !== me.you).map((d) => esc(d.look.name));
  const say = !me.took ? 'It is yours for the run' : wait.length ? `Waiting for ${wait.join(' and ')}` : 'Off we go';
  return `<section><div class="pick-head"><h3>${me.took ? 'Good choice' : 'Have a treat'}</h3><span>${say}</span></div><div class="picks ${me.took ? 'done' : ''}">${me.offer.map((t) => {
    const i = TREATS[t];
    return `<button data-act="pick" data-v="${t}" class="${me.took === t ? 'on' : ''}" ${me.took ? 'disabled' : ''}>${treatIcon(t)}<b>${i.name}${i.uses ? `<i>${i.uses} goes</i>` : ''}</b><span>${i.say}</span></button>`;
  }).join('')}</div><div class="count"><i></i></div></section>`;
}

/** Between legs: who got in, what they wanted, what's down the road, and a treat. `earned`: your bones for it. */
export function restCard(pub: PublicView, me: PrivateView, earned = ''): string {
  const leg = parseLeg(pub.fieldId)!;
  const here = fieldById(pub.fieldId).drive!;
  const s = pub.fieldScores[pub.fieldScores.length - 1][0];
  const need = needFor(leg.n);
  const through = s.penned >= need;
  const missed = pub.sheep.filter((q) => q.mood === MOOD.waiting).length;
  const facts = [
    s.strays ? `<li class="good">${many(s.strays, 'stray')} found and brought along</li>` : '',
    s.lost ? `<li class="bad">${many(s.lost, 'sheep', 'sheep')} lost on the way</li>` : '',
    s.total > s.penned ? `<li class="bad">${many(s.total - s.penned, 'sheep', 'sheep')} left behind</li>` : '',
    missed ? `<li>${many(missed, 'stray')} still out there, unfound</li>` : '',
  ].join('');
  const top = `<h4>Gate ${leg.n + 1}: ${esc(here.to)}</h4>`;
  if (!through) return `<div class="sheet card-end rest"><h4>Gate ${leg.n + 1}: ${esc(here.to)}</h4><h2>${s.penned ? `Only ${s.penned} got in` : 'Nobody got in'}</h2><p>They wanted ${need} before they'd open the far gate. The drove ends here.</p>${facts ? `<ul class="facts">${facts}</ul>` : ''}${earned}</div>`;
  const next = fieldById(legId('drove', leg.seed, leg.n + 1)).drive!;
  const { set, fresh } = troublesOf('drove', leg.seed, leg.n + 1);
  const chips = [...set].filter((t) => t !== fresh && !(t === 'river' && set.has('current'))).map((t) => `<i>${CHIP[t]}</i>`).join('');
  return `<div class="sheet card-end rest picking"><section>${top}<div class="tops"><h2>${s.penned} home safe</h2>${earned}</div>${facts ? `<ul class="facts">${facts}</ul>` : ''}
    <div class="ahead"><h3>Next, ${esc(next.to)}</h3>${next.mood ? `<p class="fresh">${MOODS[next.mood]}</p>` : ''}${fresh ? `<p class="fresh"><b>New</b> ${SAY_NEW[fresh]}</p>` : ''}${chips ? `<p class="chips">${chips}</p>` : ''}<p>That gate wants <b>${needFor(leg.n + 1)}</b>. You're taking <b>${s.penned}</b>.</p></div></section>${picks(pub, me)}</div>`;
}

/** The end of a drive: The Drove by how far you got, the others by who's home. */
export function driveResults(pub: PublicView, run: number, best: string): string {
  if (pub.course !== 'drove') {
    const s = pub.fieldScores[0][0];
    const d = fieldById(pub.fieldId).drive;
    return `<h4>${COURSES[pub.course].name}${d && pub.course !== 'drive' ? `, ${esc(d.from)} to ${esc(d.to)}` : ''}</h4><h2>${s.penned === s.total ? 'All home before dark' : `${s.penned} of ${s.total} home`}</h2>
      <p class="score-line"><b>${run}</b> points${best}</p>${s.strays ? `<p class="found">${many(s.strays, 'stray')} found on the way</p>` : ''}
      <h3>The roll call</h3>${rollHtml(s.roll)}`;
  }
  const leg = parseLeg(pub.fieldId);
  const gates = gatesOf(pub.fieldScores);
  const town = (i: number) => fieldById(legId('drove', leg?.seed ?? 1, i)).drive!.to;
  const found = pub.fieldScores.reduce((n, f) => n + (f[0].strays ?? 0), 0);
  const lost = pub.fieldScores.reduce((n, f) => n + f[0].lost, 0);
  const rows = pub.fieldScores.map((f, i) => `<li class="${f[0].penned >= needFor(i) ? '' : 'out'}" style="--d:${Math.min(3, i * 0.2)}s"><b>${esc(town(i))}</b><span>${f[0].penned} in, wanted ${needFor(i)}</span><em>${f[0].score}</em></li>`).join('');
  return `<h4>The Drove</h4><h2>${gates ? many(gates, 'gate') : 'Not even one gate'}</h2>
    <p class="score-line">${gates ? `As far as <b class="place-name">${esc(town(gates - 1))}</b>.` : 'It happens.'}${best}</p>
    <p class="found">${many(found, 'stray')} found, ${lost} lost, ${run} points</p>
    <ol class="milestones">${rows}</ol>${lastRoll(pub)}`;
}

/** Only the named ones who were still with you at the end: a drove can pick up a lot of friends. */
function lastRoll(pub: PublicView): string {
  const roll = pub.fieldScores[pub.fieldScores.length - 1][0].roll?.filter((r) => castOf(r.id) && (r.id < STRAY_ID || r.order));
  return roll?.length ? `<h3>Who was with you</h3>${rollHtml(roll)}` : '';
}
