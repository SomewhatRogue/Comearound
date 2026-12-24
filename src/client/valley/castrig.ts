/**
 * How the named sheep look, so you can pick them out of the flock at a glance: Duchess has a bell
 * and a blue ribbon, Bolt is skinny with wide eyes and a tuft on end, Pudding is enormous,
 * Trouble is black, and Button is the lamb with the pink bow.
 */
import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { MOOD, castOf } from '../../shared/valley';
import { at, fuse, mat, mesh, sheepMesh, type SheepRig } from '../models';
import { label } from '../scene';

export interface CastRig { rig: SheepRig; tag: CSS2DObject; say: CSS2DObject; mood: number }

const SAY: Record<number, [string, string]> = {
  [MOOD.planted]: ['HMPH.', 'cross'],
  [MOOD.bolting]: ['EEK!', 'eek'],
  [MOOD.eating]: ['nom nom', 'nom'],
  [MOOD.sneaking]: ['la la la', 'sly'],
  [MOOD.following]: ['\u2665', 'love'],
};

export function castRig(id: number): CastRig | null {
  const who = castOf(id);
  if (!who) return null;
  const rig = sheepMesh(who.habit === 'loner', false);
  const { root, body, head } = rig;
  if (who.habit === 'leader') {
    root.scale.setScalar(1.16);
    const ribbon = mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 16), '#3f78c0');
    ribbon.rotation.x = 1.15;
    body.add(at(ribbon, 0, 0.06, 0.34));
    const bell = at(mesh(new THREE.CylinderGeometry(0.045, 0.085, 0.12, 9), mat('#e8b93a', { metalness: 0.45, roughness: 0.35 })), 0, -0.12, 0.44);
    body.add(bell, at(mesh(new THREE.SphereGeometry(0.03, 6, 5), '#9a7420'), 0, -0.19, 0.44));
    // A neat grey fringe.
    head.add(at(mesh(new THREE.IcosahedronGeometry(0.1, 1), '#d9d4cc'), 0, 0.16, 0.03));
  } else if (who.habit === 'bolter') {
    body.scale.set(0.82, 0.92, 1.05);
    for (const s of [-1, 1]) {
      head.add(at(mesh(new THREE.SphereGeometry(0.05, 8, 6), '#ffffff', false), s * 0.07, 0.05, 0.09));
      head.add(at(mesh(new THREE.SphereGeometry(0.018, 5, 4), '#111111', false), s * 0.078, 0.052, 0.136));
    }
    for (let i = 0; i < 5; i++) {
      const spike = mesh(new THREE.ConeGeometry(0.03, 0.2, 4), '#f3eee2');
      spike.rotation.set((i % 2) * 0.5 - 0.2, 0, (i - 2) * 0.35);
      head.add(at(spike, (i - 2) * 0.045, 0.24, -0.03));
    }
  } else if (who.habit === 'greedy') {
    body.scale.set(1.42, 1.2, 1.28);
    body.position.y = 0.5;
    head.scale.set(0.85, 0.9, 0.85);
    // Something green hanging out of her mouth, always.
    const leaf = mesh(new THREE.ConeGeometry(0.04, 0.22, 4), '#6fae45');
    leaf.rotation.set(1.9, 0, 0.5);
    head.add(at(leaf, 0.07, -0.09, 0.2));
  } else if (who.habit === 'loner') {
    root.scale.setScalar(1.02);
    for (const s of [-1, 1]) {
      // Half-shut, unimpressed.
      head.add(at(mesh(new THREE.SphereGeometry(0.036, 6, 5), '#f2c84b', false), s * 0.06, 0.045, 0.1));
      const lid = mesh(new THREE.BoxGeometry(0.075, 0.03, 0.05), '#2d2421');
      lid.rotation.z = s * -0.25;
      head.add(at(lid, s * 0.06, 0.07, 0.11));
    }
  } else {
    root.scale.setScalar(0.66);
    head.scale.setScalar(1.25);
    for (const s of [-1, 1]) {
      const bow = mesh(new THREE.ConeGeometry(0.06, 0.13, 5), '#ef7fa4');
      bow.rotation.z = s * 1.57;
      head.add(at(bow, s * 0.07, 0.2, -0.02));
    }
    head.add(at(mesh(new THREE.SphereGeometry(0.035, 6, 5), '#d85f88'), 0, 0.2, -0.02));
  }
  fuse(body);
  fuse(head);
  const top = who.habit === 'lamb' ? 1.75 : who.habit === 'greedy' ? 1.35 : 1.2;
  const tag = label(who.name, 'sheep-tag');
  tag.position.y = top;
  const say = label('', 'sheep-say');
  say.position.y = top + 0.45;
  say.visible = false;
  root.add(tag, say);
  return { rig, tag, say, mood: 0 };
}

/** The bubble over her head: what she's up to. Returns true when it just changed to something new. */
export function castSay(c: CastRig, mood: number): boolean {
  if (mood === c.mood) return false;
  c.mood = mood;
  const s = SAY[mood];
  c.say.visible = !!s;
  if (s) {
    c.say.element.textContent = s[0];
    c.say.element.className = `sheep-say ${s[1]}`;
  }
  return !!s;
}
