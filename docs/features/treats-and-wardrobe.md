# Treats, bones and the wardrobe

**Built** (2026-12-24). Kyle, 2026-12-24: "lets ignore wolves for now lets get to treats and cosmetic unlocks". Steps 2 (without
wolves or night) and 3 of `the-drove.md`.

## Treats (one run)

- When the flock gets through a gate of The Drove, the room shall offer each player three treats of their own,
  worked out from the run's seed, the leg and what that dog already has, and tell only them.
- When you find a picnic basket, it's yours; the rest of the pack is told.
- When a player picks one, that dog shall have it. If a player hasn't picked when the rest ends, then they get
  the first. When everybody has picked, the rest shall end within 3 seconds.
- A powerup lasts the run. A treat to use has charges and one button (TREAT, or F on a keyboard).
- While a dog holds a treat to use, picking up another kind shall replace it; the same kind adds charges.
- Each generated road, and the Long Drive, shall have one picnic basket off the track holding a treat to use.
- Bots pick powerups for themselves. Versus has no treats. Every run starts with none.
- If the host's page goes away mid-run, then everybody's treats shall carry over.

## Bones and the wardrobe (kept)

- When a field ends, the client shall add up that player's bones: sheep home, strays, everybody in, gates.
- Bones buy looks only. Everything that was free before stays free.
- Some things can't be bought: they come from doing something a number of times (foxes seen off, strays found).
- The dog on the stone shall try on anything you tap, bought or not. If you leave without buying, it comes off.
- Things are worn in five places: hat, face, neck, back, trail. Each has to fit all 21 breeds and the chicken.
- Bones and what you own live on your own device, like your best scores.

## Where it lives

- Rules: `src/shared/treats.ts` (what they are, numbers, the offer), `src/server/treats.ts` (doing it). What each
  one changes is read where it matters (dogs, flock, fox, goat, weather, river).
- Prices and goals: `src/shared/wardrobe.ts`. A new item goes at the **end** of its slot's list (the wire sends its
  place in the list, 31 to a slot), and gets a maker in `src/client/dogs/wear.ts` (hats, faces, necks, backs) or
  `src/client/trails.ts`.
- Fitting: `sculptDog` and `chickenMesh` hand `dress` a `Fit` (top of the skull, eyes, nose, collar ring, the body's
  own rings). Make a thing once at collie size in a tidy space; the fit does the rest. Look at it on a pug, a
  sheepdog, a poodle and the chicken: `WEAR='hat:straw+face:specs,neck:scarf' BREEDS=pug,sheepdog,chicken node scripts/dog-sheet.cjs`.
- Bones: `src/client/bones.ts` (localStorage `cb-bones`). It pays for a field it saw you playing
  once that field's score arrives, so a reload (or a wait while the host comes back) can't pay twice.
- The page: `src/client/creator.ts` (the Wardrobe side), the pick: `valley/routes.ts`, the button: `hud.ts` + `input.ts`,
  the world's share: `src/client/treatview.ts`.

## Known gaps

- If the host's page dies during a rest, nobody gets a pick at that one (everything already held carries over).
- Bones are per browser: a new phone starts again.

