# Lantern Wardens

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261214-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/huydieu9296/best-turn-based-tactics-game-20261214-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261214-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/huydieu9296/best-turn-based-tactics-game-20261214-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261214-1600)

An original turn-based tactics game for the browser. Five wardens hold three
maps against an ash pack: a river ford, a ruined bell court and a shrine
guarded by a golem.

## Play

```sh
node serve.ts
# open http://localhost:8080/
```

Or serve the `game/` folder with any static file server. The game runs
offline from its own files, mouse and keyboard.

## How it plays

- Units act in speed order; the turn-order ribbon shows who is next.
- Click a blue tile to move, a red-ringed foe to attack. Hovering a foe
  previews exact damage and hit chance, cover included.
- Terrain matters: pinewood gives 25 cover, high ground boosts the archer,
  ruin walls and the river block movement, the bridge is the only crossing.
- Classes combine: the warden shields neighbours, the lancer charges for
  bonus damage, the ember mage splashes a tile and its neighbours, the
  cleric mends allies, the archer shoots at range 4.
- Three missions and three difficulties, enemy AI that hunts weak units,
  keeps its distance when ranged, and takes lethal shots when offered.
- Faint red tiles mark foe threat range. Melee defenders who survive
  counterattack at half damage, so open with arrows and fire.

Keys: `E` end turn, `G` guard, `R` restart, `1`–`3` missions, `H` help.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and `src/`
  split by job (`data.js`, `engine.js`, `ai.js`, `render.js`, `sound.js`,
  `main.js`). The engine is pure and DOM-free.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game in a browser.
- `tests/` — engine tests: `node tests/engine.test.mjs`.

Entered in the make.fun bounty
[best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261214-1600).

## License

MIT. See `LICENSE`.
