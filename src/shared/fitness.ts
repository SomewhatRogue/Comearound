/**
 * Stamina that gets better with time. Sprinting is the training: every metre you sprint counts, and
 * each level lets your dog run a bit longer. It belongs to you (kept on your device) rather than to one
 * breed. Versus ignores it: everyone starts even there.
 */
import { DOG } from './tuning';

export const MAX_FIT = 10;
/** Stamina each level adds: at the top, your dog sprints most of twice as long. */
const PER_LEVEL = 8;
/** Metres sprinted, all told, to reach a level: the first comes in your first run or so. */
export const metresFor = (level: number): number => 75 * level * (level + 1);

export function levelAt(metres: number): number {
  let n = 0;
  while (n < MAX_FIT && metres >= metresFor(n + 1)) n++;
  return n;
}

export const cleanFit = (n: unknown): number => Math.max(0, Math.min(MAX_FIT, Math.round(Number(n) || 0)));
export const staminaFor = (fit: number | undefined, versus: boolean): number => DOG.staminaMax + (versus ? 0 : cleanFit(fit) * PER_LEVEL);
