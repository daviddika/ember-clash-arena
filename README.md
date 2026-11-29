# Ember Clash — Twin Flame Arena

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/daviddika/ember-clash-arena/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/daviddika/ember-clash-arena/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game that runs in a desktop browser from
static files — no build step, no network, no libraries. Four original
fighters, three procedural stages, four modes, and a real fighting-game
core: frame data, hitstop, blocking, throws, combos, super meter, and
best-of-3 rounds with a 60-second timer.

## The fighters

| Fighter | Style | In one line |
|---|---|---|
| **KARA** — the Ember Brawler | Balanced | Steady pressure, then all fire at once. |
| **VOLT** — the Storm Duelist | Rushdown | Fast, short reach, never in one place twice. |
| **BRAM** — the Stone Golem | Grappler | Slow, huge, armoured — every hit hurts. |
| **MIRA** — the Frost Dancer | Zoner | Longest reach, fastest fireball, keeps you out. |

Each fighter has 8 distinct moves — jab, heavy, sweep, uppercut,
projectile, super, throw, jumping attack — with different startup, active
frames, recovery, reach and damage. Sweeps beat a standing block (crouch
to block them), jump attacks are overheads (they beat a crouch block),
throws are unblockable (they beat a block), jabs beat throws, and
uppercuts beat jumps. Two fireballs that meet in mid-air clash and cancel.

## Modes

- **Versus 2P** — two players, one keyboard.
- **VS CPU** — Easy, Normal or Hard.
- **Arcade Ladder** — Volt, then Kara, then Bram, each harder than the last.
- **Training** — a dummy (stand / block / jump / walk / crouch), a live
  frame-data table, infinite-HP toggle (T), position reset (R).

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Node 22 or later. No dependencies, no build, no network requests: every
file the game loads lives under `game/`.

## Controls

| | P1 | P2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block (hold) | S — crouch-block; or hold Away to stand-block | ↓ — crouch-block; or hold Away |
| Dash | Double-tap A or D | Double-tap ← or → |
| Jab | F | J |
| Heavy | G | K |
| Sweep | H | L |
| Uppercut | R | U |
| Bolt (projectile) | T | I |
| Super (full meter) | Y | O |
| Throw | E | P |

Esc pauses · M mutes music and sound · menus are clickable with the mouse.

Inputs are buffered for 8 frames, so a button pressed a few frames early
still comes out. Hits freeze the action (hitstop), shake the screen and
throw sparks; a KO plays in slow motion before the next round.

## Stages

- **Ember Forge** — furnace glow, drifting embers, hanging chains.
- **Storm Rooftop** — rain, lightning, a city skyline at night.
- **Frost Garden** — falling snow, bare trees, a frozen fountain.

All backgrounds are drawn procedurally on the canvas; all sound is
synthesized live with WebAudio (a per-stage music loop plus hit, block,
jump, KO and super effects). There are no image or audio files.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`). Screenshots are deterministic `?shot=`
presets — see `shots.json` and `game/src/shots.js`.

## License

MIT — see [LICENSE](LICENSE).
