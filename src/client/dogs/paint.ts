/**
 * Markings. A coat is some colours and a pattern; this says which colour goes where on each part, by
 * where the panel is on the dog. Any pattern fits any breed, but each breed's own come first in the list.
 */
import type { Coat } from '../../shared/looks';
import type { Build } from './breeds';
import type { Panel, Paint } from './sculpt';

export interface Markings { front: Paint; back: Paint; head: Paint; leg(hind: boolean): Paint; tail: Paint; ear: Paint; earIn: string; paw: string; nose: string; brow: string | null; lock: string; bib: string }

/** Steady speckle: the same dog gets the same freckles. */
const speck = (p: Panel, k: number) => {
  const s = Math.sin(Math.floor(p.x * k) * 127.1 + Math.floor(p.y * k) * 311.7 + Math.floor(p.z * k) * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Slow, blobby patches (merle, pinto). */
const patch = (p: Panel, k: number, o = 0) => Math.sin(p.x * k + 1.3 + o) * Math.cos(p.y * k * 0.9 - 0.7 + o) + Math.sin(p.z * k * 1.1 + o * 2 + 0.4);

export function markings(c: Coat, b: Build): Markings {
  const { main, accent, mask } = c;
  const third = c.third ?? mask;
  const S = 0.125 + b.snout[0];
  /** On the muzzle; the stripe up the forehead; the cheeks; the top of the skull. */
  const muzzle = (p: Panel) => p.z > 0.145;
  const stripe = (p: Panel) => Math.abs(p.x) < 0.02 && p.y > -0.02;
  const cheek = (p: Panel) => p.z > 0.0 && p.y < 0.012 && p.z < 0.15;
  const nape = (p: Panel) => p.z > b.half * 0.72;
  const under = (p: Panel) => p.ny < -0.45;
  const base: Markings = { front: main, back: main, head: main, leg: () => main, tail: main, ear: main, earIn: '#d99a94', paw: accent, nose: c.nose ?? '#1c1718', brow: null, lock: main, bib: accent };
  switch (c.pattern) {
    // White collar, shirt front, socks, blaze and tail tip; with `third`, tan between the two.
    case 'irish':
    case 'tricolour': {
      const tan = c.pattern === 'tricolour';
      return { ...base,
        front: (p) => (nape(p) && (p.ny < 0.35 || !tan) && p.z > b.half * 0.95 ? accent : under(p) ? accent : main),
        back: (p) => (p.ny < -0.75 ? accent : main),
        head: (p) => (stripe(p) || (muzzle(p) && (!tan || p.ny > -0.2 || Math.abs(p.x) < 0.03)) || (p.y < -0.075 && p.z > 0.05) ? accent : tan && (cheek(p) || (muzzle(p) && p.z < S - 0.05)) ? third : mask),
        leg: (hind) => (p) => (p.t > (hind ? 0.62 : 0.5) ? accent : tan && p.t > 0.3 ? third : main),
        tail: (p) => (p.t > 0.76 ? accent : main), ear: mask, earIn: tan ? '#6b5148' : '#8a6a66', brow: tan ? third : null, lock: accent };
    }
    // A tan dog in a black jacket, dark in the face.
    case 'saddle':
      return { ...base,
        front: (p) => (p.ny > 0.05 && p.z < b.half * 1.3 ? mask : p.ny > 0.55 ? mask : main),
        back: (p) => (p.ny > -0.1 ? mask : main),
        head: (p) => ((muzzle(p) && (p.ny > -0.1 || p.z > S - 0.05)) || (Math.abs(p.x) < 0.045 && p.z > 0.09) || (p.y > 0.105 && p.z < 0.09) ? mask : main),
        leg: () => main, tail: (p) => (p.ny > 0.15 || p.t > 0.8 ? mask : main), ear: mask, earIn: '#7a5a48', paw: accent, brow: accent, lock: mask, bib: accent };
    // One colour, black in the face.
    case 'mask':
      return { ...base,
        front: (p) => (under(p) ? accent : main), back: (p) => (under(p) ? accent : main),
        head: (p) => (muzzle(p) || (p.z > 0.1 && p.y < 0.03) ? mask : main), ear: mask, earIn: '#6a4c40', leg: () => main, tail: (p) => (p.t > 0.85 ? mask : main), brow: null, lock: main };
    // Dark cap and mantle, white face with a peak down the forehead, white legs.
    case 'husky':
      return { ...base,
        front: (p) => (p.ny > -0.05 && !(nape(p) && p.nz > 0.35 && p.ny < 0.4) ? main : accent), back: (p) => (p.ny > -0.15 ? main : accent),
        head: (p) => (p.z < 0.045 && p.y > -0.01 ? mask : p.y > 0.085 || (Math.abs(p.x) < 0.03 && p.y > 0.02 && p.z < 0.17) ? mask : accent),
        leg: () => (p) => (p.t < 0.22 ? main : accent), tail: (p) => (p.ny > 0 ? main : accent), ear: mask, earIn: '#e9b7ae', brow: accent, lock: accent };
    // Pale cheeks, throat, belly and tail underneath (a shiba's urajiro; most pale-fronted dogs).
    case 'pale':
      return { ...base,
        front: (p) => (p.ny < -0.3 || (nape(p) && p.nz > 0.45 && p.ny < 0.25) ? accent : main), back: (p) => (p.ny < -0.55 ? accent : main),
        head: (p) => (muzzle(p) ? (p.ny > 0.62 && p.z < S - 0.02 ? main : accent) : cheek(p) ? accent : main),
        leg: () => (p) => (p.t > 0.62 ? accent : main), tail: (p) => (p.ny < -0.1 || p.t > 0.86 ? accent : main), ear: main, earIn: '#eec1ae', brow: accent, lock: accent };
    // Black (or chocolate) with neat tan points.
    case 'points':
      return { ...base,
        front: (p) => (p.z > b.half * 1.1 && p.nz > 0.6 && p.ny < 0.1 ? accent : main),
        head: (p) => ((muzzle(p) && p.ny < 0.55) || (p.y < -0.06 && p.z > 0.05) ? accent : main),
        leg: () => (p) => (p.t > 0.5 ? accent : main), ear: main, earIn: '#5a3d33', paw: accent, brow: accent, bib: accent };
    // Marbled, over the same white (and tan) as a collie's.
    case 'merle': {
      const m = (p: Panel) => (patch(p, 24) > 0.95 ? mask : patch(p, 17, 2) < -0.85 ? c.pale ?? main : main);
      return { ...base,
        front: (p) => (nape(p) && p.z > b.half * 0.95 && p.ny < 0.45 ? accent : under(p) ? accent : m(p)), back: (p) => (p.ny < -0.75 ? accent : m(p)),
        head: (p) => (stripe(p) || (muzzle(p) && Math.abs(p.x) < 0.045) ? accent : cheek(p) || muzzle(p) ? third : m(p)),
        leg: () => (p) => (p.t > 0.6 ? accent : p.t > 0.32 ? third : m(p)), tail: m, ear: (p) => (p.y > 0.08 ? mask : main), earIn: '#8a6a66', brow: third, lock: accent };
    }
    // Speckled blue or red, a dark patch over the eyes, tan below.
    case 'roan': {
      const r = (p: Panel) => (speck(p, 26) > 0.74 ? c.pale ?? accent : main);
      return { ...base,
        front: (p) => (p.nz > 0.5 && p.ny < 0.1 && p.z > b.half ? third : r(p)), back: (p) => (p.ny > 0.75 && p.z < -b.half * 0.6 ? mask : r(p)),
        head: (p) => (stripe(p) && p.y > 0.04 ? c.pale ?? accent : cheek(p) || (muzzle(p) && p.ny < 0.35) ? third : muzzle(p) ? r(p) : mask),
        leg: () => (p) => (p.t > 0.4 ? third : r(p)), tail: (p) => (p.t < 0.35 ? mask : r(p)), ear: mask, earIn: '#7a5a50', paw: third, brow: third, lock: main, bib: third };
    }
    // White, for spots to go on.
    case 'spots':
      return { ...base, leg: () => main, ear: mask, earIn: '#e2aaa2', tail: (p) => (Math.sin(p.t * 21) > 0.82 ? mask : main), paw: main, lock: main, bib: main };
    // White in front, grey behind.
    case 'halves':
      return { ...base, front: (p) => (p.z < b.half * 0.35 ? main : accent), back: main, head: (p) => (p.z < -0.01 ? main : accent), leg: (hind) => (hind ? (p) => (p.t > 0.7 ? accent : main) : accent), ear: main, earIn: main, lock: accent };
    // Stripes, faint and close.
    case 'brindle': {
      const s = (p: Panel) => (Math.sin(p.z * 95 + p.y * 34 + Math.abs(p.x) * 20) > 0.45 ? mask : main);
      return { ...base, front: (p) => (p.nz > 0.6 && p.ny < 0 ? accent : s(p)), back: s, head: (p) => (muzzle(p) ? mask : s(p)), leg: () => (p) => (p.t > 0.85 ? accent : s(p)), tail: s, ear: mask, paw: main, lock: main };
    }
    default:
      return { ...base, front: (p) => (p.nz > 0.55 && p.ny < 0 && p.z > b.half ? accent : main), head: (p) => ((muzzle(p) && p.ny < 0.6) || (p.y < -0.07 && p.z > 0.06) ? accent : main), ear: mask, earIn: '#c98f80', leg: () => main };
  }
}
