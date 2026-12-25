import { describe, expect, it } from 'vitest';
import { GameRoom } from '../src/server/game';
import { privateView, publicView } from '../src/server/view';
import { restoreRoom, saveFromView, saveRoom } from '../src/server/resume';
import { PERKS, TREATS, TRICKS, offerFor, packPerks, unpackPerks, type Treat } from '../src/shared/treats';
import { WARDROBE, bonesFor, cleanWear, inSlot, packWear, unpackWear, SLOTS } from '../src/shared/wardrobe';
import { MOOD, trackAt } from '../src/shared/valley';
import { needFor } from '../src/shared/route';
import { decodeMe, decodeView, encodeMe, encodeView } from '../src/shared/wire';

function drove(names = ['Kyle'], seed = 3) {
  const room = new GameRoom(() => {}, { seed });
  names.forEach((n, i) => room.message(`c${i}`, JSON.stringify({ t: 'hello', token: `t${i}`, look: { name: n } })));
  room.message('c0', JSON.stringify({ t: 'start', mode: 'trials', fillBots: false, course: 'drove' }));
  for (let i = 0; i < 400 && room.phase !== 'playing'; i++) room.tick(0.05);
  const dogs = [...room.dogs.values()];
  const run = (sec: number, each?: () => void) => { for (let t = 0; t < sec; t += 0.05) { each?.(); room.tick(0.05); } };
  /** The first n into the fold, time up. */
  const rest = (n = 99) => {
    room.sheep.forEach((s, i) => Object.assign(s, { mood: MOOD.none, lost: false, x: i < n ? Math.cos(i * 2.4) * 2.6 : 0, z: i < n ? -92 + Math.sin(i * 2.4) * 2.6 : 60 }));
    [room.timeLeft, room.lastCall] = [0.01, true];
    run(0.1);
  };
  return { room, dogs, run, rest };
}
/** Everyone in one spot in the open, calm, and the dogs well away. */
function gather(room: GameRoom, z = 50) {
  const x = trackAt(room.field.drive!, z);
  room.sheep = room.sheep.filter((s) => s.mood !== MOOD.waiting);
  [room.foxes, room.goats] = [[], []];
  room.sheep.forEach((s, i) => Object.assign(s, { x: x + (i % 4) - 1.5, z: z + Math.floor(i / 4), vx: 0, vz: 0, wx: x, wz: z, fear: 0, startle: 0 }));
  return { x, z };
}
const mean = (room: GameRoom, k: 'x' | 'z') => room.sheep.reduce((n, s) => n + s[k], 0) / room.sheep.length;

describe('Choosing at a rest', () => {
  it('offers three different treats, one of them to use, and never a powerup you have', () => {
    for (let seed = 1; seed < 60; seed++) for (let n = 0; n < 9; n++) {
      const have = PERKS.slice(0, n % 8);
      const o = offerFor(seed, n, 'p1', have, n);
      expect(o).toHaveLength(3);
      expect(new Set(o).size).toBe(3);
      expect(o.some((t) => (TRICKS as string[]).includes(t))).toBe(true);
      expect(o.some((t) => (have as string[]).includes(t))).toBe(false);
    }
  });

  it('gives each player their own, waits for everybody, then gets going', () => {
    const { room, dogs, run, rest } = drove(['Kyle', 'Sam']);
    rest();
    expect(room.phase).toBe('fieldEnd');
    expect(room.timeLeft).toBeGreaterThan(12);
    const [a, b] = dogs.map((d) => privateView(room, d).offer!);
    room.message('c0', JSON.stringify({ t: 'pick', v: 'nonsense' }));
    expect(dogs[0].picked).toBeNull();
    room.message('c0', JSON.stringify({ t: 'pick', v: a[1] }));
    room.message('c0', JSON.stringify({ t: 'pick', v: a[2] }));
    expect(dogs[0].picked).toBe(a[1]);
    run(1);
    expect(room.timeLeft).toBeGreaterThan(10);
    room.message('c1', JSON.stringify({ t: 'pick', v: b[0] }));
    run(3.3);
    expect(room.phase).toBe('intro');
    expect(room.fieldIdx).toBe(1);
  });

  it('picks the first for anybody who could not decide', () => {
    const { room, dogs, run, rest } = drove();
    rest();
    const first = privateView(room, dogs[0]).offer![0];
    run(19);
    expect(room.fieldIdx).toBe(1);
    const [d] = dogs;
    expect(first === 'tin' || (d.perks as Treat[]).includes(first) || d.trick === first).toBe(true);
  });

  it('is only for those who got through: no rest if the drove is over', () => {
    const { room, dogs, rest } = drove();
    rest(needFor(0) - 1);
    expect(room.resting).toBe(false);
    expect(privateView(room, dogs[0]).offer).toBeUndefined();
  });

  it('the biscuit tin brings back two who were left behind', () => {
    const { room, dogs, run, rest } = drove();
    rest(8);
    const left = room.sheep.slice(8).map((s) => s.id);
    dogs[0].offered = ['tin', 'squeaky', 'boots'];
    room.message('c0', JSON.stringify({ t: 'pick', v: 'tin' }));
    run(4);
    const now = room.sheep.filter((s) => s.mood !== MOOD.waiting).map((s) => s.id);
    expect(now).toHaveLength(10);
    expect(now.filter((id) => left.includes(id))).toHaveLength(2);
  });

  it('every run starts with nothing', () => {
    const { room, dogs } = drove();
    Object.assign(dogs[0], { perks: ['boots'], trick: 'stare', uses: 2 });
    room.phase = 'results';
    room.message('c0', JSON.stringify({ t: 'start', mode: 'trials', fillBots: false, course: 'drove' }));
    expect(dogs[0].perks).toEqual([]);
    expect(dogs[0].trick).toBeNull();
  });
});

describe('Using one', () => {
  const hold = (t: Treat) => {
    const all = drove();
    Object.assign(all.dogs[0], { trick: t, uses: 2 });
    return { ...all, dog: all.dogs[0], use: () => all.room.message('c0', JSON.stringify({ t: 'treat' })) };
  };

  it('Squeaky Toy: the flock comes to you', () => {
    const { room, dog, run, use } = hold('squeaky');
    const at = gather(room);
    Object.assign(dog, { x: at.x, z: at.z - 11 });
    use();
    run(4);
    expect(mean(room, 'z')).toBeLessThan(at.z - 3);
    expect(dog.uses).toBe(1);
    expect(dog.used).toBe(1);
  });

  it('The Stare: nobody moves, even with a dog running at them', () => {
    const { room, dog, run, use } = hold('stare');
    const at = gather(room);
    Object.assign(dog, { x: at.x, z: at.z + 8 });
    use();
    run(0.6);
    const z = mean(room, 'z');
    run(3, () => Object.assign(dog, { dx: 0, dz: dog.z > at.z + 5 ? -1 : 0, wantSprint: true }));
    expect(Math.abs(mean(room, 'z') - z)).toBeLessThan(0.8);
  });

  it('Sausage: flat out and never puffed', () => {
    const { room, dog, run, use } = hold('sausage');
    gather(room, 0);
    Object.assign(dog, { x: 0, z: 96 });
    use();
    run(6, () => Object.assign(dog, { dx: Math.sign(Math.sin(room.clock * 2)) || 1, dz: 0, wantSprint: true }));
    expect(dog.stamina).toBeGreaterThan(90);
    expect(dog.winded).toBe(false);
  });

  it('runs out, and does nothing with none left', () => {
    const { dog, use } = hold('rolled');
    use();
    use();
    use();
    expect(dog.used).toBe(2);
    expect(dog.trick).toBeNull();
    expect(dog.lastTrick).toBe('rolled');
  });
});

describe('Powerups', () => {
  it('Soft Paws: you can run up behind them without setting them off', () => {
    const far = (perks: string[]) => {
      const { room, dogs: [dog], run } = drove();
      const at = gather(room);
      Object.assign(dog, { perks, x: at.x, z: at.z + 13 });
      run(2, () => Object.assign(dog, { dx: 0, dz: -1, wantSprint: true }));
      return room.sheep.reduce((n, s) => n + s.fear, 0) / room.sheep.length;
    };
    expect(far(['paws'])).toBeLessThan(far([]) * 0.6);
  });

  it('Steady On: a dog who does not cower at thunder', () => {
    const { room, dogs: [dog] } = drove();
    dog.perks = ['steady'];
    Object.assign(room.weather, { kind: 'storm', nextFlash: 0 });
    room.field = { ...room.field, weather: 'storm' };
    room.tick(0.05);
    expect(room.weather.flashes).toBeGreaterThan(0);
    expect(dog.cower).toBe(0);
  });

  it('Big Bark carries further', () => {
    const { room, dogs: [dog], run } = drove();
    const at = gather(room);
    Object.assign(dog, { x: at.x, z: at.z + 12 });
    run(0.05);
    room.message('c0', JSON.stringify({ t: 'bark' }));
    run(0.1);
    expect(Math.max(...room.sheep.map((s) => s.startle))).toBe(0);
    Object.assign(dog, { perks: ['bark'], barkCd: 0 });
    room.message('c0', JSON.stringify({ t: 'bark' }));
    run(0.1);
    expect(Math.max(...room.sheep.map((s) => s.startle))).toBeGreaterThan(0);
  });
});

describe('The picnic basket', () => {
  it('is a treat to use, for the first dog there', () => {
    const { room, dogs: [dog], run } = drove();
    const b = room.field.drive!.basket!;
    expect(publicView(room).basket).toBe(true);
    Object.assign(dog, { x: b.x, z: b.z });
    run(0.1);
    expect(dog.trick).toBeTruthy();
    expect(dog.uses).toBe(TREATS[dog.trick!].uses);
    expect(publicView(room).basket).toBeUndefined();
  });
});

describe('Treats on the wire and in a save', () => {
  it('come out as they went in, for friends and for whoever takes over the game', () => {
    const { room, dogs: [dog], rest } = drove();
    Object.assign(dog, { perks: ['boots', 'guard'], trick: 'stare', uses: 3, used: 4, lastTrick: 'sausage', rolledT: 5, look: { ...dog.look, wear: { hat: 'crown', trail: 'stars' } } });
    const pub = publicView(room);
    const got = decodeView(JSON.parse(JSON.stringify(encodeView(pub))));
    for (const k of ['perks', 'trick', 'uses', 'fx', 'used', 'lastTrick', 'picked'] as const) expect(got.dogs[0][k]).toEqual(pub.dogs[0][k]);
    expect(got.dogs[0].look.wear).toEqual({ hat: 'crown', trail: 'stars' });
    expect(got.basket).toBe(pub.basket);
    for (const save of [saveRoom(room)!, saveFromView(got, dog.id, 't0')!]) {
      const next = new GameRoom(() => {}, { seed: 9 });
      restoreRoom(next, save, ['t0']);
      expect([...next.dogs.values()][0]).toMatchObject({ perks: ['boots', 'guard'], trick: 'stare', uses: 3 });
      expect(next.basket).toBe(room.basket);
    }
    rest();
    const mine = privateView(room, dog);
    expect(mine.offer).toHaveLength(3);
    expect(decodeMe(JSON.parse(JSON.stringify(encodeMe(mine))))).toEqual(mine);
    expect(unpackPerks(packPerks(PERKS))).toEqual(PERKS);
  });
});

describe('The wardrobe', () => {
  it('every item packs into one number and back, and nothing made up gets through', () => {
    expect(new Set(WARDROBE.map((i) => i.id)).size).toBe(WARDROBE.length);
    for (const s of SLOTS) expect(inSlot(s).length).toBeLessThan(32);
    for (const i of WARDROBE) {
      expect(unpackWear(packWear({ [i.slot]: i.id }))).toEqual({ [i.slot]: i.id });
      expect(!!i.bones || !!i.feat).toBe(true);
    }
    expect(cleanWear({ hat: 'scarf', neck: 'scarf', back: '<b>', other: 'crown' })).toEqual({ neck: 'scarf' });
    expect(cleanWear('crown')).toEqual({});
  });

  it('pays for sheep, strays, everybody home and gates', () => {
    const o = { drive: true, gate: null, versus: false };
    expect(bonesFor({ penned: 14, total: 14, goatBonus: 0 }, o)).toBeGreaterThan(bonesFor({ penned: 13, total: 14, goatBonus: 0 }, o) + 10);
    expect(bonesFor({ penned: 10, total: 12, strays: 2, goatBonus: 0 }, { ...o, gate: 6 })).toBeGreaterThan(bonesFor({ penned: 10, total: 12, strays: 2, goatBonus: 0 }, { ...o, gate: 1 }));
    expect(bonesFor({ penned: 0, total: 8, goatBonus: 0 }, { ...o, versus: true })).toBeGreaterThan(0);
  });
});
