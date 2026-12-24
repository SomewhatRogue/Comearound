/**
 * Where the dog creator happens: a flat stone beside the lane, the whole valley behind it, late
 * light coming in from the side. One dog on it, turned however you've dragged it.
 */
import * as THREE from 'three';
import type { Look, PublicView } from '../../shared/protocol';
import { VALLEY, trackAt } from '../../shared/valley';
import { breedScale } from '../models';
import type { Stage } from '../scene';
import { grassUniforms } from './grass';
import { groundAt } from './ground';

const Z = 62;
const AT = { x: trackAt(VALLEY.drive!, Z) - 1.6, z: Z };
/** How high the stone stands. */
export const PERCH = 0.42;
export const STAND_DAY = 0.4;

export class Stand {
  private stone: THREE.Group | null = null;
  private size = 1;
  private ratio = 0;

  /** Put the stone out, or take it away. */
  set(stage: Stage, on: boolean): void {
    if (on && !this.stone) this.stone = makeStone();
    if (!this.stone) return;
    if (on && !this.stone.parent) {
      this.stone.position.set(AT.x, groundAt(VALLEY, AT.x, AT.z), AT.z);
      stage.scene.add(this.stone);
      grassUniforms.uClear.value.set(AT.x, AT.z + 3.5, 6);
      // One dog, close up, standing still: worth drawing sharper than a running game.
      this.ratio = stage.renderer.getPixelRatio();
      if (stage.renderer.shadowMap.enabled) stage.renderer.setPixelRatio(Math.max(this.ratio, Math.min(2.25, window.devicePixelRatio)));
    } else if (!on && this.stone.parent) {
      this.stone.removeFromParent();
      grassUniforms.uClear.value.z = 0;
      stage.renderer.setPixelRatio(this.ratio);
    }
  }

  /** The room as the drawing code should see it: just you, standing on the stone. */
  view(pub: PublicView, you: string, look: Look, turn: number, pats: number): PublicView {
    const me = pub.dogs.find((d) => d.id === you)!;
    const dog = { ...me, ...AT, look, rot: turn, posture: 'walk' as const, down: false, frozen: false, cower: false, spectator: false, lineup: false, team: 0 as const, mud: 0, barks: 0, pets: pats };
    return { ...pub, fieldId: VALLEY.id, fieldIdx: 0, mode: 'trials', phase: 'lobby', sheep: [], goats: [], dogs: [dog] };
  }

  /** `free`: the part of the screen (pixels) the dog has to itself. The camera is dead centre; the caller shifts it there. */
  aim(stage: Stage, look: Look, free: { w: number; h: number }, dt: number, cut: boolean): void {
    const cam = stage.camera;
    // Small dogs get a closer look, but a chihuahua still looks smaller than a shepherd.
    const want = 0.42 + 0.58 * breedScale(look.breed);
    this.size = cut ? want : this.size + (want - this.size) * (1 - Math.exp(-dt * 6));
    const s = this.size;
    const perMetre = Math.min((free.h * 0.74) / (1.3 * s), (free.w * 0.8) / (1.5 * s));
    cam.fov = 30;
    cam.far = 900;
    const far = innerHeight / (2 * Math.tan((15 * Math.PI) / 180) * perMetre);
    const y = groundAt(VALLEY, AT.x, AT.z) + PERCH;
    cam.position.set(AT.x, y + 0.42 * s + far * 0.075, AT.z + far);
    cam.lookAt(AT.x, y + 0.42 * s, AT.z);
    cam.updateProjectionMatrix();
  }

  /** After the valley has set its light: bring the sun round to the front and side, so the dog has shape. */
  light(stage: Stage): void {
    const y = groundAt(VALLEY, AT.x, AT.z);
    stage.sun.position.set(AT.x - 11, y + 13, AT.z + 17);
    stage.sun.target.position.set(AT.x, y, AT.z);
    stage.sun.target.updateMatrixWorld();
    stage.hemi.intensity *= 1.45;
  }
}

function makeStone(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#b3ab99', roughness: 1, flatShading: true });
  const slab = (r: number, h: number, y: number, seed: number, sides: number) => {
    const geo = new THREE.CylinderGeometry(r * 0.94, r, h, sides, 1).toNonIndexed();
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = Math.hypot(p.getX(i), p.getZ(i)) > 0.01 ? 1 + 0.07 * Math.sin(a * 3 + seed) + 0.04 * Math.sin(a * 5 + seed * 2) : 1;
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    const s = new THREE.Mesh(geo, m);
    s.position.y = y;
    s.castShadow = s.receiveShadow = true;
    g.add(s);
  };
  slab(1.12, 0.5, -0.02, 1, 11);
  slab(1.0, 0.2, PERCH - 0.1, 4, 13);
  return g;
}
