# The low follow camera: a brief for another game

Written for a Claude (or a person) adding this camera to a different game. It comes from Come Bye's
"The Long Drive", a Three.js game where you're a sheepdog driving a flock down a valley. Nothing here
needs that code: the numbers, the reasons and a standalone version are all below.

**In one line:** sit low behind the player with the horizon in frame, never rotate, and when the
player turns back or loses track of what matters, lift up and look down.

Status: built and tested in The Long Drive in desktop and phone-sized browser windows. The person who
asked for this has not yet given a verdict on how it feels, so treat the numbers as a strong starting
point, not a final answer.

## Before you build: does it fit?

Ask or work out these first.

1. **Do players mostly travel one way?** Journeys, chases, escorts, lanes and runners fit well. If they
   roam or fight in every direction, use the classic overhead (below) or the turning version (last section).
2. **What must the player see besides their character?** Here, a flock just ahead. That thing decides
   when the camera lifts.
3. **How tall is the character, in this game's units?** Every distance below scales from it.
4. **Is there something worth seeing far off?** The low view earns its keep by showing a destination
   (here a church spire, visible from the first step). Without one, it's a lot of empty sky.
5. **Phone upright, sideways, or desktop?** Upright needs its own numbers. Don't reuse the wide ones.

## The numbers

Distances are metres, in a world where the dog and the sheep are each about 0.9 tall.
"Down" is the tilt below level. **Field of view is vertical.**

| View | Height above ground | Distance behind | Down | FOV |
|---|---|---|---|---|
| Low, wide screen | 5.6 | 11.6 | 12.5° | 46° |
| Low, phone upright | 8.2 | 12.8 | 17.5° | 60° |
| Lifted, wide screen | 16 | 10 | 57° | 46° |
| Lifted, phone upright | 19 | 10.5 | 60° | 60° |
| Classic overhead, wide | 19 | 14 | 54° | 34° |
| Classic overhead, phone upright | 28 | 17 | 59° | 34° |

- **Phone sideways** uses the wide low view with a 44° FOV (when the screen is under 500 px tall).
- **Scaling:** multiply heights and distances by `your character's height / 0.9`. Leave angles, FOV and
  easing alone. A 1.8 tall person means double: about 11 up and 23 back. If that feels remote, scale
  by 1.5 first and judge by eye.
- **Where things land on screen, low view:** the character's feet are about three quarters of the way down
  and the horizon about a quarter of the way from the top. In the lifted view the character is at the centre.
  Match those positions and you've matched the look, whatever the units.

## Why it works (keep these even if the numbers change)

1. **Always show sky.** The tilt must be less than half the FOV, or the horizon leaves the frame and the
   sense of distance goes with it. Low view: 12.5 against 23. Hills or walls that are too tall undo this too.
2. **Never rotate.** The camera always faces the direction of travel. "Up" on the stick always means the same
   thing, which matters most on a phone.
3. **Aim by angle, not at the character.** Tilt is set directly. If you point the camera at the character
   instead, it bobs with every step and drops the horizon.
4. **Lift for a reason, and let it settle slowly.** Rising is quicker (rate 2.6) than settling (1.5), so it
   answers fast and doesn't bounce.
5. **Follow the ground, not the character's feet.** Use terrain height under them, eased slowly (rate 3), so
   jumps and bumps don't shake the view. Sideways and forward ease faster (rate 6).

## When it lifts

`back` runs from 0 (low) to 1 (fully lifted). In The Long Drive:

- **1** when the player steers back toward the camera (more than about a third of full stick).
- **0.6** when more than half of the flock within 24 m is more than 2 m behind the player.
- **0** otherwise, and whenever play isn't running.

For another game, swap the flock for whatever the player can't afford to lose: enemies behind them,
an escort, teammates, a dropped item.

## Standalone code (Three.js)

Travel is toward -z, and the camera sits on the +z side.

```ts
import * as THREE from 'three';

const RAD = Math.PI / 180;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt); // same feel at any frame rate

export class LowFollowCamera {
  private lift = 0;
  private at = new THREE.Vector3();
  private want = new THREE.Vector3();
  private fresh = true;

  /** scale: your character's height divided by 0.9. */
  constructor(private cam: THREE.PerspectiveCamera, private scale = 1) {}

  /** Call on spawn or teleport, so it cuts instead of flying across the map. */
  reset(): void {
    this.fresh = true;
    this.lift = 0;
  }

  /** x, z: the character. ground: terrain height under it. back: 0..1, how much to lift. dt: seconds. */
  update(x: number, ground: number, z: number, back: number, dt: number, screenHeight = innerHeight): void {
    const { cam, at, want, scale } = this;
    const portrait = cam.aspect < 1;
    this.lift += (back - this.lift) * ease(back > this.lift ? 2.6 : 1.5, dt);
    const k = this.lift * this.lift * (3 - 2 * this.lift); // soft at both ends
    const mix = (low: number, high: number) => low + (high - low) * k;

    const height = (portrait ? mix(8.2, 19) : mix(5.6, 16)) * scale;
    const behind = (portrait ? mix(12.8, 10.5) : mix(11.6, 10)) * scale;
    const down = (portrait ? mix(17.5, 60) : mix(12.5, 57)) * RAD;
    const fov = portrait ? 60 : screenHeight < 500 ? 44 : 46;

    want.set(x, ground + height, z + behind);
    if (this.fresh) at.copy(want);
    this.fresh = false;
    at.x += (want.x - at.x) * ease(6, dt);
    at.y += (want.y - at.y) * ease(3, dt);
    at.z += (want.z - at.z) * ease(6, dt);

    cam.position.copy(at);
    cam.lookAt(at.x, at.y - Math.sin(down), at.z - Math.cos(down));
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }
}
```

Set the camera's far distance past your furthest scenery (The Long Drive uses 900).

## Other engines

- **Unity:** FOV is vertical, so the numbers carry over. Travel is usually +z, so put the camera at
  `z - behind`, and set the rotation to `Quaternion.Euler(down, 0, 0)`. Update it in `LateUpdate`.
- **Unreal:** FOV is **horizontal** and units are centimetres. 46° vertical is about 74° horizontal at 16:9;
  60° vertical is about 30° horizontal on a tall phone (9:19.5). Convert with
  `2 * atan(tan(vertical / 2) * width / height)`. Tilt is a negative pitch. Turn off the spring arm's
  "use pawn control rotation" so it doesn't turn with the player.
- **VR:** don't use this as it is. A camera that lifts and tilts by itself makes people feel sick.

## What the low view needs around it

A low camera shows much more of the world than an overhead one, so these came with it:

- **See-through leaves.** Trees will block the character. Fade anything within about 1.1 to 2.4 m of the line from
  the camera to the character, and of a second line to a point 7 m ahead of them. Keep it solid below
  about 0.5 m above the character's middle, so trunks still look rooted. The game does this in the tree
  shader by dropping pixels in a fine dot pattern, which avoids transparency sorting.
- **Distance.** Haze, a sky with some life in it, and layered hills. Haze also hides where the detail stops.
- **Pointers to what's off screen.** The low view can't show what's behind, so a small edge marker names it.
- **Labels that make room.** Things bunch up when seen from low down, so overlapping name tags hide.
- **Draw less.** With the horizon in view, far more gets drawn. Split trees and walls into chunks so
  what's behind the camera is skipped, and thin the grass if the frame rate drops.

## The opening shot (optional)

Start about 15 m above and 12 m behind the low position (and 7 m to one side), tilted about 11 degrees down, then
glide into the low view with a smooth start and stop. It shows the destination before the player takes
control. In The Long Drive it plays while the intro card is up.

## If the player needs to turn (not built or tested)

For a roaming game, keep the heights, tilt and lift, and turn the camera slowly toward where the player is
heading. Suggested start: ignore changes under about 25 degrees, turn at an easing rate near 1.5, never turn
while they're backing toward the camera (lift instead), and make the stick relative to the camera. This
gives up the "never rotate" simplicity, so try it on a phone early.

## How to check it

1. Screenshot at 1200x750, 844x390 and 393x780. Is there sky in all three? Is the character about three
   quarters of the way down?
2. Walk straight back toward the camera. You should see where you're going before you get there.
3. Flick the stick back and forth. The view should not pump up and down.
4. Stand behind the biggest tree. You should still see the character.
5. Then have a person play it. How it feels is the only test that counts.
