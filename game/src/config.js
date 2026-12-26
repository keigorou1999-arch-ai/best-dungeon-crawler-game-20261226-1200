// Every tunable number of WICK in one place: the screen, the tile grid, the palette, the eight
// floors of the Saltwell and how the wick (health = light) burns.

export const VIEW = { width: 1280, height: 800 };
/** One map tile on screen, in pixels; sprites are 12x12 art pixels drawn at PIXEL scale. */
export const TILE = 60;
export const PIXEL = 5;
export const STEP = 1 / 60;
export const MAP = { width: 62, height: 46 };

// Tile kinds of the map grid.
export const T_VOID = 0;
export const T_FLOOR = 1;
export const T_WALL = 2;
export const T_DOOR = 3;
export const T_DOOR_OPEN = 4;
export const T_STAIRS = 5;
export const T_BRAZIER = 6;
export const T_SHRINE = 7;
export const T_LAMP = 8;

/** The Saltwell's own colours: cold wet slate, white salt, rust and one warm flame. */
export const PALETTE = {
  ink: '#efe6d2',
  inkMuted: '#a89c86',
  inkDim: '#6f6656',
  panel: '#1b1713',
  panelEdge: '#5b4a33',
  brass: '#c99a3e',
  flame: '#ffb35c',
  flameCore: '#fff1c2',
  ember: '#ff7a3a',
  danger: '#d2533a',
  brine: '#5f9a94',
  salt: '#e8e2d0',
  hush: '#b9b0ff',
  floorA: '#77736b',
  floorB: '#6f6b64',
  wallTop: '#26272a',
  wallFace: '#575047',
  mortar: '#4a4239',
  void: '#07070a',
};

/** Light colours (r, g, b multipliers) of each kind of light source. */
export const LIGHT = {
  torch: [1.0, 0.74, 0.46],
  brazier: [1.0, 0.62, 0.32],
  fire: [1.0, 0.5, 0.22],
  crystal: [0.45, 0.78, 0.86],
  lamp: [1.0, 0.86, 0.6],
  memory: [0.075, 0.095, 0.15],
};

/** The wick: health and light are one number. */
export const WICK = {
  start: 100,
  minRadius: 2.1,
  maxRadius: 8.4,
  /** Wick lost per second by burning, before the floor's own rate is added. */
  burn: 0.22,
  /** Wick gained per second while standing in a lit brazier's light. */
  hearth: 3.5,
  brazierGift: 22,
  /** A brazier put out by a Snuffer or the Lamplighter gives this much when lit again. */
  relitGift: 8,
};

export const PLAYER_SPEED = 4.6;
export const PLAYER_RADIUS = 0.3;
export const INVENTORY_SLOTS = 8;
export const CHARM_SLOTS = 2;

/** The eight floors: name, how fast the wick burns there, how dark it is, and who lives there. */
export const FLOORS = [
  { name: 'The Upper Drifts', seal: 3, tint: null, puddles: 0.05, burn: 0.0, ambient: 0.05, rooms: 10, monsters: { moth: 6, crab: 3 } },
  { name: 'The Brine Galleries', seal: 3, tint: '#cfe4e2', puddles: 0.06, burn: 0.04, ambient: 0.045, rooms: 11, monsters: { moth: 6, crab: 4, saltbound: 3 } },
  { name: 'The Hush Seam', seal: 4, tint: '#cdc6e4', puddles: 0.04, burn: 0.07, ambient: 0.035, rooms: 11, monsters: { moth: 5, crab: 3, saltbound: 4, hush: 2, gloam: 2 } },
  { name: 'The Drowned Stope', seal: 4, tint: '#bcd6dc', puddles: 0.14, burn: 0.08, ambient: 0.035, rooms: 11, monsters: { moth: 4, crab: 5, hermit: 2, saltbound: 3, hush: 2, gloam: 1 } },
  { name: 'The Tallow Chapel', seal: 4, tint: '#f2e2c0', puddles: 0.02, burn: 0.1, ambient: 0.03, rooms: 12, monsters: { moth: 6, cindermoth: 3, crab: 2, saltbound: 5, hush: 3, snuffer: 2 } },
  { name: 'The Ember Vein', seal: 4, tint: '#f0c4a4', puddles: 0.01, burn: 0.13, ambient: 0.028, rooms: 12, monsters: { moth: 3, cindermoth: 3, crab: 3, saltbound: 4, foreman: 2, hush: 3, snuffer: 2 } },
  { name: 'The Pale Cistern', seal: 5, tint: '#dcd8cc', puddles: 0.09, burn: 0.15, ambient: 0.022, rooms: 12, monsters: { moth: 3, cindermoth: 3, crab: 2, hermit: 2, saltbound: 3, foreman: 2, hush: 4, gloam: 4, snuffer: 2 } },
  { name: "The Lamplighter's Well", seal: 0, tint: '#ecc9b4', puddles: 0.03, burn: 0.18, ambient: 0.02, rooms: 9, monsters: { moth: 2, cindermoth: 2, saltbound: 2, foreman: 2, hush: 2, gloam: 2, lamplighter: 1 } },
];

/** How far down floor `depth` is, from 0 (the top) to 4 (the well): monsters' toughness and the harm they do grow with it. */
export function depthStep(depth) {
  return ((depth - 1) * 4) / (FLOORS.length - 1);
}

export const BEST_KEY = 'wick.best-floor';
