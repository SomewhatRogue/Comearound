# PLAN

## Current slice

**Treats and the wardrobe** (Claude Opus 5.6, 2026-12-24, live on comebye.online). Picks at every rest, picnic
baskets, bones, 38 things to wear that fit all 22 animals. Waiting on Kyle's verdict on prices and on how strong
the treats are. No wolves for now. Spec: `docs/features/treats-and-wardrobe.md`.

Before that (live since 2026-12-24):

**v2: five roads, one endless** (Claude Opus 5.6, 2026-12-24, branch `long-drive`). Harvest, moor, snow and The
Drove, playable end to end; waiting on Kyle's verdict on pace and difficulty. Spec: `docs/features/the-drove.md`.

Before that:

**v2: The Long Drive, first stretch** (Claude Opus 5.6, 2026-12-23, branch `long-drive`). Playable end
to end; waiting on Kyle's verdict on look and feel before the playable goat and the daily drive.
Spec: `docs/features/long-drive.md`.

Before that:

**Slice 2: Come Bye! herding, end to end** (Claude Opus 5.5, 2026-10-30). Built and verified;
waiting on Kyle's first play. Spec: `docs/features/slice-02.md`.

## Done

- [x] Multiplayer foundation (kept from slice 1): rooms, token rejoin, held seats, host hand-off,
      spectators, solo mode in the browser, Node dev server, PartyServer worker
- [x] Herding sim: boids flock, flight zones by posture, the eye, lying down calms, barks and
      bleats as noise, lonely sheep rejoin, follow-the-leader at the gate, fences that never leak
- [x] The goat: wanders, bleats (scatters sheep), barely gives way, comes to stare down whoever
      barks too much near it (frozen 4 s, NAUGHTY close-up)
- [x] Co-op Trials (3 fields) and Versus (2 teams, 3 fields, own-colour sheep, raider bots at 3+ a side)
- [x] Scoring: sheep, time left once all are in and held, calm herding (fewer barks), goat bonus
- [x] Room leaderboard (top 10) and a best-run per browser
- [x] Herding bots: groups, outrun on a wide arc, flanks, gate keeper, corner rescue
- [x] 8 breeds (the pack's four first), 8 coats, 3 eye colours, 10 collars; postures pose the spine
- [x] HUD, intro cards, field score cards, results; phone controls held sideways
- [x] Lobby practice flock
- [x] 12 unit tests; bot bench; probe with 3 browsers including a phone

## Done (night of 2026-10-30)

- [x] iPhone controls fixed (negative touch ids); portrait plays; `?diag` readout
- [x] Goat mischief and several goats; harder herding; prettier fields
- [x] Tricky and Wild courses: streams and bridges, mud, brambles, broken fences, wind and scent,
      rain and lightning, black-and-white sorting, a 72 m pasture with 24 sheep; Riverside versus
- [x] Farm props, minimap, six synthesized lofi tracks

- [x] Dogs can walk into pens in the trials (versus keeps them out)
- [x] Co-op on the shareable page over the viewer's live room (join a friend's game; host runs it)

- [x] Vercel deploy: peer-to-peer online rooms (host's browser runs the game), Solo / With friends switch, join pop-ups
- [x] Dressing-room camera in the lobby; visible collars
- [x] Online rooms through a Vercel WebSocket relay with Redis (replaces WebRTC/PeerJS); relay and browser tests

## Done (2026-10-31, from Kyle's playtests)

- [x] Online with friends on comebye.online (relay + Redis), rejoin after a crash, link preview
- [x] Bark voices, mud and Clean dogs, play as a chicken, agility (lobby and Big Sky), lofi piano tracks
- [x] The hub: everyone runs free in a roomier meadow; My dog / Friends / Play buttons; Versus its own section
- [x] Highland course; Duck Pond (Gentle) and Mill Race (Tricky); three more versus fields, a match draws three

## Next (in order)

1. Kyle plays it with friends (solo link first, then a hosted room). Collect taste calls:
   speeds, flight distances, bark strength, how often the goat comes over, camera height.
2. Kyle adds Redis (Marketplace) to the Vercel project; test online rooms on two phones.
3. Persistent leaderboard (D1) keyed by the pack's names; guest identity, then Discord linking.
4. Dog photo upload (Kyle's wish): photo becomes a collar tag / portrait at minimum; coat colours
   sampled from the photo as a stretch.
5. A nip (Kyle floated it): short-range shove for stubborn sheep and to bump other dogs in versus.
6. More fields (a bridge, a lane between hedges, a moving gate), weather, a shepherd's whistle.
7. Discord Activity: URL mappings, instanceId as room.
