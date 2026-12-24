/** What makes each breed itself: how it's put together, in metres before `scale`. The sculptor is dog.ts. */
import type { Breed } from '../../shared/looks';

export type DogBreed = Exclude<Breed, 'chicken'>;
type Girth = [half: number, above: number, below: number];

export interface Build {
  scale: number;
  /** Shoulder to ground. */
  leg: number;
  /** Half the length of the back. */
  half: number;
  chest: Girth;
  loin: Girth;
  rump: Girth;
  /** Length, how upright (degrees), thickness. */
  neck: [number, number, number];
  /** Size of the whole head, half its width, and its height (1 is usual). */
  head: number;
  hw: number;
  hh: number;
  /** Muzzle: length, half width, half height. */
  snout: [number, number, number];
  ears: 'prick' | 'bat' | 'tip' | 'fold' | 'drop' | 'giant' | 'rose';
  ear: number;
  tail: 'plume' | 'curl' | 'sabre' | 'otter' | 'whip' | 'flag' | 'pom' | 'stub' | 'twist' | 'bushy';
  bone: number;
  fur: 'smooth' | 'plush' | 'long' | 'shag' | 'curly';
  /** Eye size. */
  eye: number;
  tongue?: boolean;
  /** The back slopes down to the tail (the shepherd). */
  slope?: number;
}

const usual: Build = { scale: 1, leg: 0.36, half: 0.27, chest: [0.15, 0.145, 0.185], loin: [0.125, 0.135, 0.125], rump: [0.135, 0.135, 0.13], neck: [0.17, 52, 0.092], head: 1.15, hw: 0.15, hh: 1, snout: [0.13, 0.062, 0.066], ears: 'prick', ear: 1, tail: 'sabre', bone: 0.05, fur: 'smooth', eye: 0.036 };
const make = (b: Partial<Build>): Build => ({ ...usual, ...b });

export const BUILD: Record<DogBreed, Build> = {
  collie: make({ fur: 'long', ears: 'tip', tail: 'plume', snout: [0.135, 0.06, 0.062] }),
  keeshond: make({ scale: 0.95, leg: 0.3, half: 0.22, chest: [0.18, 0.165, 0.2], loin: [0.165, 0.16, 0.165], rump: [0.17, 0.155, 0.16], neck: [0.13, 56, 0.13], fur: 'plush', ear: 0.8, tail: 'curl', snout: [0.095, 0.054, 0.058], hw: 0.152 }),
  malinois: make({ scale: 1.06, leg: 0.42, half: 0.28, ear: 1.15, hh: 0.92, hw: 0.142, snout: [0.155, 0.058, 0.062], tail: 'sabre', neck: [0.2, 55, 0.088] }),
  shepherd: make({ scale: 1.12, leg: 0.39, half: 0.32, chest: [0.16, 0.155, 0.2], rump: [0.145, 0.13, 0.14], slope: 0.05, ear: 1.28, hh: 0.94, snout: [0.165, 0.064, 0.068], tail: 'bushy', neck: [0.2, 50, 0.105] }),
  poodle: make({ scale: 1.08, leg: 0.47, half: 0.22, chest: [0.145, 0.14, 0.17], loin: [0.105, 0.115, 0.1], rump: [0.12, 0.12, 0.115], neck: [0.23, 68, 0.078], snout: [0.165, 0.044, 0.05], hw: 0.128, hh: 0.92, ears: 'drop', ear: 1.1, tail: 'pom', fur: 'curly', bone: 0.042 }),
  golden: make({ scale: 1.06, leg: 0.37, half: 0.29, chest: [0.165, 0.155, 0.195], loin: [0.145, 0.145, 0.145], fur: 'long', ears: 'drop', ear: 0.95, tail: 'flag', snout: [0.13, 0.07, 0.074], bone: 0.055, tongue: true }),
  corgi: make({ scale: 0.88, leg: 0.17, half: 0.3, chest: [0.165, 0.145, 0.16], loin: [0.15, 0.14, 0.135], rump: [0.16, 0.145, 0.14], neck: [0.14, 55, 0.108], fur: 'plush', ears: 'bat', ear: 1.18, tail: 'stub', snout: [0.105, 0.054, 0.056], hw: 0.158, bone: 0.052, tongue: true }),
  husky: make({ scale: 1.04, leg: 0.39, half: 0.27, chest: [0.16, 0.155, 0.19], loin: [0.142, 0.145, 0.14], neck: [0.16, 54, 0.112], fur: 'plush', ear: 0.92, tail: 'curl', snout: [0.12, 0.06, 0.062], tongue: true }),
  pug: make({ scale: 0.74, leg: 0.23, half: 0.2, chest: [0.185, 0.165, 0.17], loin: [0.165, 0.155, 0.15], rump: [0.165, 0.15, 0.145], neck: [0.09, 50, 0.125], head: 1.32, hw: 0.166, snout: [0.028, 0.082, 0.07], ears: 'fold', ear: 0.8, tail: 'twist', eye: 0.045, bone: 0.052 }),
  chihuahua: make({ scale: 0.6, leg: 0.29, half: 0.18, chest: [0.13, 0.125, 0.14], loin: [0.112, 0.12, 0.105], rump: [0.12, 0.12, 0.11], neck: [0.13, 62, 0.075], head: 1.52, hw: 0.15, hh: 1.12, snout: [0.05, 0.044, 0.046], ears: 'giant', tail: 'whip', eye: 0.046, bone: 0.036 }),
  aussie: make({ leg: 0.34, half: 0.28, chest: [0.158, 0.15, 0.19], loin: [0.14, 0.142, 0.14], fur: 'long', ears: 'fold', tail: 'stub', snout: [0.125, 0.062, 0.064] }),
  heeler: make({ scale: 0.92, leg: 0.3, half: 0.27, chest: [0.17, 0.15, 0.175], loin: [0.15, 0.145, 0.145], rump: [0.158, 0.145, 0.145], neck: [0.13, 50, 0.115], ear: 0.92, tail: 'bushy', snout: [0.112, 0.066, 0.068], hw: 0.16, bone: 0.056 }),
  sheepdog: make({ scale: 1.12, leg: 0.35, half: 0.27, chest: [0.2, 0.185, 0.22], loin: [0.195, 0.18, 0.2], rump: [0.215, 0.19, 0.21], neck: [0.11, 48, 0.17], head: 1.22, hw: 0.18, hh: 1.15, snout: [0.1, 0.095, 0.09], ears: 'drop', ear: 0.9, tail: 'stub', fur: 'shag', bone: 0.085, tongue: true }),
  bernese: make({ scale: 1.2, leg: 0.36, half: 0.3, chest: [0.178, 0.165, 0.205], loin: [0.16, 0.155, 0.16], rump: [0.17, 0.155, 0.16], neck: [0.15, 50, 0.12], hw: 0.16, snout: [0.12, 0.076, 0.076], ears: 'drop', ear: 0.9, tail: 'plume', fur: 'long', bone: 0.064, tongue: true }),
  labrador: make({ scale: 1.06, leg: 0.37, half: 0.29, chest: [0.165, 0.15, 0.195], loin: [0.148, 0.145, 0.145], rump: [0.15, 0.142, 0.14], neck: [0.16, 48, 0.108], hw: 0.155, snout: [0.13, 0.073, 0.074], ears: 'drop', ear: 0.82, tail: 'otter', bone: 0.056, tongue: true }),
  beagle: make({ scale: 0.82, leg: 0.28, half: 0.25, chest: [0.155, 0.145, 0.175], loin: [0.135, 0.138, 0.13], neck: [0.16, 55, 0.092], head: 1.24, snout: [0.115, 0.062, 0.066], ears: 'drop', ear: 1.12, tail: 'flag', bone: 0.05, eye: 0.04 }),
  dachshund: make({ scale: 0.76, leg: 0.14, half: 0.42, chest: [0.135, 0.13, 0.15], loin: [0.118, 0.125, 0.115], rump: [0.128, 0.128, 0.12], neck: [0.18, 52, 0.085], head: 1.22, hw: 0.13, hh: 0.9, snout: [0.165, 0.05, 0.054], ears: 'drop', ear: 1.1, tail: 'whip', bone: 0.045 }),
  dalmatian: make({ scale: 1.06, leg: 0.42, half: 0.28, chest: [0.148, 0.145, 0.19], loin: [0.118, 0.135, 0.11], neck: [0.21, 56, 0.086], hh: 0.95, snout: [0.14, 0.06, 0.064], ears: 'drop', ear: 0.88, tail: 'whip' }),
  shiba: make({ scale: 0.86, leg: 0.32, half: 0.23, chest: [0.16, 0.15, 0.175], loin: [0.145, 0.142, 0.14], rump: [0.15, 0.142, 0.14], neck: [0.13, 56, 0.115], head: 1.24, hw: 0.16, ear: 0.78, snout: [0.092, 0.054, 0.056], tail: 'curl', fur: 'plush' }),
  frenchie: make({ scale: 0.76, leg: 0.22, half: 0.2, chest: [0.195, 0.165, 0.18], loin: [0.155, 0.15, 0.135], rump: [0.155, 0.145, 0.135], neck: [0.09, 48, 0.13], head: 1.36, hw: 0.166, snout: [0.026, 0.092, 0.076], ears: 'bat', ear: 1.05, tail: 'stub', eye: 0.042, bone: 0.055 }),
  greyhound: make({ scale: 1.12, leg: 0.49, half: 0.31, chest: [0.125, 0.135, 0.215], loin: [0.09, 0.13, 0.07], rump: [0.118, 0.125, 0.12], neck: [0.27, 60, 0.066], head: 1.06, hw: 0.112, hh: 0.8, eye: 0.03, snout: [0.19, 0.04, 0.046], ears: 'rose', ear: 0.8, tail: 'whip', bone: 0.04 }),
};
