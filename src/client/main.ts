/**
 * Client entry: joins the room in the URL (or makes one), predicts your own dog's movement,
 * draws the field, and exposes text state for tests (window.__GAME_STATE__, render_game_to_text).
 */
import { currentAt, fieldById, inMud, inWater, nearLowFence, type FieldDef } from '../shared/field';
import { BREEDS, COLLARS, DEFAULT_COAT, barkPitch, coatsFor } from '../shared/looks';
import type { DogPub, Look, PublicView } from '../shared/protocol';
import { TRICK } from '../shared/treats';
import { cleanWear, type Wear } from '../shared/wardrobe';
import { DOG, HAZARD, RIVER } from '../shared/tuning';
import { collide } from '../server/physics';
import { Entities } from './entities';
import { Hud } from './hud';
import { Input, isTouch } from './input';
import { LocalNet } from './local';
import { Online } from './online';
import { Party, SwitchNet } from './party';
import { posesFor, strike } from './dogs/pose';
import { breedScale, dogMesh } from './models';
import { mudCoat, showMud } from './mud';
import { pickDog } from './lobbypack';
import { Net, type NetLike } from './net';
import { audioState, Panels } from './panels';
import { FieldView, followCamera, glLost, glRestored, makeStage } from './scene';
import { sfx } from './sfx';
import { SoundDirector } from './sounds';
import { WeatherView } from './weatherview';
import { Music } from './music';
import { Minimap } from './minimap';
import { IntroTour } from './intro';
import { DriveCamera } from './valley/camera';
import { titleWalk } from './valley/title';
import { PERCH, STAND_DAY, Stand } from './valley/stand';
import { Bones } from './bones';
import { Coach } from './coach';
import { packStrip } from './pack';
import { Fitness } from './stamina';
import { takePortrait } from './portraits';
import { DriveHud } from './valley/hud';
import { groundAt } from './valley/ground';
import { MOOD, VALLEY, trackAt } from '../shared/valley';
import { legId, parseLeg } from '../shared/route';
import { INTRO_SEC } from '../server/round';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import * as THREE from 'three';
import './style.css';
import './home.css';

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

const params = new URLSearchParams(location.search);
// Solo: the whole room runs in this tab with bot dogs. The shareable solo build sets VITE_SOLO.
const solo = import.meta.env.VITE_SOLO === '1' || params.has('solo');
let room = solo ? 'solo' : (params.get('room') ?? '').replace(/[^\w-]/g, '').slice(0, 32);
// The Vercel build plays online rooms through the room relay (the host's tab runs the game); no room in the link means solo.
const online = import.meta.env.VITE_ONLINE === '1' && !solo;
if (!room && !online) {
  room = Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
  params.set('room', room);
  try { history.replaceState(null, '', `?${params}`); } catch { /* sandboxed frame */ }
}
// Your token gets your seat back. Per tab, so a reload keeps it and two tabs are two players; also
// kept on the device, so a new tab after a crash or a browser restart takes it back (unless another
// open tab is using it: each tab marks its token live every couple of seconds). ?as= gives tests
// distinct players.
const tokenKey = `tac-token-${online ? 'online' : room}-${params.get('as') ?? ''}`;
const token = (() => {
  try {
    let t = sessionStorage.getItem(tokenKey);
    if (!t) {
      const saved = localStorage.getItem(tokenKey);
      const live = Number(localStorage.getItem(`tac-live-${saved}`) ?? 0);
      t = saved && Date.now() - live > 6000 ? saved : crypto.randomUUID();
    }
    sessionStorage.setItem(tokenKey, t);
    localStorage.setItem(tokenKey, t);
    return t;
  } catch {
    return crypto.randomUUID();
  }
})();
const markLive = () => {
  try {
    localStorage.setItem(`tac-live-${token}`, String(Date.now()));
  } catch {
    /* no storage */
  }
};
markLive();
setInterval(markLive, 2000);

const NAMES = ['Bramble', 'Nell', 'Moss', 'Pip', 'Fern', 'Tam', 'Juno', 'Skye', 'Bess', 'Rook'];
const bones = new Bones();
let look: Look = (() => {
  try {
    const l = JSON.parse(store.get('tac-dog') ?? '');
    return (BREEDS as readonly string[]).includes(l?.breed) ? { ...l, wear: bones.mine(cleanWear(l.wear)) } : null;
  } catch {
    return null;
  }
})() ?? { name: NAMES[Math.floor(Math.random() * NAMES.length)], breed: 'collie', coat: DEFAULT_COAT.collie, collar: COLLARS[Math.floor(Math.random() * COLLARS.length)], eyes: 'blue' };
// Stamina that gets better with time: it's yours, whichever dog you are today.
const fitness = new Fitness();
look = { ...look, fit: fitness.level };
if (params.get('name')) look = { ...look, name: params.get('name')!.slice(0, 14) };
if (params.get('breed') && (BREEDS as readonly string[]).includes(params.get('breed')!)) look = { ...look, breed: params.get('breed') as Look['breed'], coat: DEFAULT_COAT[params.get('breed') as Look['breed']] };

const lowfx = params.has('lowfx');
const stage = makeStage(document.getElementById('game')!, lowfx, isTouch);
const fieldView = new FieldView(stage, lowfx, isTouch);
const driveCam = new DriveCamera();
const driveHud = new DriveHud();
const entities = new Entities(stage);
entities.sizeOf = breedScale;
entities.pitchOf = barkPitch;
const weather = new WeatherView(stage, lowfx);
const minimap = new Minimap(document.getElementById('minimap') as HTMLCanvasElement);
const tour = new IntroTour(stage);
const hud = new Hud();
const agilityPill = document.getElementById('agility-pill')!;
const input = new Input();
const local = solo || online ? new LocalNet(() => look) : null;
const net = new SwitchNet(local ?? new Net(room, token, () => look));
// The shareable page: friends who have it open can join each other's games over the viewer's live room.
const party = solo && local ? new Party(local, net, () => look, token) : online && local ? new Online(room, token, local, net, () => look) : null;
const coach = new Coach();
document.addEventListener('coach-again', () => coach.again());
const panels = new Panels((m) => net.send(m), look, (l) => { look = l; store.set('tac-dog', JSON.stringify(l)); }, room, solo, party, bones);
if (params.has('meadow')) panels.home = false;
if (party) {
  party.onChange = () => panels.refresh();
  void party.start();
}
// Joining or leaving a friend's game: start your dog afresh from the new room's snapshot.
net.onSwap = () => {
  havePrediction = false;
  lastSent = '';
  panels.refresh();
};
const sounds = new SoundDirector();
const music = new Music();

if (!isTouch) document.getElementById('controls')!.hidden = false;
const muteBtn = document.getElementById('mute')!;
const showAudio = (btn: HTMLElement, on: boolean, name: string) => {
  btn.classList.toggle('is-off', !on);
  btn.querySelector('.lbl')!.textContent = `${name} ${on ? 'on' : 'off'}`;
  btn.setAttribute('aria-pressed', String(on));
  btn.title = `${name} ${on ? 'on' : 'off'}${name === 'Sound' ? ' (M)' : ''}`;
  document.querySelector(`#home .tool[data-v="${name.toLowerCase()}"]`)?.classList.toggle('is-off', !on);
  // The menu's buttons show the same.
  for (const el of document.querySelectorAll<HTMLElement>(`[data-act="toggle"][data-v="${name.toLowerCase()}"]`)) el.classList.toggle('on', on), (el.textContent = `${name}: ${on ? 'on' : 'off'}`);
};
const showMute = () => showAudio(muteBtn, !sfx.muted, 'Sound');
showMute();
input.onMute = () => {
  sfx.toggleMute();
  showMute();
};
muteBtn.addEventListener('click', () => input.onMute());
// Browsers only allow sound after the player interacts (iPhones: when a tap ends, so listen to
// those too; the touch controls cancel the touch's click, so touchend is the one that counts).
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => (sfx.unlock(), music.start()), { capture: true, passive: true });
const musicBtn = document.getElementById('music')!;
const showMusic = () => showAudio(musicBtn, music.on, 'Music');
audioState.sound = () => !sfx.muted;
audioState.music = () => music.on;
showMusic();
musicBtn.addEventListener('click', () => {
  music.setOn(!music.on);
  showMusic();
});
document.addEventListener('audio-shown', () => (showMute(), showMusic()));
// The menu's sound and music buttons.
document.addEventListener('toggle-audio', (e) => {
  if ((e as CustomEvent).detail === 'music') musicBtn.click();
  else input.onMute();
});

input.onBark = () => net.send({ t: 'bark' });
input.onTreat = () => net.send({ t: 'treat' });
bones.onUnlock = (i) => {
  hud.toast(`New in your wardrobe: ${i.name}!`, 'good');
  sfx.treat();
};
input.onEscape = () => (panels.menuOpen = !panels.menuOpen);
document.getElementById('menu-btn')!.addEventListener('click', () => (panels.menuOpen = !panels.menuOpen));

panels.fitness = () => fitness.html();
fitness.onLevel = (n) => {
  panels.setFit(n);
  hud.toast(`${look.name} is getting fitter! Longer sprints from now on.`);
  sfx.agility(6, 8);
};

net.onEvent = (ev) => {
  if (ev.kind === 'naughty') {
    hud.naughty(ev.words);
    music.duck(4);
  }
  if (ev.kind === 'feat') bones.feat(ev.what);
  if (ev.kind === 'got') sfx.treat();
  if (ev.kind === 'toast') hud.toast(ev.text);
  if (ev.kind === 'pop') hud.pop(ev.amount, ev.label, entities.pos.get(net.me?.you ?? ''), stage.camera);
};
entities.onBark = (d, at) => {
  sounds.woof(d, Math.hypot(at.x - predicted.x, at.z - predicted.z));
  hud.floatText(d.look.breed === 'chicken' ? 'BAWK!' : 'WOOF!', at, stage.camera, 'woof');
};
const nearness = (at: { x: number; z: number }) => Math.max(0.12, 1 - Math.hypot(at.x - predicted.x, at.z - predicted.z) / 40);
entities.treats.onUse = (_d, t, at) => {
  const k = nearness(at);
  if (t === 'squeaky') sfx.squeak(k);
  if (t === 'stare') sfx.stare(k);
  if (t === 'sausage') sfx.munch(k);
  if (t === 'rolled') sfx.squelch(k);
  hud.floatText({ squeaky: 'SQUEAK!', stare: 'STAY.', sausage: 'NOM!', rolled: 'POOEY!' }[t], at, stage.camera, `woof ${t}`);
};
entities.treats.onSqueak = (at) => sfx.squeak(nearness(at) * 0.55);
// The agility course: a rising chime per piece, your time at the end.
fieldView.agilityEvents.onStep = (step, of, at) => {
  sfx.agility(step, of);
  if (step < of - 1) hud.floatText(`\u2713 ${step + 1}/${of}`, at, stage.camera, 'agility-step');
};
fieldView.agilityEvents.onWrong = (next, at) => hud.floatText(next === 1 ? 'Start at 1' : `Next: ${next}`, at, stage.camera, 'agility-wrong');
fieldView.agilityEvents.onFinish = (sec, best, at) => {
  hud.floatText(`${sec.toFixed(1)} s!`, at, stage.camera, 'agility');
  hud.toast(best === null ? `Clear round! ${sec.toFixed(1)} s. Run it again to beat it.` : sec < best ? `New best round! ${sec.toFixed(1)} s (was ${best.toFixed(1)})` : `Clear round! ${sec.toFixed(1)} s (best ${best.toFixed(1)})`);
};
entities.onSheepSay = (id, mood, at) => {
  const d = Math.hypot(at.x - predicted.x, at.z - predicted.z);
  if (d > 26) return;
  if (mood === MOOD.bolting) sfx.baa(1, 1.5);
  if (mood === MOOD.following) sfx.baa(0.6, 1.9);
  if (mood === MOOD.sneaking) sfx.baa(0.4, 1.1);
  if (mood === MOOD.swept) (sfx.baa(1, 1.35), sfx.splosh());
  void id;
};
entities.onBleat = (at) => sounds.bleat(Math.hypot(at.x - predicted.x, at.z - predicted.z));

const predicted = { x: 0, z: 0, rot: 0 };
let havePrediction = false;
let puffed = false;
let idleFor = 0;
let lastSent = '';
let sent = 0;
const sendInput = () => {
  const key = `${input.dx},${input.dz},${input.sprint},${input.crouch}`;
  if (key === lastSent) return;
  net.send({ t: 'input', dx: input.dx, dz: input.dz, sprint: input.sprint, crouch: input.crouch });
  lastSent = key;
  sent++;
};
input.onChange = sendInput;
// Still here: say so every few seconds even standing still, so the room can tell a live player
// from a crashed one (whose seat it then gives back when they return).
setInterval(() => {
  if (net.me) net.send({ t: 'input', dx: input.dx, dz: input.dz, sprint: input.sprint, crouch: input.crouch });
}, 3000);
// The lobby: tap (or click) a dog to give it a pat.
const tryPet = (x: number, y: number) => {
  if (net.pub?.phase !== 'lobby' || input.blocked) return;
  const id = pickDog(entities.pos, stage.camera, stage.renderer.domElement, x, y);
  if (id) net.send({ t: 'pet', id });
};
input.onTap = tryPet;
stage.renderer.domElement.addEventListener('click', (e) => tryPet(e.clientX, e.clientY));
// ?diag: a one-line readout of what the controls and the room are doing (it found the iPhone
// negative-touch-id bug). Tap it to hide.
const diag = document.getElementById('diag')!;
diag.hidden = !params.has('diag');
diag.addEventListener('click', () => (diag.hidden = true));
let diagAt = 0;
let frames = 0;
let fps = 0;
let fpsAt = 0;
let last = performance.now();
// Low-effects mode also caps the frame rate, for weak machines and background test clients.
const minFrameMs = lowfx ? 50 : 0;
// Test clients that only need state can skip drawing entirely (?norender).
const noRender = params.has('norender');

function self() {
  return net.pub?.dogs.find((d) => d.id === net.me?.you);
}

/** The main menu: the valley, the flock strolling down it, and (in the dog creator) your dog on its stone. */
const stand = new Stand();
let homeScene: '' | 'walk' | 'dog' = '';
let sceneAt = 0;
function homeFrame(pub: PublicView, now: number, dt: number): void {
  const you = net.me!.you;
  if (party) watchPack(pub, you);
  panels.render(pub, net.me!);
  if (noRender) return;
  const scene = panels.sheet === 'dog' ? 'dog' : 'walk';
  const cut = scene !== homeScene;
  if (cut) [homeScene, sceneAt] = [scene, now];
  fieldView.show(VALLEY, 'trials');
  const walk = titleWalk(pub, you, now / 1000);
  // A cut between scenes: everyone off, then the new cast on, and a quick fade up.
  if (cut) entities.sync({ ...walk.pub, dogs: [], sheep: [] }, you, null, dt, now / 1000);
  const free = freeSpace(document.querySelector(scene === 'dog' ? '.wardrobe' : panels.sheet ? '#lobby' : '#home .sign'), scene === 'dog' ? '#creator header' : panels.sheet ? '' : '#home header');
  // Behind a tall sheet, lift the flock clear of its top edge.
  if (panels.sheet && scene === 'walk' && innerHeight > innerWidth) free.y -= 46;
  stand.set(stage, scene === 'dog');
  entities.perch = scene === 'dog' ? PERCH : 0;
  if (scene === 'dog') {
    panels.creator.tick(dt);
    const shown = panels.creator.wearing(look);
    if (!noLoop) stand.aim(stage, shown, free, dt, cut);
    entities.sync(stand.view(pub, you, shown, panels.creator.turn, panels.creator.pats), you, null, dt, now / 1000);
  } else {
    if (!noLoop) driveCam.title(stage, (x, z) => groundAt(VALLEY, x, z), trackAt(VALLEY.drive!, walk.z), walk.z, now / 1000);
    entities.sync(walk.pub, you, null, dt, now / 1000);
    entities.tidyTags();
  }
  frameFree(free, dt, cut);
  stage.renderer.domElement.style.opacity = String(Math.min(scene === 'dog' ? 1 : walk.fade, (now - sceneAt) / 380));
  const c = stage.camera.position;
  weather.update(pub, c, dt);
  fieldView.valley!.update(stage, pub, null, { x: c.x, z: c.z - 12 }, (w.__day as number) ?? (scene === 'dog' ? STAND_DAY : 0.3), now / 1000, dt, entities.feet());
  if (scene === 'dog') stand.light(stage);
}
function leaveHome(): void {
  homeScene = '';
  stand.set(stage, false);
  entities.perch = 0;
  havePrediction = false;
}

/** When the drive's flyover began, and whether you're looking back for stragglers. */
let introAt = 0;
let introPhase = '';
/** The Long Drive: its camera, light, grass and pointers. */
function driveFrame(pub: PublicView, field: FieldDef, focus: { x: number; z: number }, now: number, dt: number): void {
  const v = fieldView.valley!;
  if (pub.phase === 'intro' && introPhase !== 'intro') introAt = now;
  if (introPhase !== pub.phase && pub.phase === 'intro') driveCam.reset();
  introPhase = pub.phase;
  const fly = pub.phase === 'intro' ? Math.min(1, (now - introAt) / 1000 / (INTRO_SEC - 0.6)) : 1;
  // Running back toward the camera, or most of the flock nearby is behind you: look down.
  const near = pub.sheep.filter((s) => !s.penned && !s.lost && Math.hypot(s.x - focus.x, s.z - focus.z) < 24);
  const behind = near.filter((s) => s.z > focus.z + 2).length;
  const back = pub.phase !== 'playing' ? 0 : input.dz > 0.35 ? 1 : near.length && behind > near.length * 0.5 ? 0.6 : 0;
  if (!noLoop) driveCam.update(stage, focus.x, groundAt(field, focus.x, focus.z), focus.z, back, fly, dt);
  if (pub.phase === 'playing') lastLeft = pub.timeLeft;
  const gone = pub.phase === 'intro' ? 0 : 1 - Math.min(1, lastLeft / field.timeLimit);
  // A road runs from morning to dusk. In The Drove the day carries on from leg to leg: three to a day.
  const leg = parseLeg(field.id);
  const day = leg?.kind === 'drove' ? 0.06 + (0.92 * ((leg.n % 3) + gone)) / 3 : 0.06 + 0.92 * gone;
  // Everyone's resting: get the next road ready behind the card.
  if (leg?.kind === 'drove' && pub.phase === 'fieldEnd') {
    if (!restAt) restAt = now;
    else if (now - restAt > 1500 && readied !== leg.n + 1) {
      readied = leg.n + 1;
      fieldView.prepare(fieldById(legId('drove', leg.seed, leg.n + 1)));
    }
  } else [restAt, readied] = [0, -1];
  v.update(stage, pub, predicted, focus, w.__day as number ?? day, now / 1000, dt, entities.feet());
  stage.hemi.intensity += weather.flash * 1.6;
  stage.sun.intensity += weather.flash * 0.8;
  entities.tidyTags(pub.weather.kind === 'mist' ? 22 : 46);
  v.ripples(dt, pub.dogs.map((d) => [d.id, entities.pos.get(d.id) ?? d] as [string, { x: number; z: number }]), focus);
}
let lastLeft = VALLEY.timeLimit;
let restAt = 0;
let readied = -1;

function frame(now: number) {
  if (now - last < minFrameMs) return void requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const pub = net.pub;
  const me = self();
  input.blocked = !!document.querySelector('#modal:not(.hidden):not(.glance)') || document.activeElement?.tagName === 'INPUT';
  sendInput();
  if (local && net.inner === local) local.pump();
  if (pub && me && net.me && panels.home && pub.phase === 'lobby') homeFrame(pub, now, dt);
  else if (pub && me && net.me) {
    if (homeScene) leaveHome();
    if (stage.renderer.domElement.style.opacity) stage.renderer.domElement.style.opacity = '';
    const field = fieldById(pub.fieldId);
    fieldView.show(field, pub.mode);
    fieldView.update(now / 1000, dt, pub, me.spectator ? null : predicted);
    if (!me.spectator) fieldView.agility?.update(predicted.x, predicted.z, me.down, dt, now, pub.phase === 'lobby');
    // A round of agility going: how far through, and the clock.
    const ag = fieldView.agility?.progress(now);
    agilityPill.hidden = !ag;
    if (ag) agilityPill.textContent = `Agility ${ag.done}/${ag.of} \u00b7 ${ag.sec.toFixed(1)} s`;
    // Predict our own run; ease back toward the server so we never drift far from the truth.
    if (!havePrediction) [predicted.x, predicted.z, predicted.rot, havePrediction] = [me.x, me.z, me.rot, true];
    const len = Math.hypot(input.dx, input.dz);
    const canMove = !me.spectator && !me.frozen && (pub.phase === 'playing' || pub.phase === 'lobby');
    const boots = me.perks.includes('boots');
    const fed = me.fx === 'sausage';
    const sprinting = input.sprint && !input.crouch && (fed || (net.me.stamina > 0 && !net.me.winded));
    if (net.me.winded) {
      input.puffed();
      if (!puffed) hud.floatText('puff puff', new THREE.Vector3(predicted.x, 0.4, predicted.z), stage.camera, 'puffed');
    }
    puffed = net.me.winded;
    if (canMove && len > 0.1) {
      const ground = (boots ? 1 : inMud(field, predicted.x, predicted.z) ? HAZARD.mudSlow : inWater(field, predicted.x, predicted.z) ? HAZARD.wadeSlow : 1) * (nearLowFence(field, predicted.x, predicted.z) < DOG.hopWithin * (sprinting ? 1.5 : 1) ? (sprinting ? DOG.hopSlowSprint : DOG.hopSlow) : 1);
      const speed = (input.crouch ? DOG.crouch : sprinting ? DOG.sprint * (fed ? TRICK.sausageSpeed : 1) : DOG.walk) * ground;
      const k = Math.min(1, len);
      const from = { x: predicted.x, z: predicted.z };
      predicted.x += (input.dx / len) * speed * k * dt;
      predicted.z += (input.dz / len) * speed * k * dt;
      [predicted.x, predicted.z] = collide(field, predicted.x, predicted.z, DOG.radius, { from, gateShut: pub.mode === 'versus' && pub.phase !== 'lobby', water: false, hop: true, shut: pub.shut });
      predicted.rot = Math.atan2(input.dx, input.dz);
      if (sprinting) fitness.ran(Math.hypot(predicted.x - from.x, predicted.z - from.z));
      idleFor = 0;
    } else idleFor += dt;
    const flow = pub.phase === 'playing' && !boots ? currentAt(field, predicted.x, predicted.z) : null;
    if (flow) [predicted.x, predicted.z] = [predicted.x + flow.x * RIVER.dog * dt, predicted.z + flow.z * RIVER.dog * dt];
    const err = Math.hypot(predicted.x - me.x, predicted.z - me.z);
    const pull = err > 2.5 || !canMove ? 1 - Math.exp(-dt * 10) : 1 - Math.exp(-dt * 4);
    predicted.x += (me.x - predicted.x) * pull;
    predicted.z += (me.z - predicted.z) * pull;
    // Not steering: face the way the server says (your last move, or the autopilot's).
    if (!canMove || len <= 0.1) predicted.rot = me.rot;
    entities.sync(pub, me.id, me.spectator ? null : predicted, dt, now / 1000);
    sounds.update(pub, net.me, dt, now);
    // Spectators watch the flock; everyone else follows their dog. Standing still in the lobby
    // brings the camera in close, to admire your dog.
    // A new field opens with a tour: the pen, the sheep, then your dog.
    const drive = !!field.drive;
    const touring = drive ? null : tour.focus(pub, field, predicted, now);
    const focus = touring ?? (me.spectator ? centroid(pub.sheep) ?? predicted : predicted);
    const close = pub.phase === 'lobby' && idleFor > 1.2;
    if (!noLoop && !drive) followCamera(stage, focus.x, focus.z, dt, close, !!touring);
    frameFree(null, dt);
    weather.update(pub, focus, dt, drive ? groundAt(field, focus.x, focus.z) : 0, field.drive?.land === 'snow');
    if (drive) driveFrame(pub, field, focus, now, dt);
    driveHud.update(pub, drive ? field : null, (id) => entities.sheepPos.get(id), stage.camera, now);
    hud.place = driveHud.place;
    fieldView.ripples(dt, pub.dogs.map((d) => [d.id, entities.pos.get(d.id) ?? d] as [string, { x: number; z: number }]), weather.wet, focus);
    music.setRain(pub.phase !== 'lobby' && (pub.weather.kind === 'rain' || pub.weather.kind === 'storm'));
    minimap.draw(pub, field, me.id, now);
    hud.update(pub, net.me);
    input.setBarkReady(net.me.barkReady);
    coach.update(pub, me.id, dt);
    if (party) watchPack(pub, net.me.you);
    packStrip(pub, net.me.you);
    panels.render(pub, net.me);
  }
  hud.connection(net.connected && !!pub);
  if (!noRender) {
    takePortrait(stage);
    stage.renderer.render(stage.scene, stage.camera);
    stage.labels.render(stage.scene, stage.camera);
  }
  stage.renderer.domElement.dataset.ready = pub ? '1' : '0';
  frames++;
  if (now - fpsAt > 1000) {
    // Not while hidden, or just back: those seconds say nothing about the device.
    if (now - fpsAt < 1300 && !w.__steady) fieldView.valley?.ease(frames, stage);
    [fps, frames, fpsAt] = [frames, 0, now];
  }
  if (!diag.hidden && now - diagAt > 250 && pub && me) {
    diagAt = now;
    const srv = local && net.inner === local ? [...local.room.dogs.values()].find((d) => d.id === me.id) : null;
    diag.textContent = `${input.debug()} | sent ${sent} | room dx ${srv ? `${srv.dx.toFixed(2)},${srv.dz.toFixed(2)}` : '?'} | dog ${me.x.toFixed(1)},${me.z.toFixed(1)} ${me.frozen ? 'frozen' : me.down ? 'down' : me.posture}${me.spectator ? ' SPECTATOR' : ''} | me ${predicted.x.toFixed(1)},${predicted.z.toFixed(1)} | ${pub.phase} | ${fps} fps${local ? ` | ticks ${local.ticks}` : ''}${party ? ` | net ${party.state} ${party.key()}` : ''} | gl ${stage.renderer.getContext().isContextLost() ? 'LOST' : 'ok'} lost ${glLost}/${glRestored} draws ${stage.renderer.info.render.calls} | sheep0 ${pub.sheep[0] ? pub.sheep[0].x.toFixed(1) : '-'}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** The part of the screen a menu leaves clear: beside it on a wide screen, above it on a tall one, under the heading. */
interface Free { x: number; y: number; w: number; h: number }
function freeSpace(ui: Element | null, head: string): Free {
  const [W, H] = [innerWidth, innerHeight];
  const r = ui?.getBoundingClientRect();
  const tall = H > W;
  const top = head && (tall || head.startsWith('#creator')) ? Math.min(H * 0.3, document.querySelector(head)?.getBoundingClientRect().bottom ?? 0) : 0;
  if (!r || !r.width) return { x: 0, y: top, w: W, h: H - top };
  if (tall) return { x: 0, y: top, w: W, h: Math.max(H * 0.2, r.top - top) };
  return { x: r.right, y: top, w: Math.max(W * 0.3, W - r.right), h: H - top };
}

/** Slide the camera's view so its middle lands in the middle of the free space (or back to the middle: null). */
const viewShift = { x: 0, y: 0 };
function frameFree(free: Free | null, dt: number, cut = false): void {
  const w = stage.renderer.domElement.clientWidth;
  const h = stage.renderer.domElement.clientHeight;
  const [tx, ty] = free ? [w / 2 - (free.x + free.w / 2), h / 2 - (free.y + free.h / 2)] : [0, 0];
  const k = cut ? 1 : 1 - Math.exp(-dt * 6);
  viewShift.x += (tx - viewShift.x) * k;
  viewShift.y += (ty - viewShift.y) * k;
  if (Math.abs(viewShift.x) < 0.5 && Math.abs(viewShift.y) < 0.5 && !free) {
    if (stage.camera.view?.enabled) stage.camera.clearViewOffset();
    return;
  }
  stage.camera.setViewOffset(w, h, viewShift.x, viewShift.y, w, h);
}

/** Friends coming and going: a pop-up and a whistle, so you notice someone joined your pack. */
let packIds: Map<string, string> | null = null;
let packRoom: unknown = null;
function watchPack(pub: NonNullable<typeof net.pub>, you: string): void {
  const now = new Map(pub.dogs.filter((d) => !d.bot && d.connected).map((d) => [d.id, d.look.name]));
  // A new room (joined someone, or went back to your own) starts a fresh list.
  if (packRoom !== net.inner) [packIds, packRoom] = [null, net.inner];
  if (packIds) {
    for (const [id, name] of now) if (!packIds.has(id) && id !== you) (hud.toast(`${name} joined your pack!`), sfx.whistle());
    for (const [id, name] of packIds) if (!now.has(id) && id !== you) hud.toast(`${name} left`);
  }
  packIds = now;
}

function centroid(s: { x: number; z: number }[]): { x: number; z: number } | null {
  if (!s.length) return null;
  return { x: s.reduce((a, o) => a + o.x, 0) / s.length, z: s.reduce((a, o) => a + o.z, 0) / s.length };
}

// Text state for agents and tests: assert on this, not on pixels.
const w = window as unknown as Record<string, unknown>;
Object.defineProperty(w, '__GAME_STATE__', { get: () => ({ pub: net.pub, me: net.me, connected: net.connected, room }) });
w.render_game_to_text = () => {
  const pub = net.pub;
  if (!pub || !net.me) return JSON.stringify({ error: 'not_ready' });
  const s = self();
  return JSON.stringify({
    phase: pub.phase, mode: pub.mode, field: `${pub.fieldIdx + 1}/${pub.fieldCount} ${pub.fieldId}`, timeLeft: pub.timeLeft,
    you: s?.look.name, breed: s?.look.breed, team: s?.team, posture: s?.frozen ? 'frozen' : s?.down ? 'down' : s?.posture, stamina: net.me.stamina, barkReady: net.me.barkReady,
    penned: `${pub.sheep.filter((q) => q.penned).length}/${pub.sheep.length}`, goats: pub.goats.map((g) => `${g.mood} annoy=${g.annoy}`), wind: `${pub.wind.s}`, lost: pub.sheep.filter((q) => q.lost).length,
    dogs: pub.dogs.length, scores: pub.fieldScores.map((f) => f.map((q) => q.score)),
  });
};
if (local) {
  w.__solo_room = local.room;
  w.__pause = (on = true) => (local.paused = on);
  w.__party = party;
}
w.__debug_naughty = (words?: string) => hud.naughty(words);
w.__music = music;
w.__stage = stage;
w.__game_actions__ = { send: (m: Parameters<NetLike['send']>[0]) => net.send(m), predicted: () => ({ ...predicted }) };
/** Screenshots: put the camera anywhere (it stops following your dog). `__camera()` gives it back. */
w.__camera = (...v: number[]) => {
  noLoop = v.length > 0;
  if (!noLoop) return;
  stage.camera.clearViewOffset();
  stage.camera.position.set(v[0], v[1], v[2]);
  stage.camera.lookAt(v[3] ?? 0, v[4] ?? 0, v[5] ?? 0);
};
/** Tests: where a dog is on screen (to tap or click it). */
w.__dogOnScreen = (id: string) => {
  const p = entities.pos.get(id);
  if (!p) return null;
  const v = p.clone().setY(0.55).project(stage.camera);
  const r = stage.renderer.domElement.getBoundingClientRect();
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
};

/** Art review: every breed (or these) on one sheet, as a picture. scripts/dog-sheet.cjs saves it. */
w.__dogsheet = (list: string[] | null, angle = 0.75, pose = 'walk', coats: string[] | null = null, wears: Wear[] | null = null) => {
  const all = (list ?? [...BREEDS]).flatMap((breed) => (coats ?? [DEFAULT_COAT[breed as Look['breed']]]).flatMap((coat) => (wears ?? [undefined]).map((wear) => ({ breed, coat, wear }))));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d5e3b6');
  const sun = new THREE.DirectionalLight('#fff0d0', 3);
  sun.position.set(-4, 7, 7);
  scene.add(new THREE.HemisphereLight('#f2f6ff', '#a9b981', 2), sun);
  const cols = Math.min(all.length, all.length > 9 ? 6 : all.length > 4 ? 3 : all.length);
  const rows = Math.ceil(all.length / cols);
  all.forEach(({ breed, coat, wear }, i) => {
    const rig = dogMesh({ name: breed, breed: breed as Look['breed'], coat, collar: COLLARS[i % COLLARS.length], eyes: ['collie', 'husky', 'aussie'].includes(breed) ? 'blue' : 'brown', wear });
    rig.root.position.set((i % cols) * 1.5, -Math.floor(i / cols) * 1.45, 0);
    rig.root.rotation.y = angle;
    strike(rig, posesFor(rig.frame)[pose]);
    scene.add(rig.root);
  });
  const [W, H] = [cols * 1.5, rows * 1.45];
  const px = Math.min(1600 / W, 1000 / H);
  const r = stage.renderer;
  r.setPixelRatio(1);
  r.setSize(Math.round(W * px), Math.round(H * px));
  const cam = new THREE.PerspectiveCamera(12, W / H, 0.1, 100);
  const far = H / (2 * Math.tan((6 * Math.PI) / 180));
  cam.position.set(W / 2 - 0.75, 1.16 - H / 2 + far * 0.13, far);
  cam.lookAt(W / 2 - 0.75, 1.16 - H / 2, 0);
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
let noLoop = false;
