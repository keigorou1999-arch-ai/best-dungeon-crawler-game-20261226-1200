// What can lie on a Saltwell floor: salt (the score and the shrine's price), tallow (wick back),
// oil flasks (thrown fire), weapons that each fight differently and charms that bend the rules.
// Also the loot rolls for floors, chests and fallen monsters.

export const WEAPONS = {
  pick: { name: 'Rusted Pick', damage: 10, reach: 1.4, arc: 110, cooldown: 0.5, knock: 0.55, note: 'wide, steady swing' },
  spear: { name: 'Hook Spear', damage: 8, reach: 2.4, arc: 34, cooldown: 0.36, knock: 0.25, note: 'long, narrow thrust' },
  censer: { name: 'Censer Chain', damage: 6, reach: 1.75, arc: 360, cooldown: 0.62, knock: 0.4, burn: true, note: 'whirls all around, sets alight' },
  cleaver: { name: 'Salt Cleaver', damage: 18, reach: 1.45, arc: 95, cooldown: 0.78, knock: 1.0, note: 'slow, splits crab shells' },
  maul: { name: 'Pit Maul', damage: 27, reach: 1.5, arc: 80, cooldown: 1.05, knock: 1.7, note: 'very slow, flings foes into walls' },
  knives: { name: 'Gutting Knives', damage: 5, reach: 1.15, arc: 70, cooldown: 0.19, knock: 0.12, note: 'a flurry of short cuts' },
};

export const AFFIXES = {
  keen: { name: 'Keen', note: '+35% damage' },
  long: { name: 'Long', note: '+0.5 reach' },
  quick: { name: 'Quick', note: '25% faster' },
  ember: { name: 'Ember', note: 'hits set foes alight' },
  heavy: { name: 'Heavy', note: 'knocks foes back 70% further' },
  thirsty: { name: 'Thirsty', note: 'every hit gives back 2 wick' },
};

export const CHARMS = {
  glasswick: { name: 'Glass Wick', note: '+25 most wick' },
  mothwing: { name: 'Moth-wing Brooch', note: 'moths drink half as much' },
  boots: { name: 'Hobnail Boots', note: '+15% walking speed' },
  salteye: { name: 'Salt Eye', note: 'your light reaches 1.5 tiles further' },
  hearthstone: { name: 'Hearthstone', note: 'braziers and tallow mend twice as fast' },
  emberring: { name: 'Ember Ring', note: 'every blow sets foes alight' },
  whetstone: { name: 'Whetstone', note: '+4 damage with any weapon' },
  bellows: { name: 'Bellows Charm', note: 'you swing 15% faster' },
  saltcrown: { name: 'Salt Crown', note: 'salt you pick up counts twice' },
  leechwax: { name: 'Leech Wax', note: 'every kill gives back 5 wick' },
};

export const CONSUMABLES = {
  salt: { name: 'Salt', note: 'offer 20 at a shrine for +10 most wick' },
  tallow: { name: 'Tallow', note: 'Q or click: +30 wick' },
  oil: { name: 'Oil Flask', note: 'right-click: throw fire that moths and the Hush fear' },
};

export function makeWeapon(base, affix = null) {
  return { kind: 'weapon', base, affix, count: 1 };
}

export function makeCharm(base) {
  return { kind: 'charm', base, count: 1 };
}

export function makeStack(kind, count) {
  return { kind, count };
}

/** The fighting numbers of a weapon item with its affix applied. */
export function weaponStats(item) {
  const base = WEAPONS[item.base];
  const stats = { ...base };
  if (item.affix === 'keen') stats.damage = Math.round(base.damage * 1.35);
  if (item.affix === 'long') stats.reach = base.reach + 0.5;
  if (item.affix === 'quick') stats.cooldown = base.cooldown * 0.75;
  if (item.affix === 'ember') stats.burn = true;
  if (item.affix === 'heavy') stats.knock = base.knock * 1.7;
  if (item.affix === 'thirsty') stats.drink = 2;
  return stats;
}

export function itemName(item) {
  if (item.kind === 'weapon') {
    const base = WEAPONS[item.base].name;
    return item.affix ? `${AFFIXES[item.affix].name} ${base}` : base;
  }
  if (item.kind === 'charm') return CHARMS[item.base].name;
  const name = CONSUMABLES[item.kind].name;
  return item.count > 1 ? `${name} x${item.count}` : name;
}

/** Two or three short lines that say what an item does, for the tooltip and the pick-up prompt. */
export function itemLines(item) {
  if (item.kind === 'weapon') {
    const s = weaponStats(item);
    const lines = [`${s.damage} damage · ${s.reach.toFixed(1)} reach · ${s.arc}° arc`, WEAPONS[item.base].note];
    if (item.affix) lines.push(`${AFFIXES[item.affix].name}: ${AFFIXES[item.affix].note}`);
    return lines;
  }
  if (item.kind === 'charm') return [CHARMS[item.base].note, 'worn in a charm slot'];
  return [CONSUMABLES[item.kind].note];
}

export function isStackable(item) {
  return item.kind === 'salt' || item.kind === 'tallow' || item.kind === 'oil';
}

export function rollWeapon(rng, depth) {
  const bases = depth >= 4 ? Object.keys(WEAPONS) : depth >= 3 ? ['pick', 'spear', 'censer', 'cleaver', 'knives'] : depth >= 2 ? ['pick', 'spear', 'censer', 'knives'] : ['spear', 'censer'];
  const affix = rng.chance(0.2 + depth * 0.12) ? rng.pick(Object.keys(AFFIXES)) : null;
  return makeWeapon(rng.pick(bases), affix);
}

export function rollGear(rng, depth) {
  return rng.chance(0.55) ? rollWeapon(rng, depth) : makeCharm(rng.pick(Object.keys(CHARMS)));
}

/** What a chest spills when opened: one piece of gear and two handfuls of supplies. */
export function rollChest(rng, depth) {
  return [
    rollGear(rng, depth),
    makeStack(rng.chance(0.5) ? 'tallow' : 'oil', 1),
    makeStack('salt', rng.int(4, 8) + depth * 2),
  ];
}

const DROPS = {
  moth: [[0.35, 'salt', 1, 3], [0.12, 'tallow', 1, 1]],
  crab: [[0.6, 'salt', 3, 6], [0.18, 'oil', 1, 1]],
  saltbound: [[0.7, 'salt', 4, 8], [0.22, 'tallow', 1, 1], [0.08, 'gear']],
  hush: [[0.45, 'oil', 1, 1], [0.3, 'salt', 2, 5]],
  lamplighter: [],
  cindermoth: [[0.45, 'salt', 2, 4], [0.2, 'oil', 1, 1]],
  hermit: [[0.85, 'salt', 6, 11], [0.2, 'oil', 1, 1], [0.1, 'gear']],
  foreman: [[0.8, 'salt', 6, 10], [0.3, 'tallow', 1, 1], [0.14, 'gear']],
  gloam: [[0.3, 'oil', 1, 1], [0.3, 'salt', 1, 3]],
  snuffer: [[0.5, 'tallow', 1, 1], [0.4, 'salt', 2, 4]],
};

export function rollDrop(rng, kind, depth) {
  const out = [];
  for (const [p, what, min, max] of DROPS[kind] ?? []) {
    if (!rng.chance(p)) continue;
    out.push(what === 'gear' ? rollGear(rng, depth) : makeStack(what, rng.int(min, max)));
  }
  return out;
}
