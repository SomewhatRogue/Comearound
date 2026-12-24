import { describe, expect, it } from 'vitest';
import { GameRoom } from '../src/server/game';
import { publicView } from '../src/server/view';
import { restoreRoom, saveFromView } from '../src/server/resume';
import { fieldById } from '../src/shared/field';
import { DROVE_MAX, DROVE_START, legField, legId, needFor, troublesOf, waveOf, type RouteKind } from '../src/shared/route';
import { MOOD, STRAY_ID, castOf, inside, leftAt, rightAt, trackAt } from '../src/shared/valley';
import { decodeView, encodeView } from '../src/shared/wire';

/** A road under way with one human dog, stood in the yard. `leg`: how far down The Drove to start. */
function road(course: RouteKind, seed = 1, leg = 0) {
  const room = new GameRoom(() => {}, { seed });
  room.message('c1', JSON.stringify({ t: 'hello', token: 'me', look: { name: 'Kyle' } }));
  room.message('c1', JSON.stringify({ t: 'start', mode: 'trials', fillBots: false, course }));
  if (leg) {
    room.fieldIdx = leg - 1;
    home(room, DROVE_MAX);
    [room.phase, room.timeLeft] = ['fieldEnd', 0];
    room.tick(0.05);
  }
  for (let i = 0; i < 400 && room.phase !== 'playing'; i++) room.tick(0.05);
  const dog = [...room.dogs.values()][0];
  const run = (sec: number, each?: () => void) => { for (let t = 0; t < sec; t += 0.05) { each?.(); room.tick(0.05); } };
  const flock = () => room.sheep.filter((s) => s.mood !== MOOD.waiting);
  return { room, dog, run, flock };
}
/** The first `n` of them into the fold (cloning some if there aren't enough), the rest left up the road. */
function home(room: GameRoom, n: number): void {
  while (room.sheep.length < n) room.sheep.push({ ...room.sheep[0], id: 60 + room.sheep.length });
  room.sheep.forEach((s, i) => Object.assign(s, i < n ? { mood: MOOD.none, x: Math.cos(i * 2.4) * 2.6, z: -92 + Math.sin(i * 2.4) * 2.6, vx: 0, vz: 0 } : { mood: MOOD.none, x: 0, z: 60 }));
}

describe('Generated roads', () => {
  it('are the same for everybody, from the id alone, and different every time', () => {
    const id = legId('drove', 4821, 6);
    const mine = JSON.stringify(legField(id));
    for (let i = 0; i < 12; i++) legField(legId('drove', 99, i)); // push it out of the cache
    expect(JSON.stringify(legField(id))).toBe(mine);
    expect(JSON.stringify(legField(legId('drove', 4822, 6)))).not.toBe(mine);
  });

  it('can always be walked: wide enough all the way, nothing on the track, everything inside the walls', () => {
    for (const kind of ['harvest', 'moor', 'snow', 'drove'] as const) for (let seed = 1; seed < 9; seed++) for (const n of kind === 'drove' ? [0, 1, 4, 9, 15, 40] : [0]) {
      const f = legField(legId(kind, seed * 97, n))!;
      const d = f.drive!;
      for (let z = 80; z > -84; z--) {
        expect(rightAt(d, z) - leftAt(d, z), `${f.id} width at ${z}`).toBeGreaterThan(6.4);
        expect(inside(d, trackAt(d, z), z), `${f.id} track at ${z}`).toBeGreaterThan(1.5);
      }
      for (const o of f.flocks) expect(inside(d, o.x, o.z), `${f.id} flock`).toBeGreaterThan(1);
    }
  });

  it('The Drove adds one new trouble a leg, asks for more sheep as it goes, and gives less time', () => {
    const met = Array.from({ length: 17 }, (_, n) => troublesOf('drove', 5, n).fresh).filter(Boolean);
    expect(met).toHaveLength(13);
    expect(new Set(met).size).toBe(13);
    // What comes after the first wave is different from run to run.
    expect(new Set([1, 2, 3, 4, 5, 6].map((s) => troublesOf('drove', s, 5).fresh)).size).toBeGreaterThan(2);
    for (let n = 1; n < 30; n++) expect(needFor(n)).toBeGreaterThanOrEqual(needFor(n - 1));
    expect(needFor(60)).toBeLessThan(DROVE_MAX);
    expect(legField(legId('drove', 5, 14))!.timeLimit).toBeLessThan(legField(legId('drove', 5, 0))!.timeLimit);
  });
});

describe('Strays', () => {
  it('wait where they are, do not count, and join when a dog comes for them', () => {
    const { room, dog, run } = road('harvest', 4);
    const stray = room.sheep.find((s) => s.mood === MOOD.waiting)!;
    expect(stray.id).toBeGreaterThanOrEqual(STRAY_ID);
    expect(castOf(stray.id)).toBeTruthy();
    const at = { x: stray.x, z: stray.z };
    run(5);
    expect(Math.hypot(stray.x - at.x, stray.z - at.z)).toBeLessThan(1);
    expect(stray.mood).toBe(MOOD.waiting);
    Object.assign(dog, { x: at.x, z: at.z + 2.5 });
    run(0.2);
    expect(stray.mood).not.toBe(MOOD.waiting);
  });
});

describe('The post van', () => {
  it('does not stop, and bumps two at most each time through', () => {
    const { room, dog, run, flock } = road('snow', 3);
    room.foxes = [];
    const van = room.traffic.find((t) => t.kind === 'van')!;
    Object.assign(dog, { x: 0, z: 103 });
    flock().forEach((s, i) => Object.assign(s, { x: trackAt(room.field.drive!, van.z) + (i % 5) - 2, z: van.z + (i % 3) - 1, wx: 0, wz: van.z }));
    Object.assign(van, { x: -26, dir: 1, rest: 0, bumped: 0 });
    run(3);
    const bumped = room.sheep.filter((s) => s.lost && s.mood === MOOD.bumped).length;
    expect(van.x).toBeGreaterThan(8);
    expect(bumped).toBeGreaterThan(0);
    expect(bumped).toBeLessThanOrEqual(2);
  });
});

describe('The fox', () => {
  /** One sheep on her own with a fox bearing down on her. */
  function hunt() {
    const all = road('moor', 5);
    const { room, dog, flock } = all;
    room.goats = [];
    const z = 30;
    const x = trackAt(room.field.drive!, z);
    flock().forEach((s, i) => Object.assign(s, { x: (i % 4) - 2, z: 94 + (i % 3) }));
    const her = flock()[8];
    Object.assign(her, { x, z, wx: x, wz: z });
    Object.assign(room.foxes[0], { x: x - 5, z, mood: 'stalk', t: 0 });
    Object.assign(dog, { x: 0, z: 100 });
    return { ...all, her, fox: room.foxes[0] };
  }

  it('takes one who strayed too far, and gets away with her if nobody comes', () => {
    const { run, her, fox } = hunt();
    let had = false;
    run(22, () => { had ||= fox.mood === 'drag'; });
    expect(had).toBe(true);
    expect(her.lost).toBe(true);
  });

  it('lets go when a dog barks at it', () => {
    const { room, run, her, fox } = hunt();
    for (let i = 0; i < 240 && fox.mood !== 'drag'; i++) room.tick(0.05);
    expect(her.mood).toBe(MOOD.carried);
    room.noises.push({ kind: 'bark', x: her.x + 5, z: her.z, by: null, power: 1 });
    room.tick(0.05);
    expect(her.mood).not.toBe(MOOD.carried);
    expect(fox.mood).toBe('run');
    run(3);
    expect(her.lost).toBe(false);
  });
});

describe('The shut gate', () => {
  const up = () => {
    const all = road('harvest', 4);
    const { room, dog, flock } = all;
    [room.goats, room.traffic] = [[], []];
    const g = room.field.drive!.gate!;
    flock().forEach((s, i) => Object.assign(s, { x: g.x + (i % 5) - 2, z: g.z + 3 + Math.floor(i / 5), wx: g.x, wz: g.z + 4, vx: 0, vz: 0, fear: 0 }));
    return { ...all, g, dog };
  };
  it('holds sheep and dogs, however hard they are pushed', () => {
    const { room, dog, run, flock, g } = up();
    Object.assign(dog, { x: g.x, z: g.z + 9 });
    run(8, () => Object.assign(dog, { dx: Math.sin(room.clock) * 0.4, dz: -1, wantSprint: true, stamina: 100 }));
    expect(flock().every((s) => s.z > g.z)).toBe(true);
    expect(dog.z).toBeGreaterThan(g.z);
    expect(room.shut).toBe(true);
  });
  it('opens when a dog has run the jumps, wherever in the strip it starts from, and rung the bell', () => {
    for (const off of [-1.5, 0, 1.4]) {
      const { room, dog, run, g } = up();
      Object.assign(dog, { x: g.run.x + off, z: g.run.from + 3 });
      run(9, () => Object.assign(dog, { dx: 0, dz: dog.z > g.run.to - 1.4 ? -1 : 0 }));
      expect(dog.z, `through the strip from ${off}`).toBeLessThan(g.run.to - 1);
      run(6, () => {
        const past = Math.abs(dog.x - g.run.x) > g.run.half + 1;
        const to = past ? g.bell : { x: g.run.x + Math.sign(g.bell.x - g.run.x) * (g.run.half + 1.8), z: g.run.to - 1.4 };
        const l = Math.hypot(to.x - dog.x, to.z - dog.z) || 1;
        Object.assign(dog, { dx: (to.x - dog.x) / l, dz: (to.z - dog.z) / l });
      });
      expect(room.shut).toBe(false);
    }
  });
  it('never lets a sheep down the dogs\' way round', () => {
    const { room, dog, run, flock, g } = up();
    flock().forEach((s, i) => Object.assign(s, { x: g.run.x + (i % 3) - 1, z: g.run.from + 1.5 + Math.floor(i / 3) * 0.7 }));
    Object.assign(dog, { x: g.run.x, z: g.run.from + 9 });
    run(6, () => Object.assign(dog, { dx: 0, dz: dog.z > g.run.from + 4 ? -1 : 0, wantSprint: true, stamina: 100 }));
    expect(flock().every((s) => s.z > g.z)).toBe(true);
    void room;
  });
});

describe('A river in a hurry', () => {
  it('carries a sheep who dawdles off the ford, and washes her up downstream inside the walls', () => {
    const { room, dog, run, flock } = road('moor', 5);
    [room.goats, room.foxes] = [[], []];
    const s = room.field.streams![0];
    const ford = s.bridges[0];
    const down = Math.sign(s.current!);
    Object.assign(dog, { x: 0, z: 103 });
    const her = flock()[7];
    Object.assign(her, { x: ford.x + down * (ford.w / 2 - 1.5), z: ford.z, vx: 0, vz: 0 });
    run(1.2, () => { if (her.mood !== MOOD.swept) her.z = ford.z; });
    expect(her.mood).toBe(MOOD.swept);
    run(6);
    expect(her.mood).not.toBe(MOOD.swept);
    expect(her.lost).toBe(false);
    expect((her.x - ford.x) * down).toBeGreaterThan(ford.w / 2);
    expect(inside(room.field.drive!, her.x, her.z)).toBeGreaterThan(1);
  });
});

describe('Weather on the road', () => {
  it('comes down where the flock is, and clears once they are through', () => {
    const { room, dog, run, flock } = road('moor', 5);
    [room.goats, room.foxes] = [[], []];
    Object.assign(dog, { x: 0, z: 103 });
    const sky = room.field.drive!.skies![0];
    const put = (z: number) => flock().forEach((s, i) => Object.assign(s, { x: trackAt(room.field.drive!, z) + (i % 4) - 2, z: z + (i % 3), vx: 0, vz: 0 }));
    put(sky.hi + 14);
    run(0.1);
    expect(room.weather.kind).toBe('clear');
    put((sky.hi + sky.lo) / 2);
    run(0.1);
    expect(room.weather.kind).toBe('mist');
    put(sky.lo - 8);
    run(0.1);
    expect(room.weather.kind).toBe('clear');
  });
});

describe('The Drove', () => {
  it('goes in waves: it builds, a rough one, then a quiet one with nothing on it but strays', () => {
    for (const seed of [3, 71, 905]) for (let w = 0; w < 4; w++) {
      const at = (k: number) => troublesOf('drove', seed, w * 5 + k);
      expect(waveOf(w * 5 + 4)).toBe('quiet');
      expect(at(4).set.size).toBe(0);
      expect(at(3).set.size).toBeGreaterThanOrEqual(2);
      expect(needFor(w * 5 + 4)).toBe(needFor(w * 5 + 3));
      expect(legField(legId('drove', seed, w * 5 + 4))!.flocks.filter((f) => f.stray).length).toBeGreaterThanOrEqual(4);
    }
  });


  it('carries whoever got home to the next leg, by name, and picks up where the road left off', () => {
    const { room, run } = road('drove', 2);
    expect(room.sheep.filter((s) => s.mood !== MOOD.waiting)).toHaveLength(DROVE_START);
    const [seed, to] = [room.seed, room.field.drive!.to];
    home(room, 9);
    const kept = room.sheep.slice(0, 9).map((s) => s.id).sort();
    room.timeLeft = 0.01;
    run(0.1);
    expect(room.phase).toBe('fieldEnd');
    run(10);
    expect(room.fieldIdx).toBe(1);
    expect(room.seed).toBe(seed);
    expect(room.field.drive!.from).toBe(to);
    expect(room.sheep.filter((s) => s.mood !== MOOD.waiting).map((s) => s.id).sort()).toEqual(kept);
  });

  it('ends when too few get through, and never has more on the road than it can hold', () => {
    const { room, run } = road('drove', 2, 4);
    expect(room.fieldIdx).toBe(4);
    expect(room.sheep.filter((s) => s.mood !== MOOD.waiting).length).toBeLessThanOrEqual(DROVE_MAX);
    home(room, needFor(4) - 1);
    room.timeLeft = 0.01;
    run(11);
    expect(room.phase).toBe('results');
    expect(room.fieldScores).not.toHaveLength(0);
  });

  it('gives a last call when time runs out with enough of them on the green', () => {
    const { room, run } = road('drove', 2);
    room.sheep.forEach((s, i) => Object.assign(s, { mood: MOOD.none, x: (i % 5) - 2, z: -76 + (i % 3) }));
    room.timeLeft = 0.01;
    run(0.1);
    expect(room.phase).toBe('playing');
    expect(room.timeLeft).toBeGreaterThan(15);
    room.sheep.forEach((s) => Object.assign(s, { x: 0, z: 40 }));
    room.timeLeft = 0.01;
    run(0.1);
    expect(room.phase).toBe('fieldEnd');
  });

  it('survives the trip to another player and the host leaving halfway', () => {
    const { room, run } = road('drove', 6, 5);
    run(2);
    const pub = publicView(room);
    const got = decodeView(JSON.parse(JSON.stringify(encodeView(pub))));
    expect(got.traffic?.map((t) => [t.kind, Math.round(t.z)])).toEqual(pub.traffic?.map((t) => [t.kind, Math.round(t.z)]));
    expect(got.foxes?.length ?? 0).toBe(pub.foxes?.length ?? 0);
    expect(got.sheep.map((s) => [s.id, s.mood])).toEqual(pub.sheep.map((s) => [s.id, s.mood]));
    expect(fieldById(got.fieldId).name).toBe(room.field.name);
    const next = new GameRoom(() => {}, { seed: 77 });
    restoreRoom(next, saveFromView(got, got.dogs[0].id, 'me')!, ['me']);
    expect(next.field.id).toBe(room.field.id);
    expect(next.fieldIdx).toBe(5);
    expect(next.sheep.map((s) => s.id)).toEqual(room.sheep.map((s) => s.id));
    expect(next.phase).toBe('playing');
    for (let i = 0; i < 100; i++) next.tick(0.05);
    expect(next.sheep.every((s) => Number.isFinite(s.x))).toBe(true);
  });
});
