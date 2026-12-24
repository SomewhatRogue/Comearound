/**
 * What the country looks like on each kind of road (valley.ts says which): the ground, the hillside
 * fields, the trees, the roofs and the light. The Long Drive is `green`.
 */
import * as THREE from 'three';
import type { Land } from '../../shared/valley';

export interface LandLook {
  meadow: THREE.Color[];
  quilt: THREE.Color[];
  lane: THREE.Color; rut: THREE.Color; yard: THREE.Color; fell: THREE.Color; moss: THREE.Color; gravel: THREE.Color; soil: THREE.Color;
  /** How long the grass is, and how many flowers (1: as the Long Drive). */
  grass: number;
  flowers: number;
  greens: string[]; gold: string[]; firs: string[];
  /** Share of the trees that have turned. */
  turned: number;
  /** Hedgerow leaf, dark to light; what grows on top of walls; what lies on roofs (null: nothing). */
  hedge: [string, string];
  cope: string;
  roof: string | null;
  /** The far fells, and the air's own colour and how much of it. */
  hills: string;
  air: { c: THREE.Color; k: number };
}
const C = (h: string) => new THREE.Color(h);
const all = (...h: string[]) => h.map(C);

const GREEN: LandLook = {
  meadow: all('#6d9a3c', '#8bb04a', '#a9b858'),
  quilt: all('#7fa647', '#a5b557', '#6a9541', '#cdb964', '#8fae52', '#b7a858', '#5f8b3f', '#98b45c'),
  lane: C('#a98d62'), rut: C('#8b6f4a'), yard: C('#b39a70'), fell: C('#8d9a5c'), moss: C('#54793a'), gravel: C('#a9a295'), soil: C('#7d5f3f'),
  grass: 1, flowers: 1, greens: ['#6d9a45', '#7fa84c', '#5d8a42', '#93b053', '#86a04a'], gold: ['#c9a23f', '#d08a3a', '#b9b04a'], firs: ['#4d7a4c', '#5a8551', '#446f4b'], turned: 0.13,
  hedge: ['#33502a', '#6f9343'], cope: '#7d8f55', roof: null, hills: '#5c7a63', air: { c: C('#ffffff'), k: 0 },
};

export const LANDS: Record<Land, LandLook> = {
  green: GREEN,
  harvest: {
    ...GREEN,
    meadow: all('#b8963f', '#cfae50', '#dcc06a'),
    quilt: all('#d6b04a', '#c4953a', '#e2ca74', '#b3843a', '#a3a84c', '#dbb958', '#a77a36', '#c8a84c'),
    lane: C('#a5835a'), rut: C('#866646'), yard: C('#bd9f6e'), fell: C('#a8935a'), moss: C('#8d8240'),
    grass: 1.05, flowers: 0.7, greens: ['#a08a3c', '#b89a45', '#8a8f43', '#c4a24a', '#94903f'], gold: ['#c4582c', '#d98a34', '#b8432c', '#e0a83e'], firs: ['#5f7a45', '#6b8049'], turned: 0.42,
    hedge: ['#5a4a24', '#a98a3e'], cope: '#a89a5a', hills: '#8a7f5a', air: { c: C('#ffd99a'), k: 0.22 },
  },
  moor: {
    ...GREEN,
    meadow: all('#7a5f7c', '#90688f', '#7f7d4c'),
    quilt: all('#84648a', '#7a7a4a', '#9a749f', '#6e6646', '#8b7a5a', '#7b5a86', '#8c8754', '#6a7446'),
    lane: C('#8d7a62'), rut: C('#655445'), yard: C('#9c8c70'), fell: C('#6c6656'), moss: C('#5b6640'),
    grass: 0.82, flowers: 0.25, greens: ['#66784a', '#5c6f46', '#7a8450'], gold: ['#a8813c', '#8f6a3a'], firs: ['#3f6248', '#4a6d4e', '#38583f'], turned: 0.2,
    hedge: ['#33402c', '#6c7048'], cope: '#6f7a58', hills: '#5d5a72', air: { c: C('#c9c4dc'), k: 0.3 },
  },
  snow: {
    ...GREEN,
    meadow: all('#d3dce5', '#e2e8ee', '#c8d4df'),
    quilt: all('#dde4ea', '#c9d5df', '#e5eaee', '#d0dae3', '#c1ced9', '#dfe5ea', '#d6dee5', '#ccd6df'),
    lane: C('#a79f97'), rut: C('#857b71'), yard: C('#b9b1a6'), fell: C('#b6c4d2'), moss: C('#a9b8bf'), gravel: C('#77787c'), soil: C('#8f857c'),
    grass: 0.2, flowers: 0, greens: ['#c3d0d4', '#d3dde1', '#b2c3c8'], gold: ['#d9cdb8', '#c9b79a'], firs: ['#7f9c94', '#93ada6', '#b4c7c6'], turned: 0.08,
    hedge: ['#6d7f80', '#cfdadf'], cope: '#e6edf2', roof: '#dfe7ee', hills: '#9fb2c6', air: { c: C('#dbe7f3'), k: 0.42 },
  },
};
