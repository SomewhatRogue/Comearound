# The Long Drive (v2, first stretch)

One flock, one connected valley: High Fold Farm, Turnip Lane, River Meadow, Owl Wood, Thistlewick
Green. About 5 minutes, afternoon to dusk. It is a course like any other (`drive`, one field,
`valley`), so rooms, bots, rejoin, save and host hand-off all come for free. The old fields stay.

## Rules (EARS)

- The room shall move the flock along one corridor whose walls never leak (`shared/valley.ts`).
- When Duchess (the leader) is barked at from within 7.5 m, she shall plant her feet for 3.5 s and the
  flock shall stop following her.
- While Duchess is over the bridge, sheep on the near side shall line up and cross after her, right
  off the far end.
- When Bolt takes a fright she shall bolt, then be sensible for 15 to 26 s.
- While Pudding is in a tasty patch she shall eat, for 9 s at most per patch.
- If a dog is within 6.5 m of Trouble, then she shall not sneak off.
- While a calm dog is within 8 m, Button shall trot after it instead of running from it.
- If a sheep or dog is in the road ahead, then the tractor shall stop and honk, and never hit anyone.
- When the run ends, the results shall show the roll call: who got home, in what order, and what
  each named sheep got up to.

## Where things are

- Rules: `shared/valley.ts` (the shape, the cast), `server/cast.ts` (habits), `server/tractor.ts`.
- Look: `client/valley/`: `ground` (heights, colours, hillside fields), `grass`, `hedges`, `kit` (trees,
  walls), `places` (farm, bridge, village), `sky` (one number drives the day), `camera`, `castrig`,
  `hud`, `title`, `view` (puts it together; `ease()` thins the grass if the device is slow).
- Tests: `tests/drive.test.ts`. Bots: `tsx scripts/drive-trace.ts 8`. Pictures:
  `SHOTS=title,farm,bridge,dusk SIZE=desk|phone|wide node scripts/drive-shots.cjs` after a build.
- Preview build: `VITE_DRIVE=1 npx vite build -c vite.solo.config.ts`. `?drive` opens the title anywhere.

## Not yet

A playable goat, a daily drive with a shared leaderboard, a longer valley with choices of route.
