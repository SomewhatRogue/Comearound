/** What plays behind the title: your dog and the whole flock ambling down the valley, home in sight. */
import type { PublicView, SheepPub } from '../../shared/protocol';
import { Rng } from '../../shared/rng';
import { VALLEY, trackAt } from '../../shared/valley';

const d = VALLEY.drive!;
const [FROM, TO] = [64, 20];
const SPEED = 0.85;
const LOOP = (FROM - TO) / SPEED;
/** Seconds of fade either side of starting the walk over. */
const FADE = 0.7;

const rng = new Rng(8);
// Duchess (1) leads, the others in a loose bunch behind her, Button (5) at the back by the dog.
const spots = Array.from({ length: 14 }, (_, i) => {
  if (i === 0) return { x: 0.1, z: -3.6, ph: 0 };
  if (i === 4) return { x: 1.1, z: 4.4, ph: 2 };
  if (i === 3) return { x: -2.5, z: 1.4, ph: 4 };
  return { x: ((i % 3) - 1) * 1.15 + rng.range(-0.25, 0.25), z: -2 + Math.floor(i / 3) * 1.25 + rng.range(-0.2, 0.2), ph: rng.range(0, 6) };
});

export interface TitleWalk { z: number; fade: number; pub: PublicView }

export function titleWalk(pub: PublicView, you: string, time: number): TitleWalk {
  const t = time % LOOP;
  const z = FROM - t * SPEED;
  const put = (dx: number, dz: number, ph: number) => {
    const pz = z + dz + Math.sin(time * 0.31 + ph) * 0.35;
    const lane = trackAt(d, pz);
    const ahead = trackAt(d, pz - 1);
    return { x: lane + dx * (0.85 + 0.15 * Math.sin(time * 0.23 + ph * 2)), z: pz, rot: Math.atan2(ahead - lane, -1) + Math.sin(time * 0.5 + ph) * 0.14 };
  };
  const sheep: SheepPub[] = spots.map((s, i) => ({ id: i + 1, ...put(s.x, s.z, s.ph), fear: 0, team: null, penned: false, lost: false, mood: 0 }));
  // You in the middle, and whoever else is here either side.
  const pack = pub.dogs.filter((q) => !q.bot && q.connected).sort((a, b) => Number(b.id === you) - Number(a.id === you)).slice(0, 6);
  const dogs = pack.map((q, i) => ({ ...q, ...put([-0.4, 2.1, -2.9, 3.6, -4.2, 0.9][i] + Math.sin(time * 0.35 + i * 2) * (i ? 0.5 : 1.5), 7.4 - (i ? 0.7 * (i % 2) + 0.3 : 0) + (i === 5 ? 1.6 : 0), 1 + i * 1.7), posture: 'walk' as const, down: false, frozen: false, spectator: false, lineup: false, team: 0 as const, mud: 0 }));
  return { z, fade: Math.min(1, t / FADE, (LOOP - t) / FADE), pub: { ...pub, fieldId: VALLEY.id, fieldIdx: 0, sheep, dogs, goats: [], phase: 'playing' } };
}
