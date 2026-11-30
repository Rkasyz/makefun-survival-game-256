// EMBERWILD — tuning, recipes and balance. One place for every number the
// rest of the game reads, so a balance change never means hunting through code.
export const CONFIG = {
  title: 'EMBERWILD',
  subtitle: 'Survive five nights in the Emberwood',
  worldSize: 2600,
  viewWidth: 1280,
  viewHeight: 720,
  dayLengthSec: 150,
  dawnEnd: 15,
  dayEnd: 90,
  duskEnd: 110,
  winDay: 6, // dawn of day 6 = survived 5 nights
  player: {
    radius: 16,
    walkSpeed: 175,
    sprintSpeed: 265,
    maxHealth: 100,
    maxHunger: 100,
    maxWarmth: 100,
    maxStamina: 100,
    staminaDrain: 26,
    staminaRegen: 16,
    axeDamage: 14,
    axeRange: 78,
    axeCooldownSec: 0.34,
    gatherChannelSec: 0.55,
    interactRange: 90,
  },
  drains: {
    hungerPerSec: 0.42, // ~4 minutes from full to empty
    hungerHealthPerSec: 2.2, // starving hurts
    warmthNightPerSec: 1.6,
    warmthDayPerSec: 0.0,
    warmthFirePerSec: 9,
    coldHealthPerSec: 1.6, // freezing hurts
  },
  wolf: {
    radius: 15,
    speed: 132,
    hp: 30,
    biteDamage: 8,
    biteCooldownSec: 1.3,
    sightRange: 800, // at night they smell the keeper from far off
    attackRange: 34,
  },
  rabbit: {
    radius: 10,
    speed: 150,
    hp: 8,
    fleeRange: 150,
  },
  fire: {
    lightRadius: 240,
    torchRadius: 150,
    cookRange: 130,
  },
};

// What each resource node gives when gathered.
export const YIELDS = {
  tree: { wood: 3 },
  rock: { stone: 2 },
  bush: { berry: 2 },
  grass: { fiber: 2 },
  mushroom: { mushroom: 1 },
};

// Edible items: what they restore (and what they cost).
export const FOODS = {
  berry: { hunger: 14, health: 0, label: 'Wildberry' },
  mushroom: { hunger: 9, health: 5, label: 'Mooncap' },
  meat: { hunger: 9, health: -6, label: 'Raw meat' },
  cooked: { hunger: 38, health: 9, label: 'Roast meat' },
};

// Everything the player can build, and what it costs.
export const RECIPES = [
  {
    id: 'campfire',
    key: '1',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    desc: 'Light, warmth, cooks meat. Wolves keep their distance.',
  },
  {
    id: 'wall',
    key: '2',
    name: 'Spike Wall',
    cost: { wood: 4 },
    desc: 'A thorned barricade. Blocks wolves until they chew through it.',
  },
  {
    id: 'torch',
    key: '3',
    name: 'Torch Post',
    cost: { wood: 2, fiber: 1 },
    desc: 'A small light that pushes back the dark and the cold.',
  },
  {
    id: 'bandage',
    key: '6',
    name: 'Fiber Bandage',
    cost: { fiber: 2 },
    desc: 'Press 6 to bind a wound: +25 health.',
    instant: true,
  },
];

// Hotbar slots: item id, the key that uses it, and its label.
export const HOTBAR = [
  { id: 'wood', key: '—', label: 'Wood' },
  { id: 'stone', key: '—', label: 'Stone' },
  { id: 'berry', key: '4', label: 'Wildberry' },
  { id: 'mushroom', key: '—', label: 'Mooncap' },
  { id: 'meat', key: '5', label: 'Raw meat' },
  { id: 'cooked', key: '7', label: 'Roast meat' },
  { id: 'fiber', key: '—', label: 'Fiber' },
];

export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Wildberry',
  mushroom: 'Mooncap',
  meat: 'Raw meat',
  cooked: 'Roast meat',
  fiber: 'Fiber',
};
