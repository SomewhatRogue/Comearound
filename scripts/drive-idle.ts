/**
 * Do the bot dogs ever just stand there? The Long Drive with bots and a player who wanders behind the
 * flock (or stays home: `away`): the longest time each bot spent rooted to the spot with sheep still
 * out and moving nowhere, and where Button was. tsx scripts/drive-idle.ts [seeds] [away]
 */
import { makeBrain } from '../src/server/bots';
import { GameRoom } from '../src/server/game';
import { isPenned } from '../src/server/flock';
import { CAST } from '../src/shared/valley';

const away = process.argv[3] === 'away';
let bad = 0;
for (let seed = 1; seed <= Number(process.argv[2] ?? 8); seed++) {
  const room = new GameRoom(() => {}, { seed });
  room.message('c1', JSON.stringify({ t: 'hello', token: 'host', look: { name: 'Host' } }));
  room.message('c1', JSON.stringify({ t: 'start', mode: 'trials', fillBots: true, course: 'drive' }));
  const host = [...room.dogs.values()].find((d) => d.token === 'host')!;
  if (!away) host.bot = makeBrain(0);
  const lamb = CAST.find((c) => c.habit === 'lamb')!.id;
  const still = new Map<string, { x: number; z: number; t: number; far: number }>();
  const worst = new Map<string, string>();
  const most = new Map<string, number>();
  let t = 0;
  while (room.phase !== 'fieldEnd' && t < 400) {
    room.tick(0.05);
    t += 0.05;
    if (room.phase !== 'playing') continue;
    const open = room.sheep.filter((s) => !s.lost && !isPenned(room.field, s));
    // Beside the gate with most of them in is the gate keeper's job, not a fault.
    if (open.length < 7) continue;
    for (const d of room.dogs.values()) {
      if (!d.bot || d === host) continue;
      const s = still.get(d.id);
      if (!s || Math.hypot(s.x - d.x, s.z - d.z) > 1) { still.set(d.id, { x: d.x, z: d.z, t, far: 0 }); continue; }
      const b = room.sheep.find((q) => q.id === lamb)!;
      if (t - s.t > (most.get(d.id) ?? 0)) {
        most.set(d.id, t - s.t);
        worst.set(d.id, `${d.look.name} ${(t - s.t).toFixed(0)}s at ${d.x.toFixed(0)},${d.z.toFixed(0)} (Button ${Math.hypot(b.x - d.x, b.z - d.z).toFixed(1)} m away)`);
      }
    }
  }
  const top = Math.max(0, ...most.values());
  if (top > 12) bad++;
  console.log(`seed ${seed} end ${t.toFixed(0)}s penned ${room.sheep.filter((s) => isPenned(room.field, s)).length}/14 |`, [...worst.values()].join(' | '));
}
console.log(`runs with a bot rooted for over 12 s: ${bad}`);
