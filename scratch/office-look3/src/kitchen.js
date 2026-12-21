// The kitchen, Sims 4 as the floor (owner, 2026-12-21): "When you grocery shop the items go to your fridge. You should only be able
// to cook with the items you have. Making a meal i should actually see characters getting what they need to cook, pans etc, doing
// the animations like prepping depending on the food and putting food, cooking it and actually putting it on a plate. Depending on
// what you click in pie menu like make something for yourself or cook a meal, i should be able to choose how big a meal, 2 serving,
// 4 serving, eight serving, then what doesnt get ate i can put in the fridge and i should actually see him put it in the fridge."
//
// This file is the bookkeeping only (no three.js, so node tests read it): what each home's fridge holds, what each recipe needs
// for a number of servings, what's missing, leftovers (they spoil, like The Sims), dirty dishes. kitchenScene.js draws it and
// main.js turns it into real steps (cookJob and friends).
//
// Money: his game money is a mirror of his real money and only he changes it (life.js), so groceries don't take any of it.

// ---- groceries: what one bought unit is, what model shows it, how many uses one unit gives
export const ITEMS = {
  tomato: { name: 'Tomato', plural: 'tomatoes', icon: '🍅', model: 'kw_tomato', group: 'Produce', pack: 1 },
  onion: { name: 'Onion', plural: 'onions', icon: '🧅', model: 'kw_onion', group: 'Produce', pack: 1 },
  pepper: { name: 'Bell pepper', plural: 'bell peppers', icon: '🫑', model: 'kw_pepper', group: 'Produce', pack: 1 },
  carrot: { name: 'Carrot', plural: 'carrots', icon: '🥕', model: 'kw_carrot', group: 'Produce', pack: 1 },
  potato: { name: 'Potato', plural: 'potatoes', icon: '🥔', model: 'kw_potato', group: 'Produce', pack: 1 },
  beans: { name: 'Green beans', plural: 'bags of green beans', icon: '🫛', model: 'kw_beans_bag', group: 'Produce', pack: 4, unit: 'serving' },
  steak: { name: 'Steak', plural: 'steaks', icon: '🥩', model: 'kw_steak_raw', group: 'Meat & eggs', pack: 1 },
  chicken: { name: 'Chicken breasts', plural: 'trays of chicken', icon: '🍗', model: 'kw_chicken_raw', group: 'Meat & eggs', pack: 2, unit: 'breast' },
  eggs: { name: 'Eggs', plural: 'cartons of eggs', icon: '🥚', model: 'kw_eggs', group: 'Meat & eggs', pack: 12, unit: 'egg' },
  pasta: { name: 'Spaghetti', plural: 'boxes of spaghetti', icon: '🍝', model: 'kw_pasta_box', group: 'Pantry', pack: 4, unit: 'serving' },
  rice: { name: 'Rice', plural: 'bags of rice', icon: '🍚', model: 'kw_rice_bag', group: 'Pantry', pack: 8, unit: 'serving' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// ---- recipes. need = per serving (fractions round up for the whole meal: 3 servings of a 1/2-tomato dish take 2 tomatoes);
// tool = the pan on the stove; prep = what his hands do at the board; mins = game minutes at the stove for one serving,
// bigger meals take longer (+40% per doubling); plate / pan / dish = the models that show it (kitchenware.py).
export const RECIPES = {
  eggs: { name: 'Scrambled eggs & toast', icon: '🍳', need: { eggs: 2 }, tool: 'kw_skillet', prep: 'crack', pan: 'kw_pan_eggs', plate: 'kw_plate_eggs',
    dish: null, mins: 10, hunger: 45, fun: 2, quick: true, solo: true },
  salad: { name: 'Garden salad', icon: '🥗', need: { tomato: 0.5, carrot: 0.5, pepper: 0.5 }, tool: null, prep: 'chop', pan: null, plate: 'kw_bowl_salad',
    dish: null, mins: 0, hunger: 35, fun: 2, quick: true, cold: true },
  pasta: { name: 'Spaghetti with tomato sauce', icon: '🍝', need: { pasta: 1, tomato: 0.5, onion: 0.25 }, tool: 'kw_stockpot', prep: 'chop', pan: 'kw_pot_pasta',
    plate: 'kw_plate_pasta', dish: 'kw_serving_pasta', mins: 25, hunger: 75, fun: 5 },
  stirfry: { name: 'Chicken stir-fry with rice', icon: '🥘', need: { chicken: 1, pepper: 0.5, carrot: 0.5, onion: 0.25, rice: 1 }, tool: 'kw_skillet', prep: 'chop',
    pan: 'kw_pan_stirfry', plate: 'kw_plate_stirfry', dish: 'kw_serving_stirfry', mins: 30, hunger: 85, fun: 6 },
  steak: { name: 'Steak, mash & green beans', icon: '🥩', need: { steak: 1, potato: 1, beans: 1 }, tool: 'kw_skillet', prep: 'chop', pan: 'kw_pan_steak',
    plate: 'kw_plate_steak', dish: 'kw_serving_steak', mins: 35, hunger: 95, fun: 8 },
};
export const SERVINGS = [2, 4, 8];
export const LEFTOVER_HOURS = 48;   // real hours, like the Sims' two days: after that a leftover is spoiled and goes in the bin
export const unitWord = (k, n) => { const it = ITEMS[k]; return n === 1 ? it.name.toLowerCase() : it.plural; };

// ---- a home's kitchen state, kept in the save: life.s.kitchen[homeId] = {stock: {item: uses}, leftovers: [...], dirty: n}
export function kitchenOf(save, home) {
  if (!save.kitchen || typeof save.kitchen !== 'object') save.kitchen = {};
  const k = save.kitchen[home] || (save.kitchen[home] = {});
  if (!k.stock || typeof k.stock !== 'object') k.stock = {};
  if (!Array.isArray(k.leftovers)) k.leftovers = [];
  if (!(k.dirty >= 0)) k.dirty = 0;
  return k;
}
// uses of an item the fridge holds (an egg, a serving of pasta…)
export const have = (k, item) => Math.max(0, Math.floor(k.stock[item] || 0));
// what a meal needs, in uses, for n servings
export function needFor(recipe, n) {
  const r = RECIPES[recipe]; if (!r) return {};
  const out = {}; for (const [item, per] of Object.entries(r.need)) out[item] = Math.max(1, Math.ceil(per * n - 1e-9));
  return out;
}
// what's short for n servings: [{item, need, have, short}] (empty = he can cook it)
export function missing(k, recipe, n) {
  return Object.entries(needFor(recipe, n)).map(([item, need]) => ({ item, need, have: have(k, item), short: Math.max(0, need - have(k, item)) })).filter((m) => m.short > 0);
}
export const canCook = (k, recipe, n) => missing(k, recipe, n).length === 0;
// the most servings the fridge allows (0 = none)
export function maxServings(k, recipe) { let n = 0; for (const s of [1, 2, 4, 8]) if (canCook(k, recipe, s)) n = s; return n; }
// a short line for the menu: "needs 2 tomatoes, 1 onion" or ''
export function shortLine(k, recipe, n) {
  const m = missing(k, recipe, n); if (!m.length) return '';
  return 'needs ' + m.map((x) => { const it = ITEMS[x.item]; return it.unit ? `${x.short} more ${x.short === 1 ? it.unit : it.unit + 's'} of ${it.name.toLowerCase()}` : `${x.short} ${unitWord(x.item, x.short)}`; }).join(', ');
}
// take what the meal uses out of the fridge; returns what was taken (false = not enough, nothing taken)
export function takeFor(k, recipe, n) {
  if (!canCook(k, recipe, n)) return false;
  const used = needFor(recipe, n); for (const [item, u] of Object.entries(used)) k.stock[item] = have(k, item) - u;
  return used;
}
// a grocery order: {item: units bought} → uses in the fridge (a carton of eggs = 12)
export function putAway(k, order) {
  const added = {};
  for (const [item, units] of Object.entries(order || {})) { const it = ITEMS[item]; const u = Math.floor(units); if (!it || !(u > 0)) continue;
    k.stock[item] = have(k, item) + u * it.pack; added[item] = u * it.pack; }
  return added;
}
// minutes at the stove for n servings (bigger pots take longer, not 8× longer)
export const cookMins = (recipe, n) => { const r = RECIPES[recipe]; return r ? Math.round(r.mins * (1 + 0.4 * Math.log2(Math.max(1, n)))) : 0; };

// ---- leftovers: what's left of a meal goes in the fridge in a container, eaten a serving at a time, spoils after LEFTOVER_HOURS
export function addLeftover(k, recipe, servings, now = Date.now()) {
  if (!(servings > 0) || !RECIPES[recipe]) return null;
  const l = { id: 'l' + now.toString(36) + Math.floor(Math.random() * 1e4).toString(36), recipe, servings, made: now };
  k.leftovers.push(l); return l;
}
export const spoiled = (l, now = Date.now()) => now - l.made > LEFTOVER_HOURS * 3600e3;
export function freshLeftovers(k, now = Date.now()) { return k.leftovers.filter((l) => l.servings > 0 && !spoiled(l, now)); }
export function spoiledLeftovers(k, now = Date.now()) { return k.leftovers.filter((l) => l.servings > 0 && spoiled(l, now)); }
export function eatLeftover(k, id) { const l = k.leftovers.find((x) => x.id === id); if (!l || !(l.servings > 0)) return null;
  l.servings -= 1; if (l.servings <= 0) k.leftovers = k.leftovers.filter((x) => x !== l); return l; }
export function binSpoiled(k, now = Date.now()) { const bad = spoiledLeftovers(k, now); k.leftovers = k.leftovers.filter((l) => !bad.includes(l)); return bad.length; }
export const ageText = (l, now = Date.now()) => { const h = (now - l.made) / 3600e3; return h < 1 ? 'just made' : h < 24 ? Math.round(h) + ' h old' : Math.round(h / 24) + ' day' + (Math.round(h / 24) === 1 ? '' : 's') + ' old'; };

// ---- what's in the fridge, as lines
export function stockLines(k) {
  return ITEM_KEYS.filter((i) => have(k, i) > 0).map((i) => { const it = ITEMS[i], n = have(k, i);
    return `${it.icon} ${it.name}: ${n}${it.unit ? ' ' + (n === 1 ? it.unit : it.unit + 's') : ''}`; });
}
