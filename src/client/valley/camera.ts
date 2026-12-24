/**
 * The drive's camera: low behind your dog with the valley opening out ahead, sky and all. When you
 * turn back for stragglers it lifts and looks down, so you can see what's behind you. The intro
 * comes in high over the farm and settles in behind you.
 */
import * as THREE from 'three';
import type { Stage } from '../scene';

export class DriveCamera {
  /** 0: low, looking up the valley. 1: lifted, looking down. */
  private lift = 0;
  private at = new THREE.Vector3();
  private fresh = true;

  reset(): void {
    this.fresh = true;
  }

  /** `back`: how much you need to see behind you (0..1). `intro`: 0 at the start of the flyover, 1 when it's over. */
  update(stage: Stage, x: number, y: number, z: number, back: number, intro: number, dt: number): void {
    const cam = stage.camera;
    const portrait = cam.aspect < 1;
    const short = !portrait && innerHeight < 500;
    this.lift += (back - this.lift) * (1 - Math.exp(-dt * (back > this.lift ? 2.6 : 1.5)));
    const k = this.lift * this.lift * (3 - 2 * this.lift);
    const mix = (a: number, b: number) => a + (b - a) * k;
    const fov = portrait ? 60 : short ? 44 : 46;
    const h = portrait ? mix(8.2, 19) : mix(5.6, 16);
    const d = portrait ? mix(12.8, 10.5) : mix(11.6, 10);
    const pitch = (portrait ? mix(17.5, 60) : mix(12.5, 57)) * (Math.PI / 180);
    const want = new THREE.Vector3(x, y + h, z + d);
    if (this.fresh) this.at.copy(want);
    this.fresh = false;
    const e = 1 - Math.exp(-dt * 6);
    this.at.x += (want.x - this.at.x) * e;
    this.at.y += (want.y - this.at.y) * (1 - Math.exp(-dt * 3));
    this.at.z += (want.z - this.at.z) * e;
    const i = intro * intro * (3 - 2 * intro);
    // The flyover: from high over the farm, looking down the whole valley to the spire.
    const sky = 1 - i;
    cam.position.set(this.at.x + sky * -7, this.at.y + sky * 15, this.at.z + sky * 12);
    const p = pitch * i + 0.2 * sky;
    cam.lookAt(cam.position.x + sky * 0.12, cam.position.y - Math.sin(p), cam.position.z - Math.cos(p));
    if (cam.fov !== fov || cam.far !== 900) {
      cam.fov = fov;
      cam.far = 900;
      cam.updateProjectionMatrix();
    }
  }

  /** The title screen: behind the flock (at z) as it walks down the valley. */
  title(stage: Stage, ground: (x: number, z: number) => number, lane: number, z: number, time: number): void {
    const cam = stage.camera;
    const portrait = cam.aspect < 1;
    const x = lane * 0.7 + Math.sin(time * 0.09) * 1.6;
    const back = portrait ? 17 : 16;
    cam.position.set(x, ground(lane, z) + (portrait ? 5.6 : 4.8), z + back);
    const p = (portrait ? 0.3 : 0.27) + Math.sin(time * 0.07) * 0.01;
    // Sideways on a phone the card fills the right half, so look past the flock and leave them the left.
    const off = !portrait && innerHeight < 560 ? 0.36 : (lane - x) * 0.05;
    cam.lookAt(x + off, cam.position.y - Math.sin(p), cam.position.z - Math.cos(p));
    cam.fov = portrait ? 58 : 44;
    cam.far = 900;
    cam.updateProjectionMatrix();
    this.fresh = true;
  }
}
