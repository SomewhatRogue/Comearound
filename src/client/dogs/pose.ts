/**
 * How a dog holds itself. The poses say what the body does; each dog then works out the rest from its
 * own proportions, so a dachshund and a greyhound both sit with their bottoms on the grass and stand
 * with their paws on it.
 */
export interface Pose { y: number; front: number; back: number; head: number; frontFold: number; backFold: number; frontLegs: number; backLegs: number; tail: number }
type Loose = Omit<Pose, 'frontFold' | 'backFold'> & { fold: number };

/** What fitting needs to know: leg length, how far below the spine the legs start, where they are along it, and how deep the body is. */
export interface Frame { leg: number; drop: number; hip: number; fz: number; bz: number; rumpZ: number; rumpDeep: number; chestDeep: number; /** Its tail hangs (rather than curling up). */ hangs: boolean }

const LOOSE: Record<string, Loose> = {
  walk: { y: 1, front: 0, back: 0, head: 0, fold: 1, frontLegs: 0, backLegs: 0, tail: 0.6 },
  // Running at sheep: spine curved, head low and level with the back.
  sprint: { y: 0.9, front: 0.14, back: -0.06, head: -0.04, fold: 0.95, frontLegs: 0, backLegs: 0, tail: -0.1 },
  // Stalking, giving the eye: low, head down and forward, tail low.
  crouch: { y: 0.64, front: 0.16, back: 0.04, head: -0.08, fold: 0.6, frontLegs: 0, backLegs: 0, tail: -0.5 },
  // Lying down in the grass, paws out front, head up and watching.
  down: { y: 0.3, front: -0.1, back: 0, head: -0.12, fold: 0.55, frontLegs: -1.45, backLegs: -1.1, tail: -0.55 },
  // Lightning: belly low, head tucked, tail between the legs.
  cower: { y: 0.5, front: 0.1, back: 0.15, head: 0.5, fold: 0.5, frontLegs: 0.2, backLegs: -0.35, tail: -1.3 },
  // Frozen by the goat's stare: sitting, guilty.
  frozen: { y: 0.85, front: -0.35, back: -0.75, head: 0.55, fold: 0.8, frontLegs: 0.2, backLegs: -1.2, tail: -0.4 },
  // Waiting: sitting nicely, looking about, tail sweeping the grass.
  sit: { y: 0.85, front: -0.35, back: -0.75, head: 0.24, fold: 0.8, frontLegs: 0.2, backLegs: -1.2, tail: 0.15 },
  // A play bow: elbows down, rear up, tail high. Let's play!
  bow: { y: 0.92, front: 0.42, back: -0.12, head: -0.4, fold: 0.9, frontLegs: -1.25, backLegs: 0.1, tail: 0.9 },
  // Jumping a low fence. The gather: down on the haunches, weight back, eyes on the rail.
  gather: { y: 0.72, front: 0.14, back: -0.14, head: -0.14, fold: 0.7, frontLegs: 0.12, backLegs: -0.3, tail: 0.15 },
  // In the air: stretched out, head up, tail streaming (legs are set through the leap).
  leap: { y: 1, front: -0.06, back: 0.06, head: 0.1, fold: 0.88, frontLegs: -1.1, backLegs: 0.8, tail: 0.35 },
  // Touching down: front legs taking the weight, a little squash.
  land: { y: 0.78, front: 0.12, back: -0.04, head: -0.1, fold: 0.76, frontLegs: -0.2, backLegs: 0.25, tail: 0.55 },
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const { sin, cos, asin, atan2, hypot, PI } = Math;

function fit(name: string, p: Loose, f: Frame | undefined): Pose {
  const { fold, ...rest } = p;
  const out: Pose = { ...rest, frontFold: fold, backFold: fold };
  if (!f || name === 'leap') return out;
  if (name === 'sit' || name === 'frozen') {
    // Bottom on the ground: how far the back has to tip for a given height, and the chest with it.
    const reach = hypot(f.rumpZ, f.rumpDeep);
    const lean = atan2(f.rumpDeep, f.rumpZ);
    let tip = 0.3;
    let y = 0;
    for (; tip < 0.95; tip += 0.02) {
      y = f.leg + f.drop * cos(tip) - f.fz * sin(tip);
      if (y <= reach * sin(0.95 + lean)) break;
    }
    if (y < f.rumpDeep * 1.3) {
      // Short legs: bottom's already down, so sit up as far as the front legs will push.
      y = f.rumpDeep * 1.02;
      tip = Math.max(tip, asin(clamp((1.25 * f.leg + f.drop - y) / f.fz, 0, 0.5)));
    }
    const back = clamp(asin(clamp(y / reach, -1, 1)) - lean, 0, 1.1);
    out.y = y / f.hip;
    [out.front, out.back] = [-tip, -back];
    out.frontLegs = tip;
    out.frontFold = clamp((y - f.drop * cos(tip) + f.fz * sin(tip)) / f.leg, 0.4, 1.3);
    // Back legs folded flat along the ground, paws out in front.
    const high = y - f.drop * cos(back) - f.bz * sin(back);
    out.backFold = 0.72;
    out.backLegs = back - (PI / 2 - asin(clamp((high - 0.02) / (f.leg * 0.72), -0.5, 0.9)));
    out.head = p.head + (tip - 0.3) * 0.9;
    // Its tail lies along the ground behind, or stays curled over its back.
    out.tail = 0.6 + back + (f.hangs ? 0.72 : 0) - (name === 'frozen' ? 0.15 : 0);
    return out;
  }
  if (name === 'down') {
    const y = Math.max(f.chestDeep, f.rumpDeep) * 1.0;
    out.y = y / f.hip;
    out.tail = f.hangs ? 1.3 : 0.5;
    for (const hind of [false, true]) {
      const k = hind ? clamp(0.16 / f.leg, 0.45, 0.8) : clamp(0.27 / f.leg, 0.6, 1);
      const a = -(PI / 2 - asin(clamp((y - f.drop - 0.028) / (f.leg * k), -0.2, 0.95)));
      if (hind) [out.backFold, out.backLegs] = [k, a];
      else [out.frontFold, out.frontLegs] = [k, a + 0.1];
    }
    return out;
  }
  if (f.hangs) out.tail = { sprint: 1.15, crouch: 0.5, cower: -0.05, gather: 0.7, land: 0.8, bow: 1.7 }[name] ?? p.tail;
  // A play bow only goes as low as its legs are long.
  if (name === 'bow') p = { ...p, front: p.front * Math.min(1, f.leg / 0.3) }, (out.front = p.front);
  // On its feet: bend each leg just enough for the paw to meet the ground.
  const y = p.y * f.hip;
  const h1 = y - f.drop * cos(p.front) - f.fz * sin(p.front);
  const h2 = y - f.drop * cos(p.back) + f.bz * sin(p.back);
  out.frontFold = clamp(h1 / (f.leg * Math.max(0.3, cos(p.front + p.frontLegs))), 0.3, 1.2);
  out.backFold = clamp(h2 / (f.leg * Math.max(0.3, cos(p.back + p.backLegs))), 0.3, 1.2);
  return out;
}

export type Poses = Record<string, Pose>;
export const posesFor = (f?: Frame): Poses => Object.fromEntries(Object.entries(LOOSE).map(([n, p]) => [n, fit(n, p, f)]));

/** Put a rig straight into a pose (pictures; in play it eases there). */
export function strike(r: { rig: { position: { y: number } }; front: Turns; back: Turns; head: Turns; tail: Turns; legs: { rotation: { x: number }; scale: { y: number } }[]; hip: number }, p: Pose): void {
  r.rig.position.y = r.hip * p.y;
  r.front.rotation.x = p.front;
  r.back.rotation.x = p.back;
  r.head.rotation.x = p.head;
  r.tail.rotation.x = p.tail;
  r.legs.forEach((l, i) => ((l.rotation.x = i < 2 ? p.frontLegs : p.backLegs), (l.scale.y = i < 2 ? p.frontFold : p.backFold)));
}
interface Turns { rotation: { x: number } }
