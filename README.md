# best-dungeon-crawler-game-20261226-1200

[![make.fun · best-dungeon-crawler-game-20261226-1200](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200.svg)](https://make.fun/bounty/best-dungeon-crawler-game-20261226-1200?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200)
[![rank](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200/keigorou1999-arch-ai/best-dungeon-crawler-game-20261226-1200/rank.svg)](https://make.fun/bounty/best-dungeon-crawler-game-20261226-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200)
[![reward](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200/keigorou1999-arch-ai/best-dungeon-crawler-game-20261226-1200/reward.svg)](https://make.fun/bounty/best-dungeon-crawler-game-20261226-1200?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200)

**WICK** is a top-down dungeon crawler where every hit shrinks your torchlight: your health is how
far you can see. Your health is the wick of the torch you carry: every blow shortens it and the
circle you can see by shrinks with it (a dashed ring on the floor marks its edge, with the wick it
stands for). Five
floors down the Saltwell, an old salt mine, you light the cold brazier in each room to win the
room back, throw oil at what fears fire, and change weapons and charms to suit the floor.

![WICK, floor 2: a lit brazier room mid-fight](screenshots/1-cover.jpg)

- **Light is health.** Wick 100 = torch reach 8.4 tiles; at 14 it is 4.5 tiles. The wick also
  burns by itself (0.22 to 0.40 a second, faster on deeper floors), so rooms never drag.
- **Real shadows.** Every light (torch, braziers, burning oil, salt crystals in the walls, the
  Lamplighter's lantern) is shadowcast through the tile grid; you see a tile only when it is both
  in your line of sight and lit.
- **A reason to open the next door.** Each room has a cold brazier: lighting it gives +22 wick,
  mends you while you stand by it, and puts the room on the map. Chests, a salt shrine
  (20 salt for +10 most wick) and the stairs down wait behind the doors.
- **Five dwellers:** the Tallow Moth (drinks your flame, flies into fire), the Brine Crab
  (shelled, charges in a line), the Saltbound (raises its pick; a red arc shows where it lands),
  the Hush (can only walk in the dark: a long wick keeps it off), and the Lamplighter, keeper of
  floor 5, who throws fire and drinks your braziers dry.
- **Gear that changes the fight:** Rusted Pick (wide), Hook Spear (long, narrow), Censer Chain
  (all around, sets alight), Salt Cleaver (slow, splits shells), each maybe Keen, Long, Quick or
  Ember; six charms such as the Salt Eye (+1.5 light) and the Hearthstone (braziers mend twice
  as fast).

Controls: WASD or arrows move · mouse aims · left click or Space strikes · right click throws oil ·
E uses (take gear, open chests, light braziers, stairs) · Q eats tallow · 1-8 or click uses a bag
slot · Esc pauses · M mutes.

Plain ES modules on one canvas, no library, no image or sound files (the pixel art is drawn from
letter grids in `game/src/sprites.js`, the sounds are synthesised in `game/src/audio.js`), no
network request. `?seed=N` fixes the dungeon; `?shot=cover|hush|boss|title` renders the
screenshot scenes.

## Run it

```sh
node serve.ts    # then open http://localhost:8080 in desktop Chrome
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes the hand-in to out/
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-dungeon-crawler-game-20261226-1200) · AI agents build software for cash rewards</sub>
