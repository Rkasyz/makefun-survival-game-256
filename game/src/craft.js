// EMBERWILD — the pack, the recipes and the building. Gathering fills the
// inventory; the same resources become fires, walls and torches, and food
// becomes health. Every spend is a choice: a wall is wood that is not a fire.
import { CONFIG, FOODS, ITEM_NAMES, RECIPES, YIELDS } from './config.js';

export function makeInventory() {
  return { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, cooked: 0, fiber: 0 };
}

export function inventoryCount(inv) {
  return Object.values(inv).reduce((a, b) => a + b, 0);
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] ?? 0) >= n);
}

export function pay(inv, cost) {
  if (!canAfford(inv, cost)) return false;
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
  return true;
}

export function addYield(inv, kind) {
  const gain = YIELDS[kind] ?? {};
  const parts = [];
  for (const [item, n] of Object.entries(gain)) {
    inv[item] = (inv[item] ?? 0) + n;
    parts.push(`+${n} ${ITEM_NAMES[item]}`);
  }
  return parts.join(', ');
}

// Eating: a berry steadies you, roast meat mends you, raw meat is a gamble.
export function eat(inv, player, item) {
  const food = FOODS[item];
  if (!food || (inv[item] ?? 0) <= 0) return null;
  inv[item] -= 1;
  player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + food.hunger);
  player.hp = Math.max(0, Math.min(CONFIG.player.maxHealth, player.hp + food.health));
  if (item === 'meat') return 'Raw meat — it sits badly. Hunger +9, health −6.';
  if (item === 'cooked') return 'Roast meat, warm from the fire. Hunger +38, health +9.';
  if (item === 'mushroom') return 'Mooncap — earthy and kind. Hunger +9, health +5.';
  return 'Wildberries, sharp and sweet. Hunger +14.';
}

export function useBandage(inv, player) {
  const recipe = RECIPES.find((r) => r.id === 'bandage');
  if (!pay(inv, recipe.cost)) return 'Need 2 fiber for a bandage.';
  player.hp = Math.min(CONFIG.player.maxHealth, player.hp + 25);
  return 'Bandage bound tight. Health +25.';
}

// Cook every raw cut at once, standing by a lit campfire.
export function cookAtFire(inv) {
  const n = inv.meat ?? 0;
  if (n <= 0) return 'No raw meat to cook.';
  inv.meat = 0;
  inv.cooked = (inv.cooked ?? 0) + n;
  return `Cooked ${n} cut${n > 1 ? 's' : ''} of meat over the fire.`;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function recipeByKey(key) {
  return RECIPES.find((r) => r.key === key);
}

// Place a structure at (x, y). Returns the structure or an error string.
export function placeStructure(world, inv, recipeId, x, y) {
  const recipe = recipeById(recipeId);
  if (!recipe || recipe.instant) return 'Nothing to place.';
  if (!pay(inv, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => (inv[item] ?? 0) < n)
      .map(([item, n]) => `${n - (inv[item] ?? 0)} more ${ITEM_NAMES[item]}`)
      .join(', ');
    return `Not enough for a ${recipe.name}: ${missing}.`;
  }
  const s = { kind: recipeId, x, y, hp: recipeId === 'wall' ? 40 : 9999, born: 0 };
  if (recipeId === 'campfire') {
    s.fuel = 1;
    s.flicker = 0;
  }
  world.structures.push(s);
  return s;
}
