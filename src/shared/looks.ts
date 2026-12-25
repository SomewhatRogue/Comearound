/**
 * Your dog. One list, used by the lobby UI and checked by the server.
 * Breeds change the model's shape (ears, tail, legs, snout, fluff); coats change its colours.
 * The first four are the friend group's own dogs (Kyle, 2026-10-30).
 */
export const BREEDS = ['collie', 'keeshond', 'malinois', 'shepherd', 'poodle', 'golden', 'corgi', 'husky', 'pug', 'chihuahua', 'aussie', 'heeler', 'sheepdog', 'bernese', 'labrador', 'beagle', 'dachshund', 'dalmatian', 'shiba', 'frenchie', 'greyhound', 'chicken'] as const;
export type Breed = (typeof BREEDS)[number];
/** Yes, you can herd as a chicken (Kyle, 2026-10-31). The bots stay dogs. */
export const DOG_BREEDS = BREEDS.filter((b) => b !== 'chicken');

export const BREED_NAMES: Record<Breed, string> = {
  collie: 'Border Collie', keeshond: 'Keeshond', malinois: 'Malinois', shepherd: 'German Shepherd', poodle: 'Standard Poodle',
  golden: 'Golden Retriever', corgi: 'Corgi', husky: 'Husky', pug: 'Pug', chihuahua: 'Chihuahua', aussie: 'Australian Shepherd', heeler: 'Cattle Dog', sheepdog: 'Old English Sheepdog', bernese: 'Bernese Mountain Dog',
  labrador: 'Labrador', beagle: 'Beagle', dachshund: 'Dachshund', dalmatian: 'Dalmatian', shiba: 'Shiba Inu', frenchie: 'French Bulldog', greyhound: 'Greyhound', chicken: 'Chicken',
};

/** Where the colours go (client/dogs/paint.ts draws them). */
export type Pattern = 'solid' | 'irish' | 'tricolour' | 'saddle' | 'mask' | 'husky' | 'pale' | 'points' | 'merle' | 'roan' | 'spots' | 'halves' | 'brindle';
/** `main`, `accent` (the light parts) and `mask` (the dark ones); `third` is tan, `pale` the light flecks. */
export interface Coat { id: string; name: string; pattern?: Pattern; main: string; accent: string; mask: string; third?: string; pale?: string; nose?: string }

export const COATS: Coat[] = [
  { id: 'black-tan', name: 'Black saddle', pattern: 'saddle', main: '#c08342', accent: '#dcae6e', mask: '#2a2524' },
  { id: 'sable', name: 'Sable', pattern: 'saddle', main: '#a87c4a', accent: '#d0a772', mask: '#57432f' },
  { id: 'black-white', name: 'Black and white', pattern: 'irish', main: '#33343f', accent: '#fbf6ec', mask: '#2f303a' },
  { id: 'wolf-grey', name: 'Wolf grey', pattern: 'husky', main: '#8f9099', accent: '#f4f0e8', mask: '#4a4b55' },
  { id: 'fawn-mask', name: 'Fawn, black mask', pattern: 'mask', main: '#cf9a58', accent: '#e4bd84', mask: '#2d2523' },
  { id: 'apricot', name: 'Golden apricot', main: '#e6ad68', accent: '#f3cd96', mask: '#d99a52' },
  { id: 'golden', name: 'Golden', main: '#e0ac50', accent: '#f5dca6', mask: '#d0993c' },
  { id: 'red-white', name: 'Red and white', pattern: 'irish', main: '#cf7434', accent: '#fdf7ec', mask: '#cf7434' },
  { id: 'cream', name: 'Cream', main: '#f1e5ca', accent: '#fff9ee', mask: '#e6d6b3' },
  { id: 'chocolate', name: 'Chocolate', main: '#6d4730', accent: '#85593d', mask: '#5f3c28', nose: '#4a2f24' },
  { id: 'fawn', name: 'Fawn', pattern: 'pale', main: '#d9a56e', accent: '#f8e8d2', mask: '#c98f56' },
  { id: 'black', name: 'Black', main: '#363640', accent: '#42424d', mask: '#2f2f38' },
  { id: 'white', name: 'White', main: '#f6f2ea', accent: '#ffffff', mask: '#ebe5d8' },
  { id: 'tricolour', name: 'Black, white and tan', pattern: 'tricolour', main: '#33333d', accent: '#fbf6ec', mask: '#33333d', third: '#c4793a' },
  { id: 'hound-tri', name: 'Hound tricolour', pattern: 'tricolour', main: '#3a3436', accent: '#fdf8ef', mask: '#c17a3e', third: '#c98548' },
  { id: 'red-tri', name: 'Red, white and tan', pattern: 'tricolour', main: '#84452a', accent: '#fdf7ec', mask: '#84452a', third: '#d29254', nose: '#5a3426' },
  { id: 'blue-merle', name: 'Blue merle', pattern: 'merle', main: '#8b95a6', accent: '#fbf7ef', mask: '#353743', third: '#c98548', pale: '#b7c0cc' },
  { id: 'red-merle', name: 'Red merle', pattern: 'merle', main: '#c08a66', accent: '#fdf7ec', mask: '#8a4a2c', third: '#d99a5c', pale: '#e2bfa2', nose: '#6a3f2e' },
  { id: 'blue-roan', name: 'Blue speckle', pattern: 'roan', main: '#7f8b9b', accent: '#d8dee4', mask: '#34363f', third: '#c98a50', pale: '#99a5b3' },
  { id: 'red-roan', name: 'Red speckle', pattern: 'roan', main: '#d29a72', accent: '#f6e6d2', mask: '#a5532c', third: '#d9a36c', pale: '#eccbb0' },
  { id: 'spots', name: 'Black spots', pattern: 'spots', main: '#faf7f0', accent: '#ffffff', mask: '#2e2d34' },
  { id: 'liver-spots', name: 'Liver spots', pattern: 'spots', main: '#faf5ec', accent: '#ffffff', mask: '#70432c', nose: '#5a3426' },
  { id: 'red-cream', name: 'Red and cream', pattern: 'pale', main: '#d5813c', accent: '#fcefdc', mask: '#c26f2e' },
  { id: 'black-points', name: 'Black, tan points', pattern: 'points', main: '#33323a', accent: '#c4813f', mask: '#2c2b32' },
  { id: 'choc-points', name: 'Chocolate, tan points', pattern: 'points', main: '#65412d', accent: '#c98d54', mask: '#573625', nose: '#4a2f24' },
  { id: 'red', name: 'Red', main: '#a95a2c', accent: '#bd6e3c', mask: '#96491f' },
  { id: 'grey-white', name: 'Grey and white', pattern: 'halves', main: '#8d95a2', accent: '#fbf8f2', mask: '#7c8492' },
  { id: 'brindle', name: 'Brindle', pattern: 'brindle', main: '#7b5a3e', accent: '#ece2d2', mask: '#3a2c26' },
  { id: 'slate', name: 'Slate', main: '#7f8794', accent: '#a2a9b4', mask: '#707885' },
  // Hens: main feathers, wing and tail, and the comb.
  { id: 'hen-red', name: 'Red hen', main: '#a5502a', accent: '#7a3418', mask: '#d8302a' },
  { id: 'hen-white', name: 'White hen', main: '#f4efe4', accent: '#ddd5c5', mask: '#d8302a' },
  { id: 'hen-black', name: 'Black hen', main: '#25282e', accent: '#2f4038', mask: '#d8302a' },
  { id: 'hen-buff', name: 'Buff hen', main: '#e0b876', accent: '#c99a55', mask: '#d8302a' },
  { id: 'hen-speckled', name: 'Speckled hen', main: '#cfc6b6', accent: '#3d3833', mask: '#d8302a' },
];

/** The coats each breed really comes in. The first is its usual one. */
const OWN: Partial<Record<Breed, string[]>> = {
  collie: ['black-white', 'tricolour', 'blue-merle', 'red-white', 'red-merle'], keeshond: ['wolf-grey'], malinois: ['fawn-mask', 'sable'],
  shepherd: ['black-tan', 'sable', 'black', 'white'], poodle: ['apricot', 'white', 'black', 'chocolate', 'slate', 'cream'], golden: ['golden', 'cream', 'red'],
  corgi: ['red-white', 'tricolour', 'fawn', 'sable'], husky: ['wolf-grey', 'black-white', 'red-white', 'white'], pug: ['fawn-mask', 'black'],
  chihuahua: ['fawn', 'black-points', 'cream', 'chocolate', 'white'], aussie: ['blue-merle', 'red-merle', 'tricolour', 'red-tri'], heeler: ['blue-roan', 'red-roan'],
  sheepdog: ['grey-white'], bernese: ['tricolour'], labrador: ['golden', 'black', 'chocolate', 'cream'], beagle: ['hound-tri', 'red-white'],
  dachshund: ['black-points', 'red', 'choc-points', 'cream'], dalmatian: ['spots', 'liver-spots'], shiba: ['red-cream', 'black-points', 'cream'],
  frenchie: ['fawn-mask', 'brindle', 'slate', 'cream', 'black'], greyhound: ['slate', 'fawn', 'brindle', 'black', 'white'],
};

/** The coats a breed can wear, its real ones first. Dogs may borrow any dog's coat; the chicken wears feathers. */
export function coatsFor(breed: Breed): Coat[] {
  if (breed === 'chicken') return COATS.filter((c) => c.id.startsWith('hen-'));
  const own = OWN[breed] ?? [];
  const rank = (c: Coat) => (own.includes(c.id) ? own.indexOf(c.id) : 99);
  return COATS.filter((c) => !c.id.startsWith('hen-')).sort((a, b) => rank(a) - rank(b));
}

export const DEFAULT_COAT: Record<Breed, string> = {
  collie: 'black-white', keeshond: 'wolf-grey', malinois: 'fawn-mask', shepherd: 'black-tan', poodle: 'apricot',
  golden: 'golden', corgi: 'red-white', husky: 'wolf-grey', pug: 'fawn-mask', chihuahua: 'fawn',
  aussie: 'blue-merle', heeler: 'blue-roan', sheepdog: 'grey-white', bernese: 'tricolour', labrador: 'golden', beagle: 'hound-tri', dachshund: 'black-points',
  dalmatian: 'spots', shiba: 'red-cream', frenchie: 'fawn-mask', greyhound: 'slate', chicken: 'hen-red',
};

/** Each breed's natural bark pitch (1 = a collie). The chicken's is its bawk. */
export const BARK_PITCH: Record<Breed, number> = { pug: 1.6, corgi: 1.3, keeshond: 1.1, collie: 1, poodle: 0.95, husky: 0.92, golden: 0.88, malinois: 0.85, shepherd: 0.8, chihuahua: 1.9, aussie: 1, heeler: 1.02, sheepdog: 0.78, bernese: 0.72, labrador: 0.86, beagle: 1.15, dachshund: 1.35, dalmatian: 0.92, shiba: 1.25, frenchie: 1.3, greyhound: 0.95, chicken: 1 };

/** The bark setting: missing means it follows the dog (breed, and a chonk barks deeper). */
export const VOICES = [
  { v: -2, name: 'Deep' },
  { v: -1, name: 'Low' },
  { v: 0, name: 'Normal' },
  { v: 1, name: 'High' },
  { v: 2, name: 'Squeaky' },
] as const;

/** How high this dog barks: its breed, then its own bark setting (or, left alone, its build). */
export function barkPitch(look: { breed: Breed; build?: number; voice?: number }): number {
  const base = BARK_PITCH[look.breed] ?? 1;
  if (look.voice === undefined || look.voice === null) return base * (1 - 0.07 * (look.build ?? 0));
  return base * 2 ** (look.voice * 0.4);
}

export const EYES: { id: string; name: string; color: string }[] = [
  { id: 'brown', name: 'Brown', color: '#3a2414' },
  { id: 'blue', name: 'Brilliant blue', color: '#4fb4ff' },
  { id: 'amber', name: 'Amber', color: '#c98a1e' },
];

/** Collar colours double as a quick way to tell dogs apart from above. */
/** Body build, lean to chonky: the Look's `build`, from -2 to 2. */
export const BUILDS = [
  { v: -2, name: 'Lean' },
  { v: -1, name: 'Trim' },
  { v: 0, name: 'Regular' },
  { v: 1, name: 'Chunky' },
  { v: 2, name: 'Chonk' },
] as const;

export const COLLARS = ['#e4572e', '#f3a712', '#29a19c', '#4f6d7a', '#8e5572', '#e88eb4', '#6a994e', '#7b2cbf', '#3d405b', '#bc6c25'];

const BOT_NAMES = ['Biscuit', 'Juniper', 'Scout', 'Maple', 'Pepper', 'Waffles', 'Ziggy', 'Clover'];
/** Something each of them likes to wear (wardrobe.ts), so you can see what there is. */
const BOT_WEAR: { hat?: string; face?: string; neck?: string }[] = [{ hat: 'beanie' }, { neck: 'bandana' }, { hat: 'straw' }, { hat: 'daisies' }, { neck: 'bowtie' }, { hat: 'party' }, { face: 'shades' }, { neck: 'garland' }];
/** The bot dog in seat `i` (seats are counted after the people), so a start screen can show who's coming. */
export function botLook(i: number): { name: string; breed: Breed; coat: string; collar: string; eyes: string; wear: { hat?: string; face?: string; neck?: string } } {
  const breed = DOG_BREEDS[(i + 2) % DOG_BREEDS.length];
  return { name: BOT_NAMES[i % BOT_NAMES.length], breed, coat: DEFAULT_COAT[breed], collar: COLLARS[(i + 3) % COLLARS.length], eyes: 'brown', wear: BOT_WEAR[i % BOT_WEAR.length] };
}
