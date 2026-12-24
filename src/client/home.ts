/**
 * The main menu: a painted fingerpost standing in the valley, one arm per thing to do, with your
 * dog and the flock strolling by behind it. Also the little maps of each field for the sheets.
 */
import { COURSES, penWalls, type FieldDef } from '../shared/field';
import type { Look } from '../shared/protocol';
import { CAST } from '../shared/valley';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface HomeState {
  look: Look;
  /** People here, and whether you're the one who starts things. */
  humans: number;
  host: boolean;
  hostName: string;
  friends: boolean;
  /** The way back into a friends' game you fell out of. */
  offer: string | null;
  best: number;
}

const SHEEP = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 27v6M17 28v6M24 28v6M28 27v6" stroke="#2b2a22" stroke-width="2.6" stroke-linecap="round"/><path d="M9 23a5 5 0 0 1 1-8 6 6 0 0 1 9-4 6 6 0 0 1 9 2 5 5 0 0 1 3 9 5 5 0 0 1-6 5 7 7 0 0 1-10 1 5 5 0 0 1-6-5z" fill="#fff" stroke="#2b2a22" stroke-width="2"/><path d="M29 14c4-1 6 1 6 4s-2 5-4 5-4-3-4-5 0-3 2-4z" fill="#2b2a22"/></svg>';
const ICON = {
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="on" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="off" d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  music: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17V6l10-2v11" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7" cy="17" r="2.6" fill="currentColor"/><circle cx="17" cy="15" r="2.6" fill="currentColor"/><path class="off" d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
};

const arm = (cls: string, act: string, v: string, name: string, note: string, off = false) =>
  `<button class="arm ${cls}" data-act="${act}" data-v="${v}" ${off ? 'disabled' : ''}><b>${name}</b><span>${note}</span></button>`;

export function homeHtml(s: HomeState): string {
  const wait = !s.host;
  const trials = Object.keys(COURSES).length - 1;
  const arms = [
    arm('main', 'drive', '', 'The Long Drive', wait ? `${esc(s.hostName)} sets off` : s.best ? `Farm to village. Best ${s.best}` : 'Farm to village, before dark', wait),
    arm('', 'sheet', 'play', 'Trials', `${trials} courses`),
    arm('', 'sheet', 'versus', 'Versus', 'two teams'),
    s.friends ? arm('', 'sheet', 'friends', 'Friends', s.humans > 1 ? `${s.humans} here` : 'invite, or join') : '',
    arm('dog', 'sheet', 'dog', s.look.breed === 'chicken' ? 'My chicken' : 'My dog', `<i style="background:${esc(s.look.collar)}"></i>${esc(s.look.name)}`),
    arm('path', 'meadow', '', 'The meadow', 'run about'),
  ].join('');
  const offer = s.offer ? `<div class="rejoin-offer"><span>${esc(s.offer)}</span><button class="chip on" data-act="rejoin">Rejoin</button><button class="link" data-act="norejoin" aria-label="No thanks">&times;</button></div>` : '';
  return `<header><h1>Come Bye!</h1><p id="home-line"></p>${offer}</header>
    <nav class="sign" aria-label="Main menu"><i class="post"></i><i class="ring">${SHEEP}</i>${arms}</nav>
    <div class="tools"><button class="tool" data-act="audio" data-v="sound" aria-label="Sound">${ICON.sound}</button><button class="tool" data-act="audio" data-v="music" aria-label="Music">${ICON.music}</button><button class="tool" data-act="help" aria-label="How to herd">?</button></div>`;
}

/** Under the name of the game: the flock, introduced one at a time. */
export function homeLine(time: number): string {
  const c = CAST[Math.floor(time / 5.5) % CAST.length];
  return `<b>${c.name}.</b> ${c.line}`;
}

/** A field from above, as a small picture: water, mud, trees, the pens and their gates. */
export function fieldMap(f: FieldDef): string {
  const X = (x: number) => (x + f.w / 2).toFixed(1);
  const Z = (z: number) => (z + f.d / 2).toFixed(1);
  const out: string[] = [];
  for (const m of f.mud ?? []) out.push(`<circle cx="${X(m.x)}" cy="${Z(m.z)}" r="${m.r}" fill="#a07a4e"/>`);
  for (const s of f.streams ?? []) {
    out.push(`<polyline points="${s.pts.map((p) => `${X(p[0])},${Z(p[1])}`).join(' ')}" fill="none" stroke="#6fb3d9" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"/>`);
    for (const b of s.bridges) out.push(`<circle cx="${X(b.x)}" cy="${Z(b.z)}" r="${s.w * 0.75}" fill="#c9a06a"/>`);
  }
  for (const o of f.obstacles) {
    const fill = o.kind === 'pond' ? '#6fb3d9' : o.kind === 'tree' ? '#4e7c3a' : '#a59f8c';
    out.push(`<circle cx="${X(o.x)}" cy="${Z(o.z)}" r="${o.kind === 'tree' ? 1.9 : Math.max(0.9, o.r)}" fill="${fill}"/>`);
  }
  for (const l of f.lowFences ?? []) out.push(`<line x1="${X(l.a[0])}" y1="${Z(l.a[1])}" x2="${X(l.b[0])}" y2="${Z(l.b[1])}" stroke="#fff3d6" stroke-width="0.7"/>`);
  for (const p of f.pens) {
    const c = p.team === 1 ? '#e8762c' : p.team === 0 && f.pens.length > 1 && !f.sort ? '#3d7dd8' : '#fffaf0';
    out.push(`<rect x="${X(p.x - p.w / 2)}" y="${Z(p.z - p.d / 2)}" width="${p.w}" height="${p.d}" fill="${c}" opacity="0.45"/>`);
    for (const w of penWalls(p)) out.push(`<line x1="${X(w.ax)}" y1="${Z(w.az)}" x2="${X(w.bx)}" y2="${Z(w.bz)}" stroke="#6b4a2c" stroke-width="1.1"/>`);
  }
  for (const k of f.flocks) for (let i = 0; i < Math.min(7, k.n); i++) out.push(`<circle cx="${X(k.x + Math.cos(i * 2.4) * Math.sqrt(i) * 1.3)}" cy="${Z(k.z + Math.sin(i * 2.4) * Math.sqrt(i) * 1.3)}" r="0.85" fill="#fff"/>`);
  return `<svg class="map" viewBox="0 0 ${f.w} ${f.d}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${f.w}" height="${f.d}" fill="#93b963"/>${out.join('')}</svg>`;
}
