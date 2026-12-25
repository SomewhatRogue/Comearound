# DECISIONS

Newest first. Each entry says what was decided and why, signed with the model.

## 2026-12-24: Treats, bones and the wardrobe (Claude Opus 5.6)

Kyle: "push all this to main I love it and lets ignore wolves for now lets get to treats and cosmetic
unlocks". Main went live with the five roads, and with this the same evening (e883dfa, on his word).

**Everyone picks their own treat.** Not a pack vote: nobody waits for an argument, and two players end up with
different dogs. Three on offer, always one to use and mostly powerups you haven't got. The rest is 18 s and
cuts to 3 once everybody has picked, so solo players aren't kept waiting. If you don't pick, you get the first.

**One treat to use at a time, one button.** A phone already has three. The fourth sits above Sprint and is only
there while you're holding something. F on a keyboard.

**Treats beat trouble, they don't win for you.** Boots answer rivers and bogs, Steady On answers storms, Guard Dog
and Something Dead answer foxes. The Squeaky Toy is the strong one (sheep come TO you), so it has three goes.

**Looks only cost bones, and bones only buy looks.** Nothing that was free costs anything now. About 15 to 40
bones a field against 20 to 150 an item: the first hat after one field, all of it in four or five hours. Eight
things can't be bought, only earned. The Santa hat is free in December and yours to keep.

**One maker per item, fitted by the dog.** Each dog hands over its own measurements (skull, eyes, nose, collar ring,
body rings), so jumpers and coats are the dog's own skin a little further out and nothing was fitted by hand
to 22 animals. Name tags lift clear of hats: from behind they hid them.

**The bots wear a thing each**, so you see there are clothes before you find the wardrobe.

## 2026-12-24: Waves, passing weather, a river that takes you with it, and a shut gate (Claude Opus 5.6)

Kyle: rain, low visibility and lightning for some parts; harder, then a reprieve; a river with some
current; or you have to leave the sheep, do the obstacles and rejoin them.

**Waves.** The Drove goes in fives: three legs that build, a rough one, then a quiet one with nothing on it
but turnips and five strays, whose gate asks for no more than the last. The first wave is always the same
(nothing, river, fox, storm). After that the order of new troubles is shuffled per run.

**Weather belongs to a stretch of road** (`drive.skies`), not a whole field: it comes down as the flock gets
there and clears once they're through. Mist: about 40 m of sight, names only readable close up, and the
map only shows sheep and foxes near you. Rain and storms shut the valley in too. Lightning now lights the
valleys (their daylight was painting over the flash).

**The current** (`server/river.ts`). A wide ford instead of a bridge. Everything in the water is carried
sideways; a sheep who drifts off the bottom is swept 9 to 13 m down and climbs out on the bank she was
nearer. Never lost, only somewhere you have to go and get her. First tuning swept 46 to 64 a leg with a big flock;
now it's usually under 10.

**The shut gate** (`server/gate.ts`). A wall across with a gate in it. Sheep wait. A strip down one side has a
wall, a log, a tunnel, a tyre and a hurdle that only dogs can do; ring the bell beyond and it's open for
good. If a player's about, bots leave it to you for 16 s before one goes. Foxes like to lie up near it.

**Fairness.** Out of time with enough of them on the green: 20 s of last call. Greedy sheep remember every
patch they've finished (they went round and round between two).

**Checked:** 840 roads, no faults; two bots with a player who never moves get 5 to 12 legs. Small props are
baked into one mesh per valley (about 100 fewer draws at a gate).

## 2026-12-24: Four more roads, and The Drove, which never ends (Claude Opus 5.6)

Kyle: more long drive types, eventually infinite or more random, with obstacles added over time.

**Roads are built, not drawn.** `src/shared/route.ts` makes a whole valley (a "leg") from an id like
`leg:drove:4821:3`. Same size and same rules as the Long Drive's valley, so everything that plays or
draws that valley plays and draws these, and only the id goes over the wire. 680 of them were checked
for pinch points, blocked tracks and things in walls. The Long Drive itself is unchanged.

**Four lands** (`client/valley/lands.ts`): green, harvest, moor, snow. Colours, trees, light, roofs and
air come from there; farms and villages swap sides, paint and names per leg.

**The Drove.** Twelve sheep, one leg after another. Each gate wants a number, one more each time (5, 6,
7, 8, 10...); too few and the run ends. Whoever got in comes along, by name. Each leg adds one new thing:
river, fox, tractor, goat, post van, bogs, rain, brambles, foxes, thunder. Your best is counted in
gates, not points: "how far did you get" is the question. Time carries on from leg to leg, three legs
to a day.

**Foxes** shadow the flock behind the wall and go for whoever is furthest from a dog, then drag her off;
a bark or a dog running at it makes it let go. **The post van** never stops, honks, and bumps two sheep at
most each time through (it took thirteen at once at first). Lost is always cartoon: she flies up, sits
down dizzy, and goes home. **Strays** wait well off the track saying "baa?"; go near and they join.
Unfound ones never count against you, but the rest card says how many you missed.

**Drawing.** Two valleys are kept at most besides the menu's; the next leg is built behind the rest card
(about 0.65 s of work here), and old ones and old sheep hand their shapes back.

## 2026-12-24: Sprint button, stamina that grows, and Down becomes Sneak (Claude Opus 5.6)

Kyle: wants a sprint button and a stamina meter that can get better with time; people don't get what
Down does.

**Sprint.** Phones have a Sprint button (hold it, or tap to keep running). Dragging past the stick's ring
no longer sprints: nobody knew, and it scared sheep by accident. The ring round the button is your
stamina; a computer has the bar. Run right out and you're puffed: no sprinting until 32 is back,
instead of stuttering at zero. The ring is placed by size, not by its edges: on Kyle's iPhone it sat off
centre. The extra stamina's arc is centred over the top.

**Fitness.** Every metre you sprint counts, 10 levels, each +8 stamina (100 up to 180), the first after
150 m. Extra stamina shows as a second ring. It belongs to the player, not the breed, and lives on
their device (`cb-sprinted`); `Look.fit` carries it to the room, which clamps it. Versus ignores it, so
teams stay even. It is the one unlock that is more than looks.

**Sneak.** Down did two jobs and named neither. The button says SNEAK, then GET UP while it's on, and a
label says what you're doing and what the sheep do ("Lying down: sheep near you settle").

**Tips.** `coach.ts`: four one-line tips in your first runs (sneak, lie down, sprint, bark), each gone
once you've done it. Menu, "Show me the tips again".

## 2026-12-24: Duchess loses the bell, and the bots learn Button (Claude Opus 5.6)

Kyle: the sheep with the bell is annoying, too much of a thing; Button follows Scout and Scout stops.
He loves the personalities themselves.

**Duchess.** Bell gone, sound and model. Barking near her no longer stops the flock. Her habit now:
she can't stand being behind, so now and then she runs to the front ("me first"). The bridge rule no
longer needs her: once anyone is over, the rest follow.

**Button.** Measured with `scripts/drive-idle.ts`: a bot leading her stood still for up to 78 s, because
it waited at each bend for her to pass it and she always stops a step behind. Worse, with the player
hanging back, half the runs got no sheep home, since she counted as part of the flock the bot was
behind, and as company the others drifted back to. Now bots ignore her while she tags along, one goes
back for her only if she's truly left behind, the flock doesn't gather round her while she's
following, and she'd rather follow a player. Also, two bots kept swapping the gate job and blocked the
gate; now one keeps it. After: 32 runs, everyone home (bar Button when she chose to stay with a player
who never left the farm). Runs are quicker, about 2.5 to 3.5 minutes with bots; slow the flock or
lengthen the valley if that feels short.

## 2026-12-24: The pack hangs on the signpost (Claude Opus 5.6)

Kyle: the pack card blocked the scenery on phones, and the film-like view is what he likes about the
home page. The card is gone. Everyone's faces now sit on top of the post (yours big, friends beside
it, crown on the host, "+3" past five) with one "Invite friends" tab that shrinks to a plus once
someone's in. Tap it for the full Your pack page. Rule: nothing sits between the title and the
signpost on an upright phone except short-lived notes. The line under the title takes a turn saying
whose pack it is. Notes on the main menu show below that line instead of over the title.

## 2026-12-24: New dogs, and "your pack" everywhere (Claude Opus 5.6)

**Dogs.** Every dog is now sculpted (`src/client/dogs/`): one lofted body per breed from measured
proportions (`breeds.ts`), real coat markings (`paint.ts`), soft fur locks, proper ears and tails.
21 breeds plus the chicken; the 11 new ones are Australian Shepherd, Cattle Dog, Old English
Sheepdog, Bernese, Labrador, Beagle, Dachshund, Dalmatian, Shiba, French Bulldog and Greyhound.
Each breed's own coats come first in the creator; every other coat is still allowed. Poses are
fitted to each dog's proportions (`pose.ts`), because shared angles sank short dogs in the ground.
About 4 to 6 thousand triangles and 12 meshes each (Old English Sheepdog 12 thousand).

**Your pack.** Kyle: it wasn't clear the modes were multiplayer, or who was in your party. Every
mode always worked with friends; nothing said so. Now `pack.ts` draws one row of dog portraits
wherever it matters: a card on the main menu (you, friends, crown on the host, an Invite slot),
"Who's going" on each start screen (with the actual bot dogs that will join, from `botLook`, the
same function the room uses), the Friends page (now "Your pack"), and friends' faces at the edge
during a game, ringed in team colours in Versus. The host's button says who's coming; a guest sees
who starts it. The solo/friends switch is gone: Invite friends opens a room, a code joins one.
The Friends arm left the signpost, since the card does its job. The saved preview can't play
online and says so on that page instead of hiding it.

**Test links.** An invite made on a branch deployment pointed at the live site, so friends would have
landed in the old game. Opened with `?pass=TOKEN` (its share token), a test version now keeps invites
on itself. See `docs/ONLINE.md`.

## 2026-12-24: one front door, and a dog creator worth looking at (Claude Opus 5.6)

Kyle: the main menu is still janky and the dog creator could be more beautiful (he likes the drive).
- **The signpost** (`client/home.ts`, `home.css`): the main menu is a painted fingerpost in the valley,
  one arm each for The Long Drive, Trials, Versus, Friends, My dog and The meadow, with your dog (and
  your friends' dogs) walking the flock behind it. It replaces both the drive's title card and the old
  hub bar over the meadow, for every build. No HUD, no tips on top of it.
- **Everything opens over the same scene.** `freeSpace` / `frameFree` in `main.ts` slide the camera's
  view so what matters sits in whatever part of the screen the sheet leaves clear.
- **The dog creator** (`creator.ts`, `portraits.ts`, `valley/stand.ts`): your dog on a stone in evening
  light. Drag to turn, tap to pat, type over the name. Choices are pictures taken with the game's
  own renderer (one a frame, kept), so a coat is shown on your breed with your eyes and collar.
- **Dogs have more dog in them** (`dogdetail.ts`): neck, haunches, eyebrows, cheeks, jaw, tongue, a
  glint in the eye; the collie gets its white collar. Then each moving part is baked to one mesh, so
  they cost less to draw than before. Black is a cool dark grey so its shape reads.
- **With friends, The Long Drive asks first** (who's who, and bot dogs in or out). Alone it just starts.
- **Bug fixed:** after typing a friend's code the Friends sheet kept showing your old room and called
  you the host: it never redrew while the box had focus. The box now lets go when you join, and the
  sheet catches up.
- The meadow (agility, running about) is an arm of its own, with one button back.

## 2026-12-23: The Long Drive, first stretch (Claude Opus 5.6)

Kyle: take what we made as the MVP and see what's possible; yes to one long drive down a valley, and
look into creative upgrades. Built on branch `long-drive`; comebye.online is untouched.
- **A course, not a new game.** The valley is one `FieldDef` with a `drive` part, so everything online
  still works (tested: host crash in the valley, a friend takes over). The other courses' bot results
  are identical to main's, seed for seed.
- **Named sheep behave differently, for real.** Reviews of Herdling said its animals' personality tags
  changed nothing in play. Ours each have one habit you can use or fall foul of (`server/cast.ts`),
  and the results are a roll call of what they did.
- **Habits are moments, not a constant.** First tuning had Bolt panicking 25 times a run and Pudding
  parking the whole flock in the turnips. Frights now have a long rest between them, and Pudding
  gets full. Bots don't bark near Duchess.
- **Bug found by a test:** the flock followed Duchess on to the bridge and stopped on top of it. They
  now follow until they're clear of the far end.
- **Low camera with a horizon** (you can see the spire from the farm), lifting to look down when you
  turn back for stragglers. Leaves between the camera and your dog thin out.
- **Phones:** sheep are baked to 7 pieces from 17 (every course gains), trees and walls are split into
  bands so what's behind you isn't drawn, and a device under 38 fps for 3 s gets thinner grass, then
  fewer pixels.
- **Start uses what's picked**, not what the button said when it was drawn: tapping Versus then Start
  very fast could start the trials.

## 2026-11-02: bot dogs, obviously optional (Claude Opus 5.5)

Kyle: make it more obvious the bot dogs can be turned off, especially in multiplayer.
- The Play sheet's small "Fill empty spots with bot dogs" chip is now a labelled **Bot dogs: Fill
  in / Off** switch right above Start, saying what it means for who's here ("1 bot dog will join
  the 2 of you", "No bot dogs: just the 2 of you", "No bot dogs needed: there are 4 of you"). The
  same switch sits above Play again on the results screen. The choice is remembered in the browser.
- Mid-game, the host's menu has **Send the bot dogs home** (new host-only `noBots` message: the
  bots leave, the run carries on with the people), and the host's buttons now sit at the top of the
  menu instead of under the whole "How to herd" list.
- The Friends sheet says bots fill in "unless you turn them off under Play".
- How many bots fill in is one shared rule now (`botSeats` in `shared/protocol.ts`): trials make up
  three dogs, versus two a side and even teams. Tests: the counts; bots on and off at the start;
  the host sends them home mid-game and play carries on; a friend can't.
- Solo still always has bot dogs (they're who you play with there).

## 2026-11-02: ripples, ponds that join smoothly, bigger ponds (Claude Opus 5.5)

Kyle: ripples when you run through water and when it rains; on some fields the grass laps into
the ponds; bigger ponds.
- **The grass in the ponds** was where two ponds overlap: each was drawn as its own circle with its
  own bank, so a spit of grass stuck into the water at every join (Duck Pond's waist, Loch Side).
  Ponds now have one shared shoreline, `pondSdf` in `shared/field.ts`: a smooth union of their
  circles (POND_BLEND 2.5 m), negative in the water. The rules use it (`inWater`, sheep and goats
  pushed out along its slope, bots' standable spots), the ground levels off round it, decoration
  keeps off it, and the water shader runs the same sum with the same blend. Test: the notch where
  two ponds meet is water, and a sheep standing there is pushed out onto the bank.
- **Water surfaces** (`client/water.ts`): one plane per group of touching ponds, shaded from the
  shoreline (deeper blue in the middle, a wet dark edge to the muddy bank, which is part of the
  same surface); reeds only along the real shore. Streams keep their ribbons, with the same ripple code.
- **Ripples** are drawn by the water's own shader from up to 48 rings (position, age, size), so
  they can't spill onto the grass. A dog wading makes a ring every half metre or so (bigger the
  faster it goes; a splash going in; a slow ring now and then standing still); rain drops little
  single rings on the water near the camera, as hard as it's raining. Cosmetic, each player's own.
  The two materials get their own program cache keys (Three.js keys by the patch function's text,
  which they share).
- **Bigger ponds:** Orchard 3.6 (was 3), Duck Pond 6 and 3.6 (4.5, 2.6), Windy Hillside 5 (4), Big
  Sky 6 plus a second lobe, Loch Side 6.5 and 5.5 (5.5, 4.5; its small east lobe stays 3: at 3.5
  the gap by the rock next to the pen got too tight and the bots stalled there on one seed). The hub
  has a pond in its bottom-left corner to splash in while everyone gathers. Bench (bots, 6 seeds,
  old and new side by side) as good or better everywhere: Duck Pond 12/12 on 5 seeds (was 1; sheep
  used to wedge in the notch), Loch Side 103/108 sheep (was 99). `trace.ts` takes `COURSE=` now.

## 2026-10-31 (late night): stress testing joins and leaves, a Redis budget, docs/ONLINE.md (Claude Opus 5.5)

- **`npm run stress:online`**: a room of real browsers (7 by default in our runs) that keep joining,
  leaving, crashing silently, reloading and coming back (with their storage or as a fresh
  browser), while the host starts and ends games and a relay instance dies now and then
  (`/__crash_instance` in the dev server). It checks throughout for split brain, nobody hosting,
  players stuck outside the game, guests seeing a different phase or field from the host, two dogs
  for one player, players watching beside their own empty seat, page errors; then a calm, and a
  strict final check. Seeded (`SEED`), so a failure's timeline can be replayed.
- **Found by it: a ghost host.** After the host left and a relay instance died, the remaining
  friends sat "connecting" for 40+ s. The relay log showed a crashed page (network-dead, timers
  running) reconnecting every 10 s as the room's holder; each reconnect refreshed the claim's
  last-seen time, so it never went stale and nobody could take over. And when its socket closed
  first, its goodbye deleted the claim, so the next reconnect was a brand-new claim (refreshed
  too). Now a host reconnecting to a claim it already holds doesn't refresh it, and a host's
  goodbye keeps the claim but clears its last-seen time (the room is free to take at once); only
  what a host sends keeps the room. Then the same seed showed several crashed pages winning the
  stale room in turn, each new claim counted as 8 s alive, so live friends rarely got a turn. A new
  claim now holds 1.5 s until its host speaks (the game pings the moment it's told it hosts).
  Tests: a silent host reconnects past the stale time, or after its goodbye, or claims an empty
  room, and a friend who asks to take it a moment later gets it (old code: guest, all three).
  The probe also stopped carrying a player's "stuck since" across a leave and rejoin (a false alarm).
- **Redis budget.** Kyle asked whether the free database could charge us: it can't (Upstash free
  rejects commands over 500K a month; Vercel Hobby pauses). But the relay published every message,
  ~100K to 250K commands an hour for 5 players, so online play would have stopped after a few hours
  a month. A relay instance now publishes a room's messages only while another instance has players
  in it (PUBLISH's reply counts the instances that heard it; hearing from another instance keeps
  the room open 10 s; one message every 2 s still goes out to find newcomers; joins and leaves
  always go out). Test: three seconds of play on one instance publish at most 4 times (it was
  ~60); a friend on a second instance still gets the hello through, a direct welcome and every snapshot.
- **`docs/ONLINE.md`**: how online play works, every failure seen live and the rule it taught,
  costs, how to read the relay's Vercel logs after a playtest, the tests and their gotchas, a
  playtest checklist, known limits. Linked from CLAUDE.md; also saved to the claude.ai Project.

## 2026-10-31 (night): games that survive the host's page, a crash-proof relay, angrier versus goats, a German Shepherd (Claude Opus 5.5)

From Kyle's evening playtest (4 to 5 players, room N2HJG) and the relay's logs:
- **A relay instance crashed** (04:09 UTC): Redis dropped its connection ("Socket closed
  unexpectedly"), a command started from a socket event (`void this.gone(c)` and friends) rejected
  with nobody catching it, and Node took the instance down with every player on it. Its players'
  goodbyes were never sent. Fix: every fire-and-forget call goes through `safe()` (logged, never
  thrown), and `api/room.ts` has a last-resort `unhandledRejection` handler. Test: a backend that
  fails every command mid-game; the old code fails it.
- **Ghost guests:** a host now drops a guest it hasn't heard from in 20 s (every client speaks at
  least every 3 s), so a crashed relay's missing goodbyes don't leave seats "connected" forever.
- **The game lived only in the host's tab.** Kyle's page restarted mid-run (04:13); back in his
  room it hosted a fresh game, so everyone rejoined to the lobby. Now (`server/resume.ts`): the host
  saves its room every 2 s (and on pagehide) to localStorage; a page that becomes host of a room
  with a fresh save (under 3 minutes) restores it, field, clock, scores, dogs, flock and goats.
  A friend who takes over builds the same save from the last snapshot it saw. Seats come back by
  token (the host's own save) or by dog name (after a takeover).
- **Frozen hosts:** a crashed phone can leave its socket looking open, so no goodbye ever comes,
  and friends (and the host's own restarted page) waited on it forever: Kyle's "couldn't fully
  rejoin at all". Now a guest that hears nothing from its host for 9 to 13 s (each player waits a
  little differently, so two don't grab the room at once) asks the relay again; a player who was in
  the room may take it over once the old host has gone quiet, and carries the game on.
- **Rejoin, front and centre:** opened afresh (no room in the link) within 3 h of a friends' game,
  the hub shows "Back to Kyle's game? Rejoin" under its buttons, not tucked into Friends.
- New online scenarios: **S** the host's page crashes mid-run and opens the link again; **T** the
  host crashes for good and a friend takes over. Both: the run carries on, everyone in their own
  dog. (A crash is simulated by cutting the page off the network both ways; Chrome's own renderer
  crash and debugger pause wedge the test browser.)
- **Versus goats:** two per map (one in each half) and shorter tempers in versus (`GOAT.versus`:
  hears barks from 20 m, two barks bring it over, quicker to stare again), so a team can't bark its
  way round the field. Bots still pen 7-7 on most seeds.
- **German Shepherd:** long in the body, tall prick ears (`earSize`), dark muzzle, bushy tail, a deep
  bark; a black-and-tan coat with a black saddle (`saddle`, any breed can wear it) and a sable.

## 2026-10-31 (late evening): the hub, more maps, kinder agility (Claude Opus 5.5)

- **The hub** (Kyle: "we don't need a button for practice since you can just run around"): no more
  row and no Practise toggle. Everyone runs free in `PRACTICE`, now its own roomier meadow (56 x 40,
  its own flock, pen and agility loop). Three buttons under the top bar (`client/hub.ts`) open a sheet
  each: **My dog** (customise; the dressing camera comes in and your dog holds still, walking off
  closes it), **Friends** (solo or with friends, code, invite, join, who's here) and **Play** (Trials
  courses and **Versus as its own section**, each with its Start pinned at the foot; others see who
  starts). A dog that joins appears at the gate and trots in a few steps (`Dog.arrive`, the sheep
  ignore it) so friends arriving are easy to spot; back from a run everyone is gathered near the gate.
  Any dog standing still for 1.5 s gets up to its idles, and pats work on any dog. The hub buttons sit
  outside the HUD layer: inside it, the phone's stick zone covered them (caught by a phone test).
- **Agility on phones** (Kyle: the flags were too hard): the course is spread out 7 to 9 m between
  pieces, the tyre is 1.2 m wide, weave poles 1.1 m apart, and edges are forgiving (35 cm past a
  hurdle or tyre end still counts; weaving up to 1.6 m off the line). It's clear when you get one: the
  flag pops to a green tick, a tick and "3/7" over your dog, a pill with progress and time, and a ring on
  the ground round the next piece. Taking one out of order says "Next: 3" (or "Start at 1").
- **Maps:** a **Highland** course (Glen Crossing: a burn and dry-stone walls; Heather Moor: peat bogs,
  heather, a gale; Loch Side: a loch to work round, in the rain), **Duck Pond** in Gentle and **Mill
  Race** in Tricky (4 fields each now), and three more versus fields: Orchard Rumble, Stone Circle and
  Muddy Middle. A match draws three different fields from the five (`VERSUS_POOL`).
- Versus design rule learned from the bench: the two flocks must not have to cross each other to get
  home, or bots (and people) fight over one mixed flock in the middle. Riverside gets away with it
  only because the river forces each flock onto its own bridge. First drafts of Muddy Middle and
  Stone Circle broke this (0-0 most seeds); redrawn, they're 7-7 on most seeds.
- The "every field is playable" test now covers every field (versus pool and hub too): starts and
  goats clear of obstacles, nothing inside a pen or the fence, pens inside the field.

## 2026-10-31 (evening): back in after a crash, and a link preview (Claude Opus 5.5)

- **Seen live:** a friend's game crashed mid-run; she reopened it and got into the room, but only
  as a spectator. Her token lived in `sessionStorage`, which a crash or browser restart loses, so
  she came back as a stranger, and late joiners watch.
- **Your seat back by name:** a hello with an unknown token takes an empty human seat with the same
  dog name (any phase). A seat is empty if its player left, or has been quiet for 8 s
  (`SEAT_QUIET_SEC`): a crashed phone's socket can look open for 15 to 30 s, so every client now
  says something every 3 s (its current input) and the room tracks `Dog.heardAt`. If she arrives
  before the old seat goes quiet she starts as a watcher and `reseat()` (each tick) moves her into
  it as soon as it does; in the lobby the old quiet duplicate is simply removed. The old
  connection loses its claim, so its late goodbye changes nothing. A live player (talking every
  3 s) can never lose their seat to a same-named newcomer.
- **Token kept on the device too:** `localStorage` as well as per tab; a new tab takes it back
  unless another open tab is using it (each tab stamps `tac-live-<token>` every 2 s).
- **Rejoin button:** opening the site with no room within 3 h of playing in a friends' room offers
  "Rejoin Kyle's game (room X)" in the lobby.
- New online scenario R: mid-run the friend's page is frozen solid (debugger paused, socket left
  open), she opens the link in a fresh browser with the same name: back in her own seat in under
  8 s (before the fix: a second "Sam" watching from the side). Two unit tests cover the rules.
- **Link preview:** Open Graph and Twitter tags with a 1200x630 card (`public/og.jpg`): a collie
  in the meadow with the title in the game's own lettering, rendered from the game itself. Second
  take (Kyle: the background read as "weird golf balls"): seen from behind with heads down, sheep
  are woolly balls on sticks, so the flock now stands side on with heads up beside the meadow's
  oak, and an orange butterfly flits by her ear. The image URL carries `?v=2` so chat apps that
  cached the first one fetch the new one.

## 2026-10-31 (night, last): an agility course, and piano from the next room (Claude Opus 5.5)

- **Agility, just for fun** (`shared/agility.ts`, pieces are field data like everything else):
  hurdles, a tyre, a tunnel, weave poles and a pause table, numbered in order. The lobby is now its
  own field, `PRACTICE` (The Meadow with its flock, the log and stone wall swapped for a full
  seven-piece course along the top); Big Sky Pasture has a five-piece loop in its south-east
  corner. The pieces become low fences for the rules: hurdles and the tyre are jumpables (sheep go
  round, dogs get the real jump), the tunnel's sides (`edge`) stop everyone so you go in one end
  and out the other, and the table's `skirt` keeps sheep off while dogs hop up (drawn standing on
  it). Weave poles are too thin to matter.
- **Running a round** (`shared/agilityrun.ts`, pure and tested): over a hurdle or through the tyre
  either way, end to end through the tunnel, all six weave poles in order from either end on
  alternating sides, a moment on the table (or lie down on it). Taking piece 1 starts the clock; each
  next piece chimes up the scale; the last gives your time, with your best on this browser. Your
  own dog on your own screen: nothing sent to the room, no points. Numbered flags over each piece,
  the next one bouncing (everywhere in the lobby; within 16 m on Big Sky).
- The first layout hugged the north fence and the wall-ease test caught sheep trapped in the 1.9 m
  behind the tunnel; the course now sits 3.4 m in. Bots never go near the Big Sky corner (Wild bench
  identical with and without it).
- **Piano from the next room** (`client/musicroom.ts`): four new tracks (Upstairs at the Farmhouse,
  Kettle On, Through the Wall, Muddy Boots by the Door), taking turns with the others. A felt
  piano (soft stretched partials, hammer thump, pedalled decays, slightly off-grid timing) rolling
  chords or slow arpeggios with a sparse melody, heard through a wall (low-pass at 1150 Hz with a
  little warmth) into a small room's echo; a kick and brush thump through the floor on two of
  them. Levelled by rendering offline: 1 to 2 dB under the other tracks.

## 2026-10-31 (night, latest): bark voices, Clean dogs, and a chicken (Claude Opus 5.5)

- **The bark follows the build:** each breed has a base pitch (`BARK_PITCH`), and a chonkier dog
  barks lower (7% per build step). Or pick it yourself: a **Bark** row (Auto, Deep, Low, Normal,
  High, Squeaky) plays a preview when you tap it, so a Chonk with a Squeaky bark is one tap away.
  `Look.voice` (-2..2, missing means Auto) is clamped by the room and carried on the wire.
- **Mud cakes dogs, water washes it off:** standing in mud cakes a dog in about two seconds,
  wading a stream washes it in about two, and it dries off slowly anywhere else (`Dog.mud`, 0..1,
  on the wire). Drawn as brown socks creeping up the legs, muddy paws, and splotches
  (`client/mud.ts`). **Clean dogs** on any field with mud: up to 150 points for how clean the
  team's dogs are when the field ends (`HAZARD.cleanBonus`), on the field card and as a Clean
  column in the results (only on courses that have mud). Rules only: it doesn't change herding,
  bench unchanged.
- **Play as a chicken** (`client/chicken.ts`): a round hen on the dogs' rig (so postures, the
  jump, the lobby antics and pats all work), with comb, wattle, beak, tail fan, two yellow legs,
  and wings that flap when it sprints, jumps, bawks or gets a pat. Five hens to choose from
  (red, white, black, buff, speckled; chicken coats and dog coats are kept apart by `coatsFor`).
  It bawks instead of woofing ("BAWK!" over its head), clucks when patted, and takes the same
  build and voice options. Bots stay dogs (`DOG_BREEDS`).

## 2026-10-31 (night, later still): sprint leaps, logs and walls, a calm sky, chatty sheep (Claude Opus 5.5)

- **Sprinting through a jump keeps its speed:** a sprinting dog slows only to 90% (walking: 62%) and
  its leap stretches half as long again (gather, leap and landing all scale; the length is fixed
  when the jump starts, so running out of stamina mid-air doesn't hiccup). Prediction matches.
- **Logs and dry-stone walls to jump** (`LowFence.kind: 'log' | 'stones'`, drawn in
  `client/jumpables.ts`): fallen logs with bark, cut ends, a branch stub and moss; low walls of
  rough stones with coping on top. Thicker than a fence rail (`jumpableHalf`), measured from their
  face for the jump. One to three in every field, in open ground. Bench unchanged within noise
  (Bramble Lane over 12 seeds: 7.7 with, 6.3 without).
- **The strobing on windy fields fixed.** Gusts and cloud shadows were placed at clock times wind
  speed, so every change in a gusty wind jumped the whole pattern. They now travel by accumulated
  distance (`advanceAir`): the wind changes their speed, never their position. The look of the
  wind follows the real wind slowly; gusts are softer and slower; the sun eases in and out of a
  cloud's shadow over a few seconds. Lightning is one bright flash and a softer flicker, not three.
- **The open gate lies flat against the outside of the pen fence** (nothing collides with it); a
  challenge pen's gate swings shut through the field side.
- **Sheep chat:** every few seconds a calm sheep near you gives a contented baa at its own pitch
  (now and then a high, young one), quieter further off. Grazing sheep nibble with a little chewing
  nod and look up now and then. (Frightened sheep already gave a worried baa.)

## 2026-10-31 (night, last): a real jump over low fences (Claude Opus 5.5)

Kyle: make the fence jump more dynamic and clearly a jump: a gather, a leap, a landing.

- **Three parts, from where the dog is and which way it faces** (`jumpAt` in `client/lowfence.ts`,
  so every player sees the same jump): the gather (1.45 to 0.85 m out: down on the haunches,
  weight back, nose dipping); the leap (0.85 m either side of the rail: a 0.72 m arc, nose up on
  the way up and down on the way over, front legs reaching then reaching for the ground, back legs
  pushing off then trailing, ears back, tail streaming); the landing (front legs taking the
  weight, a squash, a puff of dust). A whoosh on takeoff and a soft thud on landing for your own dog.
- **Dogs slow to 62% within 1.1 m of a low fence** (room and prediction alike, `DOG.hopSlow`), so
  the jump takes about half a second at a walk instead of a fifth: long enough to read.

## 2026-10-31 (night, latest): ambient beauty, calm play, hops, chonk (Claude Opus 5.5)

Kyle's list: jump low or half-broken fences; reward slow, calm play (hard eye, little movement);
pond life that startles and resettles; clouds overhead that change the look; wind you can see
moving through the grass; a little elevation; a lean-to-chonk dog option; and sheep that get
stuck on walls.

- **Low fences** (`FieldDef.lowFences`, some marked broken): knee-high, weathered, two rails, the
  tumbledown ones leaning with rails dropped. Sheep and goats collide with them; dogs pass
  (`collide(..., { hop: true })`) and hop visibly as they cross (`client/lowfence.ts`). In The
  Meadow (so the lobby teaches it), Windy Hillside and Big Sky Pasture. Bot bench unchanged.
- **Calm herding** (`server/calm.ts`) replaces the barks-only bonus: up to 500 a field (calm
  flock 220 from average flock fear, soft feet 160 from little sprinting and time stalking,
  quiet 120 from barks), scaled by the share penned. A calm field now pays as well as a fast one.
  Measured: calm bots 400 to 500, a rough sprint-and-bark player 200 to 350.
- **Sheep ease off walls:** left against the outer fence, a pen's outside or a low fence for 2 s
  while no dog is driving them, sheep drift back into the open (about 1 m to 2.6 m over 8 s), and
  graze a couple of metres in from the fence. Never out of a pen. Thunder Hill over 12 seeds: 14.7
  with, 14.1 without (the 6-seed bench is noise there).
- **Wildlife** (`client/wildlife.ts`): ducks on ponds and streams (paddling, dipping), little
  flocks of birds hopping and pecking in the grass. A dog rushing them (fast and close) or a bark
  nearby sends them flapping off; they circle and settle again, ducks on their water, birds on
  another patch. A quack or a flutter if it's near you. Cosmetic, per browser.
- **Wind and clouds** (`client/windshader.ts`): gust bands roll downwind through the grass and
  flowers (tips bend and catch the light) and as a faint sheen over the ground, always a little
  even on still fields; soft cloud shadows drift over the ground with the wind, and the sun dims
  a little when one passes over your dog.
- **Elevation** (`client/terrain.ts`): gentle swells up to about 1 m, flat by the outer fence,
  round pens and gates, water and mud. Visual only: the rules play on the flat. Ground, flowers,
  grass, props, dogs, sheep, goat and fences all sit on it; rises are a touch sunnier.
- **Lean to chonk:** `Look.build` from -2 (lean) to 2 (chonk) in the dog options; rounder body,
  thicker and slightly shorter legs. Sent on the wire (index 14).

## 2026-10-31 (late evening, later): the lobby pack (Claude Opus 5.5)

Kyle: practising in the lobby is good, but he likes seeing the other dogs join; stop them moving
there, give them idle animations, let you pet them, and show outfits changing.

- **The lobby has a row.** Every dog that isn't practising stands in a row across the lower left
  of The Meadow, facing the camera, in join order (`src/server/lobby.ts`). The room walks dogs to
  their spot, so a friend who joins trots in from the corner and a dog done practising trots back.
  Steering does nothing while you stand in the row. Sheep ignore dogs in the row (they still
  bump into them rather than walking through).
- **Practising is the panel folded.** Fold it (Practise), or just start steering, and your dog
  runs free at the flock; open the panel and it trots back. Coming back from a run, everyone
  gathers in the row with the panel open. New message `{t:'practise', on}`.
- **Pats.** Tap (phone) or click (laptop) a dog in the lobby: hearts rise off it, it wiggles, tilts
  its head and wags fast, everyone sees it, and its owner gets "Kyle gave you a pat". New message
  `{t:'pet', id}`, at most one every 0.45 s per player; `DogPub.pets` counts up so each pat shows
  once. Relay guests and the Claude artifact's live room pass both new messages to the host.
- **Waiting dogs get up to things** (client-side, cosmetic): breathing, looking about, sitting,
  lying down, now and then a play bow. **A new outfit poofs**: a ring in the collar colour, a hop
  and a poof sound.
- **Cameras.** The close-up while dressing pulls back a little so the dogs either side show; on
  a phone held upright it pulls back further (the screen is narrow).
- **Tests:** four room tests (the row, practising and back, sheep ignoring the row, pats and
  their rate limit and toast); the browser online test now has a friend's pat reach the room.
  The lightning test asserted every sheep panicked, which only held by luck of where the strike
  landed; it now checks the sheep within the strike's reach.

## 2026-10-31 (late evening): phones, upright first; no sprint button (Claude Opus 5.5)

Kyle: sideways "almost doesn't work as well"; upright plays better. And the SPRINT button is
redundant (dragging the stick far already sprints), blocks things and makes too many buttons.

- **Sprint button gone.** On a phone you sprint by dragging past the stick's ring, which now
  lights up yellow while you do. The lobby tip and the menu say so.
- **Sideways phones (landscape, under 500 px tall) get a compact layout:** a smaller top bar,
  a smaller minimap (104 px wide, was 150), DOWN and BARK side by side and smaller, a smaller
  stick, and the camera rides a little higher so there's field above and below your dog.
- **The "sideways gives you more field" tip is gone**: upright is the way to play.

## 2026-10-31 (evening, late): comebye.online, and the name is Come Bye (Claude Opus 5.5)

- Kyle bought **comebye.online**. Added to the Vercel project as the main domain, with
  www.comebye.online redirecting to it (308). DNS at the registrar: A @ 216.150.1.1 and
  216.150.16.1, CNAME www 3b3a6fcf3ab08f8e.vercel-dns-016.com (what Vercel recommends for it).
- **Invite links use the address the player is on** (comebye.online, or the vercel.app alias),
  except on a deployment's own Vercel URL, which sits behind Vercel's sign-in; only there do they
  switch to the public production domain. Before, links always used the build-time production
  domain, which would have pointed at comebye.online before its DNS worked.
- **The project is called Come Bye** (comebye), not "Threes a crowd": tab title, README,
  CLAUDE.md, package names.

## 2026-10-31 (night, later): versus lost its host at five minutes; sound and music on screen (Claude Opus 5.5)

Co-op worked, versus "said host left". The relay log: the host's connection ended almost exactly
300 s after it opened, Vercel's default maximum duration for a function, and the host's phone
didn't hear about it until its heartbeat noticed 10 s later; meanwhile the friend was told the
host left, took the room over after 6 to 9 s, and the match was gone. Co-op had simply ended
within five minutes. Nothing to do with versus.

- **Every socket swaps itself for a fresh one every 4 minutes** (`RelaySocket.rotate`), new one
  first, the old one closing once the new one talks, so nobody ever reaches the limit. Only the
  newest connection may say goodbye, so the swap is invisible to the room.
- **`api/room.ts` maxDuration raised to 800 s** (Pro with Fluid compute), as a second margin.
- **A friend waits 13 to 16 s, not 6 to 9, before taking over a room whose host left**, longer
  than a host needs to notice a silently cut connection and come back.
- **Tests:** the dev server can cut every relay connection after `RELAY_MAX_MS` without telling
  the browser (what was seen live); browser scenario (V) plays a versus match for a minute on a
  relay that cuts connections every 25 s. Without the swap it fails with "The host left", like
  Kyle's match; with it, the host holds throughout.
- **Verified live:** a host and a friend (by code) on comearound-lyart.vercel.app for 9 minutes,
  a whole versus match and then the results screen; checked every 30 s, the host stayed host and
  both dogs stayed connected throughout, well past the old 5-minute cut.
- **Sound and music are on screen at every size** (they were hidden on phones, reachable only in
  the menu): small speaker and note buttons in the top bar, labelled on wide screens, crossed out
  when off; the menu leads with Sound: on/off and Music: on/off.

## 2026-10-31 (night): friends were told an empty room had no host; sound on iPhones (Claude Opus 5.5)

Kyle made a room and texted his friend the code; when she typed it in she was told there was no
host, so she pressed Host and he joined her: it worked, backwards. The relay log showed it: she
joined 22 s after he made the room and got "no host". A host alone in its room sends nothing but
heartbeats, and the relay only counted real messages as signs of life, so after 8 s it called the
host gone. Every test had friends joining within seconds, so none caught it.

- **The relay counts the heartbeat as the host being there** (`touch` on every message, the ping
  included; touch at most every 2 s, or a quarter of the stale time in tests). A frozen phone
  sends no heartbeat, so it can still be replaced.
- **Tests:** relay test "a host alone, sending only heartbeats, still gets the friend who joins
  later" (fails on the old relay); browser scenario (H): host alone 20 s, then the friend types
  the code.
- **No sound (iPhone):** audio unlocked only on pointerdown, which iOS doesn't count as a tap; the
  touch controls cancel the click too. Now unlocked on touchend, pointerup and click as well, with
  a silent buffer played inside the tap (iOS needs that), resumed after the phone was away
  ("interrupted"), and `navigator.audioSession.type = 'playback'` so the ringer switch doesn't
  silence a game (Sound off still mutes it).

## 2026-10-31 (evening): a phone host that leaves to send the link (Claude Opus 5.5)

Kyle hosted from his phone, tapped Share, sent the link from Messages and came back; his friend
never got in, by link or by typed code. Kyle's read, which matches: leaving the game for the
texting app quietly killed the host's connection, and coming back didn't revive it. iOS can hand
back a socket that still says "open" but carries nothing, so the relay kept the room with a host
nobody could reach.

- **Heartbeat on every socket.** Each player pings the relay every 4 s (`{ping:1}`, answered with
  a pong and never relayed); 10 s without hearing anything means reconnect. Coming back on screen
  (visibilitychange, pageshow, online) pings at once and reconnects if there's no answer in 2.5 s,
  so a phone back from Messages is live again in a few seconds. The relay pings each socket every
  15 s and drops ones that stop answering.
- **Only a player's newest connection can say goodbye.** A dead old socket that closes late used
  to announce "left" and give up the room after the player had already reconnected. The relay
  keeps the newest connection per player (`cb:conn:ROOM:ID`) and only that one may publish "left"
  or drop the host claim; messages carry the connection id so clients ignore a stale goodbye too.
- **Relay logs** (one JSON line per join, decision and goodbye) show in Vercel's runtime logs.
- **Tests:** `tests/relay.test.ts` adds a late close from an old connection and the heartbeat;
  `npm run test:online` adds (G) the host holding a dead socket when the friend joins. Two
  timing waits in the browser test now wait for the host's own view to catch up before reading
  it (the room has the friend a tick before the drawn view does). Full suite green four times in
  a row.
- **Verified live** on comearound-lyart.vercel.app from a Vercel Sandbox (`scripts/live-phone.cjs`):
  the host's page script fully paused and its socket dead (a phone in Messages) while the friend
  opens the link; the friend waits, and joins within half a second of the host coming back, both
  after 12 s away and after 45 s away (long enough for the room's host claim to lapse).

## 2026-10-31 (afternoon, later): online rooms through a Vercel relay, per Vercel's docs (Claude Opus 5.5)

Online play had never once connected on Kyle's real devices (same Wi-Fi, screens on), while a
friend's server-relayed game worked fine. Kyle: "I'm deploying on Vercel. Read their docs and
figure out the right way, even if we have to refactor."

- **Vercel's documented pattern for realtime on Functions** (docs: WebSockets; KB: "Publish and
  subscribe to realtime data on Vercel", "multiplayer cursors"): every client holds a WebSocket to
  a Function; a connection is pinned to one instance and instances share no memory, so rooms,
  presence and pub/sub live in Redis from the Marketplace; each instance delivers to its own
  sockets first and publishes with its origin id, skipping its own echoes; clients reconnect
  (connections end at the function's max duration) and reload full state.
- **So: `api/room.ts` (+ `api/_relay.ts`) is a WebSocket relay.** One Redis pub/sub channel per
  room for messages, keys for who hosts and when the host was last heard from. The game still runs
  in the host's browser (no server can tick a room on Functions); the relay carries friends' input
  to the host and the host's snapshots (the compact wire format, ~15/s) to everyone. Roles:
  host/take may claim a room (or replace a host silent for 8 s, e.g. a frozen phone, which steps
  down when it returns); join (opened someone's code) never claims, gets "nohost" and then
  "hosted" when one arrives. REDIS_URL (Marketplace Redis) or KV_URL (Upstash); without either
  it runs in memory and the lobby warns that online play isn't fully set up.
- **Gone: WebRTC, the PeerJS public server, STUN/TURN, `/api/signal`.** No more third-party
  hosts for online play.
- Client: `src/client/relay.ts` (RelaySocket with backoff reconnect, RelayHost, RelayNet) and a
  rewritten `online.ts`. Build flag renamed VITE_ONLINE.
- **Tests:** `tests/relay.test.ts` (in `npm test`): two relay instances with players spread
  across them, each a real WebSocket, run twice (shared memory, and a real `redis-server`): roles,
  routing (to host, broadcast, direct), friend before host, host leaves and a player takes over,
  a quiet host replaced and stepping down, a joiner never claiming. `npm run test:online`: real
  browsers, each player its own profile, the dev server running the relay as two alternating
  instances: (A) host + two friends (link and typed code) sharing rooms in memory, (B) the same
  through real Redis, (C) host frozen when the friend joins, (D) host leaves mid-run, (E) host's
  connection drops, (F) friend waits while the host's game is closed, host reopens its link. All
  pass, twice.
- **Verified live (2026-10-31, after Kyle added Upstash Redis):** from a Vercel Sandbox, two
  separate browsers on comearound-lyart.vercel.app: HostDog hosted, TestPup joined by code in
  about 19 s, both saw both, TestPup's steering moved it on the host, both entered the run; the
  relay reported shared rooms (Redis). Kyle then joined a live sandbox-hosted room from his phone.
- **Kyle needs to add Redis to the Vercel project** (Storage, Redis from the Marketplace) so
  instances share rooms. Function max duration is left at the 300 s default (all plans);
  clients reconnect on their own. 800 s is available on Pro if the reconnects are noticeable.

## 2026-10-31 (afternoon): why joining failed, and real multi-player tests (Claude Opus 5.5)

Kyle hosted on his iPhone, shared the code from the share sheet, came back, and his friend still
couldn't join. A fresh review of the online code (a separate agent) plus new tests found:

- **The host's matchmaking connection died in the background and never came back.** Fixed: on
  returning to the page the host always re-attaches its room id (same token, so it works even
  while the server still holds the dead socket), and re-registers if the socket closed.
- **A friend opening the code while the host was away could become the host of an empty copy of
  the room** (and see "send this link" instead of the game). Fixed: claiming takes a `take` flag;
  a joiner (opened someone's code, never hosted it on this device) only ever joins, waits up to
  two minutes while the host isn't answering ("Waiting for room X's host..."), and can choose
  "Host this room myself". Players already in the room may still take it over if the host leaves.
  `/api/signal` gained `peek` (who hosts, without claiming).
- **Tapping your own link opened a new tab that didn't know it was the host.** The host token is
  per device now (localStorage), so the new tab re-attaches to the room.
- **A late answer to an old attempt could jam the next one**: offers carry a nonce; answers must
  echo it. **Errors could strand a friend on "Connecting"**: caught, they show the failure screen.
  Friend ids keep one token across retries (no clashes with a lingering socket); a back/forward
  cache restore reconnects; `signal()` times out after 8 s.
- **Controls checked "typing in a box?" only once a frame**, so steering right after typing a
  room code and pressing Enter could be ignored. Now checked live.
- **Tests that show several players in one room:** `tests/matchmaking.test.ts` (in `npm test`)
  runs a real PeerServer in-process: three friends reach one host and each gets its own answer, a
  dropped host re-attaches, a host told when its room was taken, a joiner never takes a room, the
  host's new tab takes the room back, and the Redis path with three friends. `npm run test:online`
  (scripts/online-test.cjs) boots everything and plays in real browsers, each player in its own
  profile: (A) host + two friends (link and typed code) on /api/signal, (B) the same on the
  PeerJS fallback, (C) host's page frozen when the friend joins then back, (D) host leaves and a
  friend takes over with the other following, (E) host's connection dropped while away. All pass.
- Still unverifiable from here: the live 0.peerjs.com and the Open Relay TURN server.
- **Diagnostics in the game** (Kyle: joining failed even with the screen on, same Wi-Fi; it worked
  when his friend hosted). With friends now runs a network check (which route kinds this device
  can offer: same-network, direct, relay) and shows it in plain words; a failed join shows what
  happened (matchmaking route, whether the host answered, each side's routes, how the link ended)
  with a Copy details button. `VITE_TURN_API` takes a TURN provider's credentials URL (Metered).

## 2026-10-31 (midday): new room button; the chihuahua (Claude Opus 5.5)

- **"new code"** next to the room code (and "Start my own room" on the failure screen, "Leave and
  start my own room" for a guest) makes a fresh room with a new code and hosts it straight away.
- **Chihuahua** (Kyle): ninth breed, tiny (0.58 of a collie), spindly legs, apple head (1.3x),
  big splayed "satellite" ears, big round eyes, sickle tail; new Fawn coat. The dressing-room
  camera now frames by breed size, so small dogs get a closer look.

## 2026-10-31 (after midnight): rooms with no setup; collar and tail fixes (Claude Opus 5.5)

- **Kyle wants online rooms to work with just a code, no setup.** Matchmaking now tries our own
  Redis-backed function first and, if the site doesn't have Redis, falls back to the **free public
  PeerJS server** (`0.peerjs.com`): the host takes the id `cbx-<code>`, anyone else opening the
  code finds it taken and sends their offer there (`src/client/brokers.ts`). Only the offer and
  answer pass through it; the game runs directly between players. This is the one runtime
  dependency on an outside host (plus public STUN servers), and only for online play; adding
  Upstash Redis on Vercel takes it out of the path. Tested against a local copy of the real
  PeerServer (`peer` dev dependency); the container can't reach the public one.
- **A relay for networks that won't connect directly** (Kyle's friend got "couldn't connect").
  ICE now includes a TURN relay by default: the free Open Relay server's public static-auth
  endpoint, with time-limited credentials signed in the browser from its published shared secret
  (the coturn REST scheme Nextcloud Talk uses). Direct routes are still preferred; the relay only
  carries the game when two networks (mobile data, strict routers) won't link. `VITE_TURN_*`
  swaps in our own; `?noturn` drops it. ICE gathering waits up to 5 s, the link up to 12 s more.
  The failure screen now says which went wrong: the host never answered (wrong code, or the host's
  game paused because it's a phone in the background) or the two networks couldn't link. The host
  sees "A friend is joining..." when an offer arrives. Can't reach the relay from this container,
  so it's untested against the real thing.
- **Invite links use the production domain** (`VERCEL_PROJECT_PRODUCTION_URL`, baked in at build):
  a deployment's own URL sits behind Vercel's sign-in, which is what Kyle's friend hit.
- Lobby shows the **room code** big and has a **"Friend's code" box** (Enter or Join).
- **Collar redesigned** (Kyle: "giant donuts"). Now a flat open strap (both faces drawn) where the
  neck meets the chest, square to the chest-to-head line, sized from the shapes it wraps so it sits
  just proud of the fur, with a brass tag at the throat. A keeshond's sits on its bib and sinks into
  the ruff at the sides. Checked in screenshots for collie, keeshond, golden and pug. **Tails** root on the rump's surface and wag about that root (rotation order
  YXZ: lift, then swing), so they stay attached.

## 2026-10-30 (midnight): online play on Vercel; dressing-room camera (Claude Opus 5.5)

- **Kyle: "Use Vercel for this."** Vercel Functions now hold WebSockets, but each connection is
  pinned to its own instance and Vercel's docs say rooms must live in an outside store, so a
  GameRoom can't live in a function. Instead **the host's browser runs the game and friends
  connect to it directly (WebRTC)**. `api/signal.ts` (a Vercel Function) only introduces them:
  first tab in a room claims it, friends drop their connection offer in the host's mailbox, the
  host answers; Redis from the Vercel Marketplace (Upstash) holds the claims and mailboxes, a
  handful of commands per join. Snapshots go over an unreliable, unordered data channel (the
  compact `wire.ts` format, 20 Hz); messages and events over a reliable one. If the host leaves,
  everyone drops to their own game and the first to re-claim the room hosts it (about 6 s).
  Trade-off: a few strict networks block direct connections; `VITE_TURN_URL/USER/PASS` add a
  relay server if that bites. `vercel.json` builds with `VITE_P2P=1`.
- **Lobby has a Solo / With friends switch** (Kyle couldn't see how to switch or who joined).
  With friends shows the room link (Share or Copy), "Your pack" with who's in, and a pop-up plus a
  whistle when someone joins or leaves. Course names lose "Co-op" (they play either way).
- **Dressing your dog**: with the lobby panel open the camera comes down low and close, and the
  view slides so your dog sits in the middle of the screen the panel doesn't cover (left of it on
  a laptop, above it on a phone). Collars are chunkier with a brass tag (a keeshond wears it
  round its ruff), and your name tag's border is your collar colour.
- Headless Chromium paints a pale blue box over part of the canvas next to the lobby panel in
  screenshots; the WebGL pixels underneath are right (read back), so it's a test-browser artifact.

## 2026-10-30 (near midnight): dogs in pens; co-op on the shareable page (Claude Opus 5.5)

- **Pens are locked to dogs only in versus** (Kyle: "if there's too many it says so but you
  can't go into the pen"). In the trials you can walk in through the gate, even a shut challenge
  gate, and fetch an extra sheep out. Versus keeps the gate shut to dogs so nobody raids from
  inside. Bot dogs still keep out (they never need to go in, and wandering in would push sheep out).
- **Co-op on the shareable page** (Kyle: "allow co-op for trials"). The page runs in the claude.ai
  viewer, which offers a live room of everyone who has it open (the `room` capability). Everyone
  runs their own game and advertises it in the room's lobby presence; "Join Kyle's game" switches
  your connection to his. **The joined tab is the host**: its GameRoom (LocalNet) stays the
  authority. Friends talk only through presence: theirs carries token, look, stick and a bark
  counter (fed to the room as ordinary client messages); the host's carries one compact snapshot
  (`src/shared/wire.ts`, under 4 KB, the presence limit) plus each friend's stamina and events,
  about 15 times a second, in a named room per game (so the lobby presence stays a small advert).
  Works for versus too. Up to 7 friends. Viewers must be signed in and invited to the artifact
  (a public link can't join the room). `?fakeroom` swaps in a BroadcastChannel stand-in so two
  tabs can test it; `node scripts/coop-probe.cjs` (with the dev server up) joins, moves, barks,
  plays a field and checks the guest falls back to solo when the host leaves.

## 2026-10-30 (later still): intro tours and the Challenge course (Claude Opus 5.5)

- **Every field opens with a camera tour** (Kyle): the pen or pens, then each group of sheep
  (tagged "8 sheep"), then down to your dog. The intro is now 6 s so the tour fits; it runs on
  the client during the server's intro countdown (`src/client/intro.ts`).
- **Challenge course: exact numbers per pen** (Kyle). Split the Flock (5 and 5), Three Little
  Pens (3, 4, 5), Odd One Out (1 and 9, across a stream, in the rain, with goats). Only up to
  each quota counts; the field ends when every pen is exact. **A pen's gate swings shut when its
  count is exactly right** (so a flock pouring in doesn't overfill it) and opens again if it does
  get too many, so the extras can be barked back out. Signs and HUD pills show 3 / 5, green when
  exact, red when over. Bots send each group to the nearest pen with room for it.

## 2026-10-30 (late night): scenarios, hazards, weather, music (Claude Opus 5.5)

Kyle: more scenarios; the goat isn't impactful enough (more chaos or more goats); things to avoid
in later levels (streams, trees); wind on the grass that can spook the herd if you're upwind;
then: windmills and cute things, bigger maps and flocks, sorting two colours, spring lofi music
(several tracks), rain and lightning that really scares the sheep and the dog.

- **Three trials courses.** Gentle (Meadow, Orchard, Windy Hillside), Tricky (Brook Farm, Bramble
  Lane, Three Billy Goats), Wild (Black and White, Big Sky Pasture, Thunder Hill). The host picks
  one; the room leaderboard and the browser's best are kept per course. Versus is now Field Day,
  Riverside (your sheep start on the far bank), Field Day.
- **Hazards are data on the field** (`src/shared/levels.ts`) and drawn from the same data:
  streams sheep and goats can't cross except at bridges (dogs wade, slowly); mud slows everyone;
  brambles are solid and make sheep shy away, and bolt if they touch; a broken fence lets sheep
  out (lost: they no longer count toward "all in", and cost 75 each).
- **Wind** drifts and gusts per field. A dog upwind of sheep (within range, roughly in line)
  makes them nervous and drift downwind; crouching halves it, lying down stops it. Grass and
  flowers sway with it (a vertex shader), white streaks blow across, the HUD shows an arrow.
- **More goats, more chaos.** Fields can have several goats (different coats). New mischief:
  charging through the flock ("HUP HUP") and raiding a pen to bleat sheep back out. Bleats are
  louder and wider. The goat bonus is per goat.
- **Weather.** Rain dims and cools the light, falls round the camera, and makes sheep bolt at
  nothing twice as often. Storms add lightning: a bolt, a flash, thunder delayed by distance,
  every sheep panics away from the strike (even penned ones, half as hard), every dog cowers for
  1.6 s (slow, low, shivering, "Eek! Lightning!").
- **Sorting.** Black and White: white sheep (team 0) and black sheep (team 1) graze together;
  each colour has its own pen. Bots group by colour and drive each group to its pen.
- **Big fields** (up to 72 by 48 m, 24 sheep) get a minimap in the corner (all fields do).
- **Farm props** on the hills: windmills (sails turn with the wind; one stands in Big Sky), a
  farmhouse with chimney smoke, scarecrow, well, beehives, hay cart, ducks on every pond.
- **Music is synthesized live** (`src/client/music.ts`): six warm lofi tracks (electric piano
  chords, round bass, swung brushed drums, a music-box melody through an echo, vinyl crackle,
  tape wobble). Rain fields get "Rain on the Barn"; otherwise tracks take turns every 16 bars.
  Music on/off is its own button (in the menu on phones); it dips for the NAUGHTY close-up.

## 2026-10-30 (night): first phone play, goat mischief, harder, prettier (Claude Opus 5.5)

- **iPhone movement bug:** iOS hands out negative touch identifiers, and the stick treated
  `id >= 0` as "held", so the knob followed your finger while the dog stood still. Found with an
  on-screen readout (`?diag`) from Kyle's screenshot. Ids are now strings; never compare them to 0.
  Also on the way: touch events (non-passive) instead of pointer events for the stick, a window
  blur no longer drops the stick, portrait plays, solo catches up to real time each frame.
- **Kyle: "goat needs work".** It now picks mischief every 7 to 12 s: strolls into the biggest
  loose group and bleats in it ("hehe"), or stands in a pen's gateway so sheep won't pass
  ("NOPE"), or grazes. Penned, it wanders back out ("bye!") unless a dog lies down by the gate, so
  the goat bonus has to be held to the end. Dogs can drive it: the eye best, walking shoves it,
  sprinting at it moves it more but annoys it (Kyle's original "lunge at it, it stares").
- **Kyle: "a little too easy".** Sheep bolt at nothing now and then (not near a dog lying down),
  follow-the-leader at the gate is weaker and shorter range, lonely sheep pull back less, and
  fields are shorter (100 / 120 / 150 s; versus 150). Bots alone now miss sheep on some seeds.
- **Kyle: more beauty.** Patchy grass, wildflower patches per field (meadow daisies and
  buttercups, orchard clover and poppies with windfall apples, hillside heather and bluebells,
  Field Day poppies and bunting), tall grass along fences and round trees, butterflies, rolling
  hills, hedgerows, a red barn and silo, drifting clouds. All instanced (`src/client/scenery.ts`).

## 2026-10-30 (late): pivot to Come Bye!, a sheepdog herding game (Claude Opus 5.5)

Kyle: the minigames were all basically the same thing; scrap it. New idea (his): you're a dog,
herding sheep and one rascally goat into a pen with your friends, co-op or two teams, points for
speed and accuracy, pick your breed, playable on a phone held sideways.

- **No lunge.** Kyle questioned what it adds; the moves are walk, sprint, crouch (stalk), lie
  down (crouch and hold still) and bark. A nip may come later.
- **Bark is the risky shortcut** (Kyle): sheep run faster from it, but it has a 1.6 s cooldown,
  costs calm-herding points, and annoys the goat. Enough barks near it and it walks over, stares
  you down for 4 s and you get the NAUGHTY close-up (kept from the old game; now it lasts exactly
  as long as you're frozen).
- **The eye and the down are real herding behaviour** (Kyle: "spine curved, able to go down into
  the grass or just STARE"). Crouched and facing sheep within a cone moves them calmly; lying down
  calms everything nearby. Both are drawn on the ground (pale cone, green ring) to teach them.
- **The pack's dogs first:** Border Collie (black and white, brilliant blue eyes), Keeshond,
  Malinois, golden Standard Poodle. Then Golden, Corgi, Husky, Pug. Photo upload stays on the list.
- **Dogs can't enter pens** (gates are shut to dogs). Without it, dogs walking in behind sheep
  shoved them out through the back. The pen is for sheep and the goat.
- **Fences use the position before the move** to decide which side you're on, so a hard shove
  can never push a sheep through a fence. Found when bots squeezed sheep out of the meadow pen.
- **Sheep follow the leaders at the gate.** Once one is in, sheep near the gate want in too.
  Real sheep do this, and without it the last two or three sheep were a slog even for bots.
  Lone sheep head back to the flock; frightened sheep bunch tighter.
- **Versus starts both flocks side by side in the middle** with the goat between, so teams have
  to work past each other. First version (flocks by their own pens) ended in 25 seconds.
  A field ends when both teams are in (each keeps its own time bonus) or on time; 3 fields a match.
- **Lobby practice flock.** The lobby is The Meadow with its sheep out, so you learn the moves
  while you pick your dog. On phones the panel folds away ("Practise").
- **Test hooks:** `AUTOPILOT=1` drives human seats with the bot brain (probe), `__pause()` and
  `__lineup()` in solo builds, `scripts/bench.ts` for bot herding across seeds.
- **Working title Come Bye!** (the herding call for "go round clockwise"). Kyle may rename it.

## 2026-10-30 (night): tasks and skill minigames replace building (Claude Opus 5.5)

Kyle, after playing: recipes like boot + hat + flower = frog throne made no sense to anyone, three
tables per area was too few, nothing stopped theft, and the :( guessing to win felt wrong.

- **A round is 3 tasks in sequence**, each one activity. Everyone sees the activity; only knowers
  see the exact ask. The :( player fakes it and gets **x2** on their points if never caught.
  No guessing to win any more.
- **Six skill minigames on one lane engine:** fishing, fruit picking, baking, candle lighting,
  archery (precision decides the ring) and painting (medium, colour and subject, then a steady
  hand). What you catch has attributes; the ask cares about some of them, so a watcher sees a
  small yellow fish but not whether "small" or "yellow" mattered (Kyle's idea).
- **Scored at the reveal** on closeness to the ask (best try per task). In-round points are a
  flat +5 per catch so they never leak the ask.
- **Five spots per activity**; progress is a personal basket (nothing to steal). The goat spooks
  people mid-minigame and eats from baskets, but leaves painters alone while they choose colours.
- **Server-judged timing:** the server deals each lane and judges the client's reported press time.
- **Painting claims the easel on E**, then the stroke starts when you finish choosing. Found when a
  bot took the easel while a player was picking colours.
- Removed: items, tables, the thing catalog, guessing, last call, last chance.
- Next activity idea from Kyle: a tree you water that grows different fruit depending on what you graft.

## 2026-10-30 (evening): first playtest notes from Kyle (Claude Opus 5.5)

- **:( players only guess the thing; they cannot accuse.** Kyle's call after playing. The board
  shows a :( player the guess list only. Server enforces it; tested.
- **The host can end or abandon a round** from the Esc menu (End the round now / Back to the lobby).
- **People did not know what they could do.** Esc opens How to play; the lobby has a 4-line version;
  role cards now say what to do next; the item E would pick up shows its name above it.
- **The goat gets in the way, and stares at the Pen less.** It walks into a player's path and knocks
  a carried item loose, pulls items off tables, and blocks you (you cannot walk through it). Free
  players get a WHAT ARE YOU DOING close-up (every 35 s at most); the Pen stare is every 70 s at most.
  The close-up fades in over ~1.3 s, the goat has ears and horns, and the words sit on a dark band.
- **Pen minigame: snowball fight.** E throws the way you last walked. Bonk another Pen player (+5),
  knock a crow off the fence (+10, it pops back up), hit the goat (it stares at you next).
- **Items are recognisable.** Each item has its own model (stem and leaf on the apple, ribbed pumpkin,
  teacup with handle and saucer, candle with flame...), 25% bigger.
- **Areas are places.** Pond (water, bank, lily pads, cattails, thistle, rocks, dock), cottage kitchen
  (plank floor, walls, stove, counter, rug), garden (rows, cabbages, sunflowers, picket fence), chapel
  (stone floor, chapel with bell tower, candles everywhere, the well), dirt paths, trees and bushes.
  All primitives, instanced; still a placeholder for an art pass.
- **Bots pick up exactly the item they walked to.** With the goat dropping things beside tables, a bot
  grabbing "whatever is nearest" picked up its giveaway part early. The act-natural test now runs on
  five seeds.
- **Solo mode** (`?solo`, and the single-file build behind the shareable link) runs the real room and
  bots in the browser.

## 2026-10-30: slice 1 built (Claude Opus 5.5)

**Stack.** Three.js r187 with the WebGL renderer (WebGPU buys nothing for this look, and most
stylized-post libraries are WebGL only). Rooms in plain TypeScript (`GameRoom`), wrapped by a
Node `ws` server for dev and a PartyServer Durable Object for production. PartyKit's hosted
platform shut down on 2026-10-23, so PartyServer on our own Cloudflare account it is.

**Full snapshots, every tick.** At 3 to 12 players the state is a few KB; sending it whole at
20 Hz means late join, rejoin and reconnect need no catch-up path. Deltas only if size bites.

**Movement is server-authoritative with local prediction** for your own villager, eased back to
the server. Other players ease toward snapshots. No physics engine yet: nothing needs it until
throwing (tomatoes, snowballs), when Rapier comes in.

**Seats are held.** A probe on a loaded machine showed a stalled host tab reconnecting, the
lobby deleting the empty seat, and host passing to someone else. Seats now survive 30 s in the
lobby and the whole round mid-game; host moves only when the host's seat is actually gone.

**Fonts are bundled.** A Google Fonts link stalled page load for ~10 s when the host was
unreachable, and Discord's proxy would block it anyway. `@fontsource/fredoka` instead.

**Bots act natural.** First version: knower bots built the real thing immediately and in plain
sight, so a human :( could read it at a glance. Now they fill the least telling part first and
hold the giveaway part until last call. Enforced by a test.

**Open design question for Kyle: location is a strong tell.** Every knower walks to the same area
to build, so a watcher learns the area for free and the :( bot could guess within a minute of
game time. Options: (a) keep it and lean in (the narrowing step is the area); (b) give each
player a home plot anywhere and drop location from the rules, so only items are clues;
(c) let creations be assembled anywhere and *delivered* to the area at last call.
The :( bot is tuned down (waits until 40% of the round has passed) until this is decided.

**Scoring as built:** +10 for a part of any catalog thing (honest, leaks nothing), +50 for any
finished thing, x3 on station points at the reveal if it was the real thing, +100 for a catch
then a 2/s meter while play continues, +300 for a :( correct guess, +200 for a :( free at the
reveal with a passing creation, +150 and the meter for a jailed :( correct last-chance guess,
+50 to each knower when the village wins.

**Test loop.** `npm test` (12 tests, < 1 s). `npm run probe` (3 browsers, ~85 s on a 2-CPU
container; most of that is software WebGL). Background clients use `&lowfx&norender`.
