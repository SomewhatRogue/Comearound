/**
 * The always-on HUD: field name, the clock, sheep penned (per team in versus), your stamina and
 * bark, the intro card, toasts, score pops, and the goat's NAUGHTY close-up. DOM over the canvas.
 */
import * as THREE from 'three';
import { fieldById } from '../shared/field';
import type { DogPub, PrivateView, PublicView } from '../shared/protocol';
import { needFor, parseLeg } from '../shared/route';
import { TREATS } from '../shared/treats';
import { MOOD } from '../shared/valley';
import { MOODS } from './valley/routes';
import { TEAM_NAMES } from './scene';
import { sfx } from './sfx';
import { treatIcon } from './icons';
import { drawStamina } from './stamina';

const $ = (id: string) => document.getElementById(id)!;

export class Hud {
  private naughtyTimer: ReturnType<typeof setTimeout> | undefined;
  private postureKey = '-';
  private introKey = '';
  private countKey = '';
  private treatKey = '';
  /** The Long Drive: which stretch the flock has reached (valley/hud.ts). */
  place = '';

  update(pub: PublicView, me: PrivateView): void {
    const field = fieldById(pub.fieldId);
    const run = pub.phase !== 'lobby';
    document.body.classList.toggle('driving', !!field.drive && pub.phase !== 'lobby');
    $('phase').textContent = pub.phase === 'lobby' ? 'The Meadow' : field.drive ? `${parseLeg(field.id)?.kind === 'drove' ? `${pub.fieldIdx + 1} \u00b7 ` : ''}${this.place || field.name}` : `${field.name} · ${pub.fieldIdx + 1}/${pub.fieldCount}`;
    const playing = pub.phase === 'playing';
    $('clock').style.display = playing ? '' : 'none';
    const mm = Math.floor(pub.timeLeft / 60);
    $('clock-text').textContent = `${mm}:${String(pub.timeLeft % 60).padStart(2, '0')}`;
    $('clock').classList.toggle('alarm', playing && pub.timeLeft <= 15);

    // Sheep counts: one for co-op, one per team in versus.
    const sort = !!field.sort && run;
    const teams: (0 | 1 | null)[] = (pub.mode === 'versus' || sort) && run ? [0, 1] : [null];
    const quotas = pub.pens.some((p) => p.quota !== null) && run;
    const counts = quotas ? pub.pens.map((p) => ({ t: null as 0 | 1 | null, n: p.count, of: p.quota ?? 0, done: p.closed })) : teams.map((t) => {
      // Strays nobody has found yet aren't yours to count.
      const mine = pub.sheep.filter((s) => (t === null || s.team === t) && s.mood !== MOOD.waiting);
      return { t, n: mine.filter((s) => s.penned).length, of: mine.filter((s) => !s.lost).length, done: false };
    });
    // The Drove: how many this gate wants.
    const leg = run ? parseLeg(field.id) : null;
    const need = leg?.kind === 'drove' ? needFor(leg.n) : 0;
    const ck = JSON.stringify([counts, need]);
    if (ck !== this.countKey) {
      this.countKey = ck;
      $('pens').innerHTML = counts.map((c) => `<div class="pen-count ${c.done || (need && c.n >= need) ? 'done' : ''} ${quotas && c.n > c.of ? 'over' : ''} ${c.t === null ? '' : sort ? `wool${c.t}` : `team${c.t}`}"><span class="sheep-ico"></span><b>${c.n}</b>/${c.of}${need ? ` <i>wants ${need}</i>` : ''}${c.t === null ? '' : ` <i>${sort ? (c.t ? 'Black' : 'White') : TEAM_NAMES[c.t]}</i>`}</div>`).join('');
    }

    // Wind: an arrow the way it blows (north is up on screen), bolder when it's strong.
    const wind = $('wind');
    wind.style.display = pub.wind.s > 0.05 && (playing || pub.phase === 'intro') ? '' : 'none';
    $('wind-arrow').style.rotate = `${Math.atan2(pub.wind.z, pub.wind.x)}rad`;
    wind.dataset.level = pub.wind.s > 0.7 ? '3' : pub.wind.s > 0.4 ? '2' : '1';
    // Lost sheep, if any got out.
    const lost = pub.sheep.filter((s) => s.lost).length;
    $('lost').style.display = lost ? '' : 'none';
    $('lost').textContent = `${lost} lost`;

    // Stamina and bark.
    const self = pub.dogs.find((d) => d.id === me.you);
    const show = !!self && !self.spectator && (playing || pub.phase === 'lobby');
    $('dogbar').style.display = show ? '' : 'none';
    if (show) drawStamina(me);
    $('bark-key').classList.toggle('cool', !me.barkReady);
    this.treats(run && !self?.spectator ? self : undefined, playing);
    const [what, why] = !self ? ['', ''] : self.frozen ? ['Frozen', 'the goat is staring you down'] : self.cower ? ['Eek!', 'lightning'] : self.down ? ['Lying down', 'sheep near you settle'] : self.posture === 'crouch' ? ['Sneaking', 'sheep walk on calmly'] : me.winded ? ['Out of puff', 'getting your breath back'] : self.posture === 'sprint' ? ['Sprinting', 'sheep scatter'] : ['', ''];
    const pk = what && `<b>${what}</b> ${why}`;
    if (pk !== this.postureKey) {
      this.postureKey = pk;
      $('posture').innerHTML = pk;
      $('posture').hidden = !pk;
    }

    // The intro card: field name, a tip, and the team you're on.
    const ik = pub.phase === 'intro' ? `${pub.fieldId}|${pub.fieldIdx}` : '';
    if (ik !== this.introKey) {
      this.introKey = ik;
      const el = $('intro');
      el.hidden = !ik;
      if (ik) {
        const team = pub.mode === 'versus' && self ? `<p class="team team${self.team}">You're on <b>${TEAM_NAMES[self.team]}</b>. Your sheep wear ${TEAM_NAMES[self.team].toLowerCase()} paint.</p>` : '';
        const leg = parseLeg(field.id);
        const d = field.drive;
        const endless = leg?.kind === 'drove' && d;
        const over = endless ? `The Drove, leg ${leg.n + 1}` : d ? `${d.from} to ${d.to}` : `Field ${pub.fieldIdx + 1} of ${pub.fieldCount}`;
        const title = endless ? `On to ${d.to}` : field.name;
        const tip = endless ? `${d.mood ? `${MOODS[d.mood]}<br>` : ''}${d.fresh ? `<b class="new">New</b> ${d.fresh}<br>` : ''}Their gate wants ${needFor(leg.n)} sheep.${leg.n ? '' : ' Pick up any strays you find.'}` : TIPS[leg?.kind ?? field.id] ?? '';
        el.innerHTML = `<h4>${over}</h4><h2>${title}</h2>${team}<p>${tip}</p>`;
        el.classList.remove('play');
        void el.offsetWidth;
        el.classList.add('play');
        sfx.whistle();
      }
    }
  }

  /** The treat you're holding (a button on a phone, a key on a computer) and the powerups you've picked. */
  private treats(d: DogPub | undefined, playing: boolean): void {
    const trick = playing ? d?.trick ?? null : null;
    const key = `${trick}|${d?.uses}|${d?.perks.join()}|${d?.fx}|${playing}`;
    if (key === this.treatKey) return;
    this.treatKey = key;
    const btn = document.querySelector<HTMLElement>('#touch .treat')!;
    btn.hidden = !trick;
    $('treat-key').hidden = !trick;
    // Still working from the last one.
    btn.classList.toggle('busy', !!d?.fx);
    if (trick) {
      btn.innerHTML = `${treatIcon(trick)}<em>${d!.uses}</em>`;
      btn.setAttribute('aria-label', `${TREATS[trick].name}, ${d!.uses} left`);
      $('treat-key').innerHTML = `<kbd>F</kbd> ${treatIcon(trick)}${TREATS[trick].name} <b>&times;${d!.uses}</b>`;
    }
    const perks = d?.perks ?? [];
    $('perks').hidden = !perks.length || !playing;
    $('perks').innerHTML = perks.map((p) => `<span title="${TREATS[p].name}: ${TREATS[p].say}">${treatIcon(p)}</span>`).join('');
  }

  /** A score pop at a point in the world. */
  pop(amount: number, text: string, at: THREE.Vector3 | undefined, camera: THREE.Camera): void {
    const el = document.createElement('div');
    el.className = 'pop';
    el.innerHTML = `<b>+${amount}</b><span>${text}</span>`;
    const p = (at ?? new THREE.Vector3()).clone().setY(1.6).project(camera);
    el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
    el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
    $('pops').appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  /** A word that pops up over a spot in the world and floats away (WOOF!, MEHHH). */
  floatText(text: string, at: THREE.Vector3, camera: THREE.Camera, cls: string): void {
    const p = at.clone().setY(1.4).project(camera);
    if (Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) return;
    const el = document.createElement('div');
    el.className = `float ${cls}`;
    el.textContent = text;
    el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
    el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
    $('pops').appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  toast(text: string, kind = ''): void {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    $('toasts').appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  /** The goat picked you. You get the close-up. */
  naughty(words = 'NAUGHTY'): void {
    const n = $('naughty');
    n.querySelector('.word')!.textContent = words;
    n.classList.toggle('long', words.length > 10);
    n.classList.remove('hidden', 'play');
    void n.offsetWidth;
    n.classList.add('play');
    sfx.naughty();
    clearTimeout(this.naughtyTimer);
    this.naughtyTimer = setTimeout(() => n.classList.add('hidden'), 4200);
  }

  connection(ok: boolean): void {
    $('conn').style.display = ok ? 'none' : '';
  }
}

const TIPS: Record<string, string> = {
  harvest: 'Two tractors, and a gate somebody has left shut. A dog can get round it. Sheep cannot.',
  moor: 'There is no bridge, only a ford, and the river is fast. Cross high. Mind the fox in the mist.',
  snow: 'The post van will not stop for anybody. Look both ways, then all of them at once.',
  valley: 'Get the whole flock to the fold on the green before dark. Mind the goat.',
  brook: 'Sheep won\'t swim. Find a bridge. Mind the mud.',
  lane: 'The north fence is broken and the wind blows that way. Keep downwind of them.',
  billy: 'Three goats, two bridges, a broken fence and a gale. Good luck.',
  riverside: 'Your sheep are on the far bank. Bring them over a bridge.',
  meadow: 'One flock, one pen. Get round behind them and walk them in.',
  orchard: 'Two flocks among the trees, and a goat. Watch your barking.',
  hillside: 'Big field, two flocks, a pond in the way, and wind: sheep downwind of you can smell you.',
  fieldday: 'Both flocks start in the middle. Pen yours. Or make trouble.',
};
