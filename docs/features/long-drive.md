# The Long Drive (v2, first stretch)

One flock, one connected valley: High Fold Farm, Turnip Lane, River Meadow, Owl Wood, Thistlewick
Green. About 5 minutes, afternoon to dusk. It is a course like any other (`drive`, one field,
`valley`), so rooms, bots, rejoin, save and host hand-off all come for free. The old fields stay.

## Rules (EARS)

- The room shall move the flock along one corridor whose walls never leak (`shared/valley.ts`).
- When Duchess finds three or more sheep ahead of her (every 24 to 40 s at most), she shall run for
  the front. No bell, no sulking when barked at (Kyle: "too much of a thing").
- While any sheep is over the bridge, sheep on the near side shall line up and cross too, right off
  the far end.
- When Bolt takes a fright she shall bolt, then be sensible for 15 to 26 s.
- While Pudding is in a tasty patch she shall eat, for 9 s at most per patch.
- If a dog is within 6.5 m of Trouble, then she shall not sneak off.
- While a calm dog is within 8 m, Button shall trot after it instead of running from it.
  She shall prefer a player to a bot, and the others shall not drift toward her while she follows.
- Bot dogs shall not count Button as part of the flock. If she is left 13 m behind with no player near,
  then one bot shall go back and lead her to the flock.
- While most of the flock is in, one bot shall hold the gate, and the same one until the end.
- If a sheep or dog is in the road ahead, then the tractor shall stop and honk, and never hit anyone.
- When the run ends, the results shall show the roll call: who got home, in what order, and what
  each named sheep got up to.

## Where things are

- Rules: `shared/valley.ts` (the shape, the cast), `server/cast.ts` (habits), `server/tractor.ts`.
- Look: `client/valley/`: `ground` (heights, colours, hillside fields), `grass`, `hedges`, `kit` (trees,
  walls), `places` (farm, bridge, village), `sky` (one number drives the day), `camera`, `castrig`,
  `hud`, `title`, `view` (puts it together; `ease()` thins the grass if the device is slow).
- Tests: `tests/drive.test.ts`. Bots: `tsx scripts/drive-trace.ts 8`, and
  `tsx scripts/drive-idle.ts 12 [away]` (does a bot ever just stand there?). Pictures:
  `SHOTS=title,farm,bridge,dusk SIZE=desk|phone|wide node scripts/drive-shots.cjs` after a build.
- Preview build: `npx vite build -c vite.solo.config.ts`, then `scripts/drive-preview.py OUT.html`.

## Not yet

A playable goat, a daily drive with a shared leaderboard, a longer valley with choices of route.
