// The pixel art of WICK, drawn as 12x12 letter grids (one letter, one colour) and baked once into
// canvases: the wick-bearer, the ten kinds of Saltwell dwellers, every item and the props.
import { PIXEL } from './config.js';

const COLORS = {
  k: '#15110e', h: '#3b4652', s: '#d9a77c', c: '#7a4630', C: '#4f2c1e',
  g: '#c99a3e', G: '#8a6a2a', f: '#ffd27a', F: '#ff8a3d', w: '#fff4d6',
  d: '#7a5434', D: '#4e3420', b: '#e6dcc4', B: '#a89c86', r: '#a8552f',
  t: '#5f9a94', T: '#3b6662', x: '#ece6d6', O: '#a9c7c9', m: '#e9dcae',
  M: '#b49c6a', e: '#e04a2a', v: '#cfc8ff', n: '#0c0b12', N: '#1d1a2a',
  y: '#efe0b0', Y: '#c8b07a', i: '#8c9096', I: '#50545a', o: '#c07a30',
};

const ART = {
  player: [
    '....kkkk....', '...khhhhk...', '..khhhhhhk.f', '..khsssshkfw',
    '..khkskskkF.', '...ksssskd..', '..kcccccckd.', '.kcCcccccsd.',
    '.kcCcgccck..', '.kcCccccck..', '..kcCkkCck..', '..kkk..kkk..',
  ],
  moth: [
    '............', '.mm......mm.', 'mMmm....mmMm', 'mMMmm..mmMMm',
    'mMmMmkkmMmMm', '.mmMmkkmMmm.', '..mmkeekmm..', '.mMmkkkkmMm.',
    'mMMmmkkmmMMm', 'mMmm.kk.mmMm', '.mm......mm.', '............',
  ],
  crab: [
    '............', '.kk......kk.', 'kttk....kttk', 'kTtk.kk.kTtk',
    '.kkkxxxxkkk.', '..kxxtxtxk..', '.kxttxtxttk.', 'kttetttteTtk',
    'kTttttttttTk', '.kTTTTTTTTk.', 'k.k.k..k.k.k', '............',
  ],
  saltbound: [
    '.....rrrrr..', '..kkkr.d..r.', '.kbbbk.d....', '.kekek.d....',
    '.kbbbk.d....', '..kBk..d....', '.kxbbbbd....', 'kbxbBbkd....',
    'kbkbbbk.....', '..kBBk......', '.kb.kb......', '.kk..kk.....',
  ],
  hush: [
    '....nnnn....', '..nnNNNNnn..', '.nNNNNNNNNn.', '.nNvvNNvvNn.',
    'nNNvwNNvwNNn', 'nNNNNNNNNNNn', 'nNNNnnnnNNNn', '.nNNNNNNNNn.',
    '.nNnNNNNnNn.', '..n.nNNn.n..', '.n...nn...n.', '............',
  ],
  // The floor-8 keeper is drawn on a larger 16x18 grid: a hooded keeper in a wax-dripped robe,
  // a pale mask with ember eyes, and a hooked pole with its lantern held out to the side.
  lamplighter: [
    '..........dddd..', '..........d..d..', '..........d.gggg', '....kkkk..d.gwfg',
    '...kCCCCk.d.gffg', '..kCcccCCkd.gFfg', '..kCkbbkCkd.gggg', '..kCbFbFbkd..G..',
    '..kCkbbbkCd.....', '.kCCckbkcCdk....', '.kCccccccbbk....', 'kCcxcccccc.Ck...',
    'kCcxcgccccccCk..', 'kCcxcccccccCck..', 'kCcxcgcccccCCk..', 'kCcxccccccccCk..',
    'kCCxxxxxxxxxCCk.', 'kkkkkkkkkkkkkkk.',
  ],
  cindermoth: [
    '............', '.FF......FF.', 'FoFF....FFoF', 'FooFF..FFooF',
    'FoFoFkkFoFoF', '.FFoFkkFoFF.', '..FFkffkFF..', '.FoFkkkkFoF.',
    'FooFFkkFFooF', 'FoFF.kk.FFoF', '.FF......FF.', '............',
  ],
  hermit: [
    '............', '....xxxx....', '..xxOxxOxx..', '.xOxxOxxxOx.',
    '.xxOxxxxOxx.', 'kBBBBBBBBBBk', 'kTtkettetkTk', '.kttttttttk.',
    'kTtttttttttk', '.kTTTTTTTTk.', 'k.k.k..k.k.k', '............',
  ],
  foreman: [
    '..gggg.iii..', '.gGfGg.iIi..', '.kbbbk..d...', '.kekek..d...',
    '.kbbbk..d...', '..kBk...d...', '.kxxbbbbd...', 'kbxbBbbkd...',
    'kbkbbbbk....', 'kbkBBBBk....', '.kb..kb.....', '.kk..kk.....',
  ],
  gloam: [
    '............', '............', '.....hh.....', '...hhNNhh...',
    '..hNNNNNNh..', '.hNNwNNwNNh.', '.hNNvNNvNNh.', '.hNNNNNNNNh.',
    '..hNNhhNNh..', '..h.hNNh.h..', '.h...hh...h.', '............',
  ],
  snuffer: [
    '.......III..', '......IiiI..', '......IiiI..', '...kkk.Id...',
    '..kIIIk.d...', '.kIeIeIkd...', '.kIIIIIkd...', '.kiIIIikd...',
    'kiiIIIiikd..', 'kiIiiiIik...', '.kIk.kIk....', '.kk...kk....',
  ],
  salt: [
    '............', '............', '.....x......', '....xOx.....',
    '..x.xOx.x...', '.xOxxOxxOx..', '.xOxxxxxOx..', '..xxxxxxx...',
    '..BBBBBBB...', '............', '............', '............',
  ],
  tallow: [
    '............', '............', '.....k......', '.....F......',
    '...kkkkkk...', '..kyyyyyyk..', '..kyYyyyyk..', '..kyyyyYyk..',
    '..kYyyyyYk..', '..kYYYYYYk..', '...kkkkkk...', '............',
  ],
  oil: [
    '............', '.....dd.....', '.....DD.....', '....kOOk....',
    '....kOOk....', '...kOOOOk...', '..kOooooOk..', '..kooooook..',
    '..koofoook..', '..kooooook..', '...kkkkkk...', '............',
  ],
  pick: [
    '............', '...iiiiii...', '..iIIdiIIi..', '.i...d...i..',
    '.....d......', '.....d......', '......d.....', '......d.....',
    '.......d....', '.......d....', '........D...', '............',
  ],
  spear: [
    '..........ii', '.........iIi', '........iIi.', '.......dIi..',
    '......d.i...', '.....d......', '....d.......', '...d........',
    '..d.........', '.D..........', 'D...........', '............',
  ],
  censer: [
    '..i.........', '...i........', '....i.......', '.....i......',
    '......i.....', '.......ggg..', '......gfFfg.', '......gFwFg.',
    '......gfFfg.', '.......ggg..', '........k...', '............',
  ],
  cleaver: [
    '............', '...xxxxxx...', '..xOOOOOOx..', '..xOxxxxOx..',
    '..xOOOOOOx..', '..xxxxxxxx..', '.......dd...', '.......dd...',
    '.......dd...', '.......DD...', '............', '............',
  ],
  maul: [
    '............', '..kkkkkkk...', '.kIiiiiiIk..', '.kiIIIIIik..',
    '.kIiiiiiIk..', '..kkkdkkk...', '.....d......', '.....d......',
    '.....d......', '.....d......', '.....D......', '............',
  ],
  knives: [
    '............', '..x......x..', '..xi....ix..', '..xi....ix..',
    '...xi..ix...', '...xi..ix...', '....kddk....', '....dkkd....',
    '...dD..Dd...', '..dD....Dd..', '..k......k..', '............',
  ],
  whetstone: [
    '............', '............', '............', '...kkkkkkk..',
    '..kiIiIiIik.', '.kIiIiIiIik.', '.kiIiIiIik..', '.kkkkkkkk...',
    '........x...', '.......x....', '............', '............',
  ],
  bellows: [
    '............', '.....i......', '.....i......', '....kdk.....',
    '...kdddk....', '..kdDdDdk...', '..kddddDk...', '..kdDdDdk...',
    '...kdddk....', '....kgk.....', '....k.k.....', '............',
  ],
  saltcrown: [
    '............', '............', '..x..x..x...', '..xx.xx.xx..',
    '..xOxxOxxOx.', '..xxxxxxxxx.', '..gGgGgGgGg.', '..gggggggggk',
    '...kkkkkkkk.', '............', '............', '............',
  ],
  leechwax: [
    '............', '.....F......', '.....k......', '....kyyk....',
    '...kyYyyk...', '...kyyeyk...', '...kyeeyk...', '...kYyyYk...',
    '....kyyk....', '.....kk.....', '............', '............',
  ],
  glasswick: [
    '............', '.....F......', '.....w......', '....OkO.....',
    '...O.k.O....', '...O.k.O....', '...O.k.O....', '...OOOOO....',
    '....ggg.....', '...ggggg....', '............', '............',
  ],
  mothwing: [
    '............', '..mm....mm..', '.mMMm..mMMm.', '.mMmMggMmMm.',
    '..mmgFFgmm..', '..mmgFFgmm..', '.mMmMggMmMm.', '.mMMm..mMMm.',
    '..mm....mm..', '............', '............', '............',
  ],
  boots: [
    '............', '............', '...kkk......', '...kdDk.....',
    '...kdDk.....', '...kddDk....', '...kddDDkk..', '..kdddddDDk.',
    '..kiiiiiiik.', '............', '............', '............',
  ],
  salteye: [
    '............', '............', '............', '....xxxx....',
    '..xxOOOOxx..', '.xOOtkktOOx.', '.xOOtkktOOx.', '..xxOOOOxx..',
    '....xxxx....', '............', '............', '............',
  ],
  hearthstone: [
    '............', '............', '....kkkk....', '...kIIIIk...',
    '..kIiFFiIk..', '..kiFwwFik..', '..kiFwwFik..', '..kIiFFiIk..',
    '...kIIIIk...', '....kkkk....', '............', '............',
  ],
  emberring: [
    '............', '............', '....gggg....', '...gG..Gg...',
    '..gG....Gg..', '..g..FF..g..', '..g.FwwF.g..', '..gG.FF.Gg..',
    '...gG..Gg...', '....gggg....', '............', '............',
  ],
  bones: [
    '............', '............', '............', '..b.....b...',
    '...bBBBBb...', '..b.....b...', '............', '.....bb.....',
    '....bkkb....', '....bbbb....', '............', '............',
  ],
  rubble: [
    '............', '............', '............', '............',
    '......IiI...', '..Ii.IiiiI..', '.IiiI.IIII..', '.IIII.......',
    '........Ii..', '...Ii..IiiI.', '...II..IIII.', '............',
  ],
  chest: [
    '............', '............', '..kkkkkkkk..', '.kdDdDdDdDk.',
    '.kddddddddk.', '.kggggggggk.', '.kdddggdddk.', '.kDDDgkDDDk.',
    '.kddddddddk.', '.kDDDDDDDDk.', '..kkkkkkkk..', '............',
  ],
  chestOpen: [
    '............', '..kkkkkkkk..', '.kDDDDDDDDk.', '.kkkkkkkkkk.',
    '.knnnnnnnnk.', '.kggggggggk.', '.kdddggdddk.', '.kDDDgkDDDk.',
    '.kddddddddk.', '.kDDDDDDDDk.', '..kkkkkkkk..', '............',
  ],
  shrine: [
    '....xxxx....', '...xOOOOx...', '..xxxxxxxx..', '...kxxxxk...',
    '....xOOx....', '....xxxx....', '....xOxx....', '....xxOx....',
    '....xxxx....', '...BBBBBB...', '..BBBBBBBB..', '............',
  ],
  brazier: [
    '............', '............', '............', '............',
    '............', '.kkkkkkkkkk.', '.kiIIIIIIik.', '..kiIIIIik..',
    '...kkiikk...', '....kIIk....', '...kkIIkk...', '..kkkkkkkk..',
  ],
};

function bake(rows, scale, solid = null) {
  const canvas = document.createElement('canvas');
  const cols = Math.max(12, ...rows.map((row) => row.length));
  const lines = Math.max(12, rows.length);
  canvas.width = cols * scale;
  canvas.height = lines * scale;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < lines; y += 1) {
    const row = rows[y] ?? '';
    for (let x = 0; x < cols; x += 1) {
      const ch = row[x] ?? '.';
      if (ch === '.') continue;
      ctx.fillStyle = solid ?? COLORS[ch] ?? '#ff00ff';
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

/** Every sprite baked at the map scale, plus a white copy of each for the flash when it is hit. */
export function bakeSprites() {
  const sprites = {};
  for (const [name, rows] of Object.entries(ART)) {
    const scale = name === 'lamplighter' ? PIXEL + 3 : PIXEL;
    sprites[name] = bake(rows, scale);
    sprites[`${name}:flash`] = bake(rows, scale, '#fff6e6');
    sprites[`${name}:icon`] = bake(rows, name === 'lamplighter' ? 2 : 3);
  }
  return sprites;
}

/** The sprite name an item is drawn with. */
export function itemSprite(item) {
  if (item.kind === 'weapon' || item.kind === 'charm') return item.base;
  return item.kind;
}
