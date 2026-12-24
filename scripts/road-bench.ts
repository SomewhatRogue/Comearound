/**
 * The generated roads with bots (and a player who does the same job, plus fetches strays): who got
 * home, who was lost to what, how long it took. tsx scripts/road-bench.ts harvest|moor|snow|drove [runs]
 */
import { makeBrain } from '../src/server/bots';
import { GameRoom } from '../src/server/game';
import { isPenned } from '../src/server/flock';
import { MOOD, castOf } from '../src/shared/valley';
import { troublesOf, needFor, type RouteKind } from '../src/shared/route';

const kind = (process.argv[2] ?? 'drove') as RouteKind;
for (let seed = 1; seed <= Number(process.argv[3] ?? 5); seed++) {
  const room = new GameRoom(() => {}, { seed });
  room.message('c1', JSON.stringify({ t: 'hello', token: 'host', look: { name: 'Host' } }));
  room.message('c1', JSON.stringify({ t: 'start', mode: 'trials', fillBots: process.argv[4] !== 'alone', course: kind }));
  const host = [...room.dogs.values()].find((d) => d.token === 'host')!;
  host.bot = makeBrain(0);
  const legs: string[] = [];
  let drags = new Set<number>();
  let t = 0, at = 0, idx = -1, grabs = 0;
  let swept = new Set<number>(), sweeps = 0, held = 0;
  while (room.phase !== 'results' && t < 4000) {
    const was = room.phase;
    room.tick(0.05);
    t += 0.05;
    grabs += room.foxes.filter((f) => f.mood === 'drag' && !drags.has(f.id)).length;
    drags = new Set(room.foxes.filter((f) => f.mood === 'drag').map((f) => f.id));
    if (room.phase === 'playing' && idx !== room.fieldIdx) [idx, at, sweeps, held] = [room.fieldIdx, t, 0, 0];
    for (const q of room.sheep) if (q.mood === MOOD.swept && !swept.has(q.id)) sweeps++;
    swept = new Set(room.sheep.filter((q) => q.mood === MOOD.swept).map((q) => q.id));
    held = Math.max(held, room.waitT);
    // The player goes for a stray when the flock is near her.
    if (room.phase === 'playing') {
      const s = room.sheep.find((q) => q.mood === MOOD.waiting && Math.abs(q.z - host.z) < 16);
      host.bot = s ? null : host.bot ?? makeBrain(0);
      if (s) { const l = Math.hypot(s.x - host.x, s.z - host.z) || 1; Object.assign(host, { dx: (s.x - host.x) / l, dz: (s.z - host.z) / l, wantCrouch: false, wantSprint: false }); }
    }
    if (was === 'playing' && room.phase === 'fieldEnd') {
      const f = room.fieldScores.at(-1)![0];
      const out = room.sheep.filter((q) => !q.lost && q.mood !== MOOD.waiting && !isPenned(room.field, q)).map((q) => `${castOf(q.id)?.name ?? q.id}@${q.x.toFixed(0)},${q.z.toFixed(0)}`);
      const n = room.fieldIdx;
      legs.push(`   ${n + 1} ${room.field.drive!.land.padEnd(7)} ${(t - at).toFixed(0)}s ${f.penned}/${f.total}${kind === 'drove' ? ` need ${needFor(n)}` : ''} strays ${f.strays} van ${room.sheep.filter((q) => q.lost && q.mood === MOOD.bumped).length} fox ${room.sheep.filter((q) => q.lost && q.mood === MOOD.carried).length} of ${grabs} grabs, swept ${sweeps}, gate ${held.toFixed(0)}s${room.shut ? ' SHUT' : ''} [${[...troublesOf(kind, room.seed, n).set].join(' ')}]${out.length ? ` out: ${out.join(' ')}` : ''}  ${room.field.id}`);
    }
  }
  console.log(`seed ${seed}: ${legs.length} legs, ${t.toFixed(0)}s, score ${room.fieldScores.reduce((a, f) => a + f[0].score, 0)}\n${legs.join('\n')}`);
}
