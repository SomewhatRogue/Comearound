/**
 * Everything a dog can wear, and what it costs. Bones buy most of it; a few things only come from
 * doing something (`feat`). Looks only: nothing here changes how a dog runs. How they're made to fit
 * every breed is client/dogs/wear.ts; the trails are client/trails.ts.
 */
export const SLOTS = ['hat', 'face', 'neck', 'back', 'trail'] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { hat: 'Hats', face: 'Face', neck: 'Neck', back: 'Back', trail: 'Trails' };
export type Wear = Partial<Record<Slot, string>>;

/** Things worth counting (client/bones.ts keeps the count). */
export type Feat = 'fox' | 'stray' | 'bell' | 'goat' | 'button' | 'allhome' | 'sheep' | 'gates';
export interface Item { id: string; slot: Slot; name: string; bones?: number; feat?: { what: Feat; n: number; say: string }; /** Free in this month (1 to 12), and yours to keep. */ gift?: number }

export const WARDROBE: Item[] = [
  { id: 'straw', slot: 'hat', name: 'Straw hat', bones: 25 },
  { id: 'bow', slot: 'hat', name: 'Big bow', bones: 30 },
  { id: 'daisies', slot: 'hat', name: 'Daisy crown', bones: 35 },
  { id: 'party', slot: 'hat', name: 'Party hat', bones: 40 },
  { id: 'beanie', slot: 'hat', name: 'Bobble hat', bones: 45 },
  { id: 'flatcap', slot: 'hat', name: 'Flat cap', bones: 60 },
  { id: 'cowboy', slot: 'hat', name: 'Cowboy hat', bones: 90 },
  { id: 'wizard', slot: 'hat', name: 'Wizard hat', bones: 140 },
  { id: 'santa', slot: 'hat', name: 'Santa hat', bones: 60, gift: 12 },
  { id: 'horns', slot: 'hat', name: 'Goat horns', feat: { what: 'goat', n: 5, say: 'Pen the goat 5 times' } },
  { id: 'foxears', slot: 'hat', name: 'Fox ears', feat: { what: 'fox', n: 15, say: 'See off 15 foxes' } },
  { id: 'woolly', slot: 'hat', name: 'In disguise', feat: { what: 'sheep', n: 300, say: 'Bring 300 sheep home' } },
  { id: 'crown', slot: 'hat', name: 'Crown', feat: { what: 'gates', n: 12, say: 'Reach gate 12 in The Drove' } },

  { id: 'specs', slot: 'face', name: 'Reading glasses', bones: 35 },
  { id: 'rednose', slot: 'face', name: 'Red nose', bones: 40 },
  { id: 'patch', slot: 'face', name: 'Eye patch', bones: 50 },
  { id: 'shades', slot: 'face', name: 'Sunglasses', bones: 65 },
  { id: 'goggles', slot: 'face', name: 'Flying goggles', bones: 80 },
  { id: 'tache', slot: 'face', name: 'Moustache', bones: 110 },

  { id: 'bandana', slot: 'neck', name: 'Bandana', bones: 20 },
  { id: 'bowtie', slot: 'neck', name: 'Bow tie', bones: 40 },
  { id: 'scarf', slot: 'neck', name: 'Scarf', bones: 45 },
  { id: 'garland', slot: 'neck', name: 'Garland', bones: 55 },
  { id: 'ruff', slot: 'neck', name: 'Fancy ruff', bones: 75 },
  { id: 'barrel', slot: 'neck', name: 'Rescue barrel', feat: { what: 'stray', n: 10, say: 'Find 10 strays' } },
  { id: 'rosette', slot: 'neck', name: 'Rosette', feat: { what: 'allhome', n: 3, say: 'Get everybody home on 3 drives' } },

  { id: 'jumper', slot: 'back', name: 'Woolly jumper', bones: 60 },
  { id: 'rucksack', slot: 'back', name: 'Rucksack', bones: 70 },
  { id: 'raincoat', slot: 'back', name: 'Yellow raincoat', bones: 85 },
  { id: 'cape', slot: 'back', name: 'Hero cape', bones: 100 },
  { id: 'wings', slot: 'back', name: 'Bee wings', bones: 130 },
  { id: 'lamb', slot: 'back', name: 'Passenger', feat: { what: 'button', n: 5, say: 'Bring Button home 5 times' } },

  { id: 'leaves', slot: 'trail', name: 'Leaves', bones: 60 },
  { id: 'hearts', slot: 'trail', name: 'Hearts', bones: 80 },
  { id: 'bubbles', slot: 'trail', name: 'Bubbles', bones: 90 },
  { id: 'flowers', slot: 'trail', name: 'Flowers', bones: 120 },
  { id: 'stars', slot: 'trail', name: 'Stars', bones: 150 },
  { id: 'rainbow', slot: 'trail', name: 'Rainbow', feat: { what: 'bell', n: 5, say: 'Ring 5 gates open' } },
];
export const inSlot = (s: Slot): Item[] => WARDROBE.filter((i) => i.slot === s);
export const itemOf = (id: string | undefined): Item | undefined => WARDROBE.find((i) => i.id === id);

export function cleanWear(w: unknown): Wear {
  const out: Wear = {};
  if (w && typeof w === 'object') for (const s of SLOTS) if (itemOf((w as Wear)[s])?.slot === s) out[s] = (w as Wear)[s];
  return out;
}

/** For the wire: one number, five bits a slot (0: nothing there). */
export const packWear = (w: Wear | undefined): number => SLOTS.reduce((n, s, i) => n + (inSlot(s).findIndex((q) => q.id === w?.[s]) + 1) * 32 ** i, 0);
export function unpackWear(n: number): Wear {
  const out: Wear = {};
  SLOTS.forEach((s, i) => {
    const it = inSlot(s)[(Math.floor(n / 32 ** i) % 32) - 1];
    if (it) out[s] = it.id;
  });
  return out;
}

/** What a finished field is worth to you. `gate`: which gate of The Drove this was, if they let you through it. */
export function bonesFor(f: { penned: number; total: number; strays?: number; goatBonus: number }, o: { drive: boolean; gate: number | null; versus: boolean }): number {
  if (o.versus) return 4 + Math.min(12, f.penned);
  const all = f.total > 0 && f.penned >= f.total;
  return Math.min(20, f.penned) + (f.strays ?? 0) * 3 + (all ? 5 : 0) + (f.goatBonus ? 3 : 0) + (o.gate !== null ? 4 + o.gate : o.drive && all ? 10 : 0);
}
