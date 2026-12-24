import { describe, expect, it } from 'vitest';
import { GameRoom } from '../src/server/game';
import { isPenned } from '../src/server/flock';
import { privateView, publicView } from '../src/server/view';
import { levelAt, staminaFor } from '../src/shared/fitness';
import { decodeMe, decodeView, encodeMe, encodeView } from '../src/shared/wire';
import { CAST, MOOD, VALLEY, inside, trackAt } from '../src/shared/valley';
import { DOG, TRACTOR } from '../src/shared/tuning';

const d = VALLEY.drive!;
/** A drive under way with one human dog, parked out of everyone's way. */
function drive(seed = 1) {
  const room = new GameRoom(() => {}, { seed });
  room.message('c1', JSON.stringify({ t: 'hello', token: 'me', look: { name: 'Kyle' } }));
  room.message('c1', JSON.stringify({ t: 'start', mode: 'trials', fillBots: false, course: 'drive' }));
  for (let i = 0; i < 400 && room.phase !== 'playing'; i++) room.tick(0.05);
  room.goats = [];
  const dog = [...room.dogs.values()][0];
  Object.assign(dog, { x: 0, z: 103 });
  const by = (habit: string) => room.sheep.find((s) => s.id === CAST.find((c) => c.habit === habit)!.id)!;
  const put = (x: number, z: number) => room.sheep.forEach((s, i) => Object.assign(s, { x: x + (i % 4) - 1.5, z: z + Math.floor(i / 4), wx: x, wz: z, vx: 0, vz: 0, fear: 0 }));
  const run = (sec: number, each?: () => void) => { for (let t = 0; t < sec; t += 0.05) { each?.(); room.tick(0.05); } };
  return { room, dog, by, put, run };
}

describe('The Long Drive', () => {
  it('is one field with fourteen sheep, five of them named', () => {
    const { room } = drive();
    expect(room.field.id).toBe('valley');
    expect(room.sheep).toHaveLength(14);
    expect(CAST.map((c) => c.id).every((id) => room.sheep.some((s) => s.id === id))).toBe(true);
  });

  it('keeps sheep and dogs inside the valley walls, however hard they are chased', () => {
    const { room, dog, put, run } = drive(3);
    for (const [x, z] of [[-1, 74], [-6, 45], [4, -37], [2, -58]]) {
      put(trackAt(d, z), z);
      Object.assign(dog, { x: trackAt(d, z), z: z + 3 });
      run(6, () => {
        const c = room.sheep[4];
        const l = Math.hypot(c.x - dog.x, c.z - dog.z) || 1;
        Object.assign(dog, { dx: (c.x - dog.x) / l, dz: (c.z - dog.z) / l, wantSprint: true, stamina: 100 });
      });
      for (const o of [...room.sheep, dog]) expect(inside(d, o.x, o.z)).toBeGreaterThan(-0.05);
      expect(Number.isFinite(x)).toBe(true);
    }
  });

  it('Duchess runs for the front when three sheep are ahead of her, and barking never stops her', () => {
    const { room, by, put, run } = drive();
    put(0, 30);
    const s = by('leader');
    Object.assign(s, { x: 0, z: 38, planT: 0 });
    run(0.05);
    expect(s.mood).toBe(MOOD.racing);
    const from = s.z;
    room.noises.push({ kind: 'bark', x: s.x, z: s.z + 3, by: null, power: 1 });
    run(2.5);
    expect(from - s.z).toBeGreaterThan(4);
    run(3);
    expect(s.mood).not.toBe(MOOD.racing);
  });

  it('once one sheep is over the bridge, the rest follow', () => {
    const { room, by, put, run } = drive(2);
    put(8, 3);
    const s = by('leader');
    run(25, () => Object.assign(s, { x: 8, z: -16, vx: 0, vz: 0 }));
    const plain = room.sheep.filter((q) => !CAST.some((c) => c.id === q.id));
    expect(plain.filter((q) => q.z < -8).length).toBeGreaterThanOrEqual(6);
  });

  it('Button trots after a calm dog', () => {
    const { dog, by, put, run } = drive();
    put(0, 60);
    const s = by('lamb');
    Object.assign(s, { x: -5, z: 40 });
    Object.assign(dog, { x: -5, z: 36, dx: 0, dz: 0 });
    run(3);
    expect(Math.hypot(s.x - dog.x, s.z - dog.z)).toBeLessThan(2.6);
    expect(s.mood).toBe(MOOD.following);
  });

  it('bot dogs never get stuck with Button: she tags along, and the flock still gets home', () => {
    for (const seed of [2, 3, 6]) {
      const room = new GameRoom(() => {}, { seed });
      room.message('c1', JSON.stringify({ t: 'hello', token: 'me', look: { name: 'Kyle' } }));
      room.message('c1', JSON.stringify({ t: 'start', mode: 'trials', fillBots: true, course: 'drive' }));
      const out = () => room.sheep.filter((s) => !s.lost && !isPenned(room.field, s));
      const spot = new Map<string, { x: number; z: number; t: number }>();
      let rooted = 0;
      for (let t = 0; t < 330 && room.phase !== 'fieldEnd'; t += 0.05) {
        room.tick(0.05);
        if (room.phase !== 'playing' || out().length < 7) continue;
        for (const q of room.dogs.values()) {
          const s = spot.get(q.id);
          if (!q.bot) continue;
          if (!s || Math.hypot(s.x - q.x, s.z - q.z) > 1) spot.set(q.id, { x: q.x, z: q.z, t });
          else rooted = Math.max(rooted, t - s.t);
        }
      }
      expect(rooted).toBeLessThan(20);
      // Kyle never leaves the farm here, so Button may choose to stay with him.
      expect(out().filter((s) => s.id !== 5)).toHaveLength(0);
    }
  }, 30_000);

  it('Pudding stops for turnips, but not for ever', () => {
    const { by, put, run } = drive();
    put(0, 90);
    const s = by('greedy');
    Object.assign(s, { x: d.tasty[0].x, z: d.tasty[0].z });
    run(3);
    expect(s.mood).toBe(MOOD.eating);
    run(14);
    expect(s.mood).not.toBe(MOOD.eating);
  });

  it('the tractor stops and honks for sheep in the road, and never drives through them', () => {
    const { room, put, run } = drive();
    put(4, d.roads[0].z - 0.5);
    Object.assign(room.traffic[0], { x: -8, dir: 1, rest: 0 });
    let nearest = 99;
    run(4, () => {
      room.sheep.forEach((s, i) => i < 3 && Object.assign(s, { x: 4, z: d.roads[0].z }));
      nearest = Math.min(nearest, 4 - room.traffic[0].x);
    });
    expect(room.traffic[0].stopped).toBe(true);
    expect(room.traffic[0].honks).toBeGreaterThan(0);
    expect(nearest).toBeGreaterThan(TRACTOR.sees * 0.5);
  });

  it('moods, the tractor and the roll call survive the wire', () => {
    const { room, by, run } = drive();
    run(0.1);
    by('loner').mood = MOOD.sneaking;
    room.sheep.forEach((s, i) => i !== 3 && Object.assign(s, { x: (i % 5) - 2, z: -92 }));
    room.timeLeft = 0.2;
    const v = publicView(room);
    const back = decodeView(JSON.parse(JSON.stringify(encodeView(v))));
    expect(back.sheep.map((s) => s.mood ?? 0)).toEqual(v.sheep.map((s) => s.mood ?? 0));
    expect(back.traffic![0].x).toBeCloseTo(v.traffic![0].x, 1);
    run(1);
    const end = decodeView(JSON.parse(JSON.stringify(encodeView(publicView(room)))));
    const roll = end.fieldScores[0][0].roll!;
    expect(roll).toHaveLength(5);
    expect(roll.filter((r) => r.order > 0)).toHaveLength(4);
  });
});

describe('Stamina', () => {
  const sprint = (room: GameRoom, dog: { dx: number; dz: number; wantSprint: boolean }, sec: number) => {
    let ran = 0;
    for (let t = 0; t < sec; t += 0.05) {
      Object.assign(dog, { dx: Math.sin(t * 3), dz: Math.cos(t * 3), wantSprint: true });
      room.tick(0.05);
      if ((dog as unknown as { posture: string }).posture === 'sprint') ran += 0.05;
      else break;
    }
    return ran;
  };

  it('runs out, then needs a breather before the next sprint', () => {
    const { room, dog, run } = drive();
    expect(sprint(room, dog, 10)).toBeLessThan(3);
    expect(dog.winded).toBe(true);
    run(0.5, () => Object.assign(dog, { wantSprint: true, dx: 1 }));
    expect(dog.posture).toBe('walk');
    run(1.5, () => Object.assign(dog, { wantSprint: false, dx: 0 }));
    expect(dog.winded).toBe(false);
  });

  it('a fitter dog sprints longer, and can get fitter mid-run, but not in versus', () => {
    const { room, dog } = drive();
    room.message('c1', JSON.stringify({ t: 'look', look: { ...dog.look, coat: 'cream', fit: 10 } }));
    expect(dog.look.fit).toBe(10);
    expect(dog.look.coat).not.toBe('cream');
    for (let i = 0; i < 100; i++) room.tick(0.05);
    expect(dog.stamina).toBe(180);
    expect(sprint(room, dog, 10)).toBeGreaterThan(4.5);
    expect(staminaFor(10, true)).toBe(DOG.staminaMax);
    expect(staminaFor(999, false)).toBe(180);
    const me = privateView(room, dog);
    expect(decodeMe(JSON.parse(JSON.stringify(encodeMe(me))))).toEqual(me);
    expect(decodeView(JSON.parse(JSON.stringify(encodeView(publicView(room))))).dogs[0].look.fit).toBe(10);
  });

  it('levels come with metres sprinted, the first one quickly', () => {
    expect([0, 149, 150, 449, 450, 8249, 8250, 1e6].map(levelAt)).toEqual([0, 0, 1, 1, 2, 9, 10, 10]);
  });
});
