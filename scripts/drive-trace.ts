// The Long Drive with bots: when each sheep gets home, and where the stragglers are. tsx scripts/drive-trace.ts [seeds] [bots]
import { GameRoom } from '../src/server/game';
import { makeBrain } from '../src/server/bots';
import { castOf } from '../src/shared/valley';
import { isPenned } from '../src/server/flock';
for (let seed = 1; seed <= Number(process.argv[2] ?? 4); seed++) {
  const room = new GameRoom(() => {}, { seed });
  room.message('c1', JSON.stringify({ t: 'hello', token: 'host', look: { name: 'Host' } }));
  room.message('c1', JSON.stringify({ t: 'start', mode: 'trials', fillBots: process.argv[3] !== '0', course: 'drive' }));
  [...room.dogs.values()].find((d) => d.token === 'host')!.bot = makeBrain(0);
  let t = 0;
  let line = '';
  while (room.phase !== 'fieldEnd' && t < 500) {
    room.tick(0.05); t += 0.05;
    if (Math.abs(t % 30) < 0.05) { const zs = room.sheep.map((s) => s.z).sort((a, b) => a - b); line += ` ${t.toFixed(0)}s:${zs[0].toFixed(0)}/${zs[7].toFixed(0)}/${zs[13].toFixed(0)}`; }
  }
  console.log(`seed ${seed} end ${t.toFixed(0)}s`, line);
  console.log('   out:', room.sheep.filter((s) => !isPenned(room.field, s)).map((s) => `${castOf(s.id)?.name ?? s.id}@${s.x.toFixed(0)},${s.z.toFixed(0)}`).join(' ') || 'none', '| roll', JSON.stringify(room.fieldScores[0]?.[0].roll?.map((r) => [castOf(r.id)!.name, r.order, r.count])), room.fieldScores[0]?.[0].score, 'honks', room.tractor?.honks);
}
