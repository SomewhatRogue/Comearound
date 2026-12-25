# The Drove (endless run)

**Built (2026-12-24, Claude Opus 5.6):** step 1 below, plus waves, weather by the stretch, the ford with a
current and the shut gate. How it works: `src/shared/route.ts` (what a leg has on it),
`src/server/{fox,traffic,river,gate}.ts`, `src/client/valley/{lands,routes,gateway}.ts`. Why: `docs/DECISIONS.md`.
**Built since:** treats, bones and the wardrobe (`treats-and-wardrobe.md`). **Not built:** forks, night and wolves (Kyle: "ignore wolves for now"), the Daily Drove.
To add a new trouble: a name in `Trouble`, a line in `SAY_NEW`, a chip in `client/valley/routes.ts`, a place in
`LATER`, and what it puts on the road in `build()`. Then `scripts/road-bench.ts` and `scripts/road-shots.cjs`.

The original plan:

Kyle, 2026-12-24: see how far you can get with a large enough flock, fight off predators, pick up more
sheep as you go, lose some to the road, unlock treats, powerups and cosmetics for your dog.

One sentence: **a road that never ends and is never the same twice; go as far as you can with as many
sheep as you can keep.** Co-op, up to 8, bots optional, about 10 to 15 minutes for a good run.

## What exists today (so what this adds)

- Random now: sheep moods, goat plans, gusts, lightning, teams, and which 3 of 5 fields a match draws.
  Maps, flocks and hazards are fixed, so a course plays much the same each time.
- Saved now: best score per course on your own device, and a room leaderboard that ends with the room.
- No unlocks: every breed, coat and collar is free.

## Rules (EARS)

- The room shall build the road from a seed, one stretch at a time, from hand-made stretch types (lane,
  meadow, bridge, wood, road crossing, moor, village), so everyone in a room sees the same road.
- When the flock reaches a milestone fold, the pack shall rest, bank the distance, and choose one of
  three treats together.
- While the pack is between folds, stray sheep shall wait off the path; when a dog brings one in, it
  joins the flock for good.
- If a sheep is left behind, carried off or hit on a road, then it is out of the run.
- When a fox comes, it shall stalk the sheep furthest from any dog; barking or charging sends it off.
- When wolves come (later stretches), they shall come in twos and threes from different sides, so one
  dog can't cover it.
- If the flock falls below the number the next gate asks for, then the run ends. The number rises.
- When the run ends, the results shall show distance, sheep brought home, strays found and the roll call.

## Risk and reward

- More sheep score more per metre, but string out further and are harder to guard.
- Forks: the short way has a busy road; the long way has a stray or a treat.
- Weather and night come on with distance. Night is when the wolves are out.

## Treats (last one run)

Big Bark, Squeaky Toy (sheep come to it), Good Boots (no slowing in mud or water), Second Wind, Keen Nose
(strays show on the map), Biscuit Tin (one rescued sheep comes back). Everyone picks; the pack gets the
most popular one.

## Unlocks (kept)

- Bones earned by distance, strays found and named sheep brought home.
- Spent on looks only: bandanas, hats, tags, coats of flowers, bark sounds, trails. The one thing that
  makes a dog stronger is stamina, and that comes from sprinting (already built, `fitness.ts`), never
  from bones.
- Everything that's free now stays free.
- Kept on your own device first. Following you between devices needs an account; not in the first build.

## Daily Drove

The date is the seed: same road for everyone that day, one shared top list. A few Redis commands per
finished run, so it fits the free plan (count it first: `docs/REALTIME-REDIS-BUDGET.md`).

## Order

1. Endless seeded road, strays, foxes, dangerous roads, gates that ask for a number, distance score.
2. Folds with treats; wolves, night, forks.
3. Bones and a wardrobe in My dog.
4. Daily Drove and its shared list.

## Open

- What a sheep looks like when it's lost: assume cartoon (it tumbles, sits up dizzy, wanders off home).
