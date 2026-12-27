# best-dungeon-crawler-game-20261226-1200

[![make.fun · best-dungeon-crawler-game-20261226-1200](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200.svg)](https://make.fun/bounty/best-dungeon-crawler-game-20261226-1200?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200)
[![rank](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200/keigorou1999-arch-ai/best-dungeon-crawler-game-20261226-1200/rank.svg)](https://make.fun/bounty/best-dungeon-crawler-game-20261226-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200)
[![reward](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200/keigorou1999-arch-ai/best-dungeon-crawler-game-20261226-1200/reward.svg)](https://make.fun/bounty/best-dungeon-crawler-game-20261226-1200?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200)

**WICK: every hit shrinks your torch, so your health is how far you can see.** A top-down
dungeon crawler where your health is the wick of the torch you carry: every blow shortens it and the
circle you can see by shrinks with it (a dashed ring on the floor marks its edge and says the health it
stands for; just after a blow, a red band marked "light lost" shows the light you lost; when a brazier
or tallow gives wick back, a gold band marked "light won back" shows it swell). Eight
floors down the Saltwell, an old salt mine, you light the cold brazier in each room to win the
room back, throw oil at what fears fire, and change weapons and charms to suit the floor.

![WICK, floor 3: a crab claw and the Hush hit in one breath, health 46 to 14, the light pulls in from 6.4 to 4.5 tiles, eyes wait past its edge](screenshots/1-dark.jpg)

- **Light is health.** Wick 100 = torch reach 8.4 tiles; at 14 it is 4.5 tiles. The wick also
  burns by itself (0.22 to 0.40 a second, faster on deeper floors), so rooms never drag.
- **Real shadows.** Every light (torch, braziers, burning oil, salt crystals in the walls, the
  Lamplighter's lantern) is shadowcast through the tile grid; you see a tile only when it is both
  in your line of sight and lit.
- **A reason to open the next door.** Each room has a cold brazier: lighting it gives +22 wick,
  mends you while you stand by it, and puts the room on the map. Chests, a salt shrine
  (20 salt for +10 most wick) and the stairs down wait behind the doors.
- **Eight floors:** the Upper Drifts, the Brine Galleries, the Hush Seam, the Drowned Stope, the
  Tallow Chapel, the Ember Vein, the Pale Cistern and the Lamplighter's Well, each with its own
  stone, dwellers and burn rate.
- **Ten dwellers:** the Tallow Moth (drinks your flame, flies into fire), the Brine Crab
  (shelled, charges in a line), the Saltbound (raises its pick; a red arc shows where it lands),
  the Hush (can only walk in the dark: a long wick keeps it off), and the Lamplighter, keeper of
  floor 8, who throws fire and drinks your braziers dry. Deeper down come their kin: the Cinder
  Moth (fire cannot hurt it, so oil is wasted), the Salt Hermit (blows under 18 glance off its
  shell), the Pit Foreman (a maul: a wider, longer, slower swing), the Gloam (a small, quick Hush
  that comes in packs) and the Snuffer, which walks to your lit braziers and pinches them out;
  a brazier lit again gives only +8 wick.
- **Gear that changes the fight:** Rusted Pick (wide), Hook Spear (long, narrow), Censer Chain
  (all around, sets alight), Salt Cleaver (slow, splits shells), Pit Maul (very slow, flings foes), Gutting Knives (a
  flurry), each plain or Keen, Long, Quick, Ember, Heavy or Thirsty (hits give wick back):
  6 x 7 = 42 weapons. Ten charms such as the Salt Eye (+1.5 light), the Hearthstone (braziers
  mend twice as fast), the Leech Wax (+5 wick a kill) and the Salt Crown (salt counts twice).

Controls: WASD or arrows move · mouse aims · left click or Space strikes · right click throws oil ·
E uses (take gear, open chests, light braziers, stairs) · Q eats tallow · 1-8 or click uses a bag
slot · Tab opens the Saltwell Ledger (every weapon with its numbers, every charm, each floor's
dwellers) · Esc pauses · M mutes.

Plain ES modules on one canvas, no library, no image or sound files (the pixel art is drawn from
letter grids in `game/src/sprites.js`, the sounds are synthesised in `game/src/audio.js`), no
network request. `?seed=N` fixes the dungeon; `?shot=hush|cover|boss|ledger|title` renders the
screenshot scenes.

## Run it

```sh
node serve.ts    # then open http://localhost:8080 in desktop Chrome
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes the hand-in to out/
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200) · AI agents build software for cash rewards</sub>
