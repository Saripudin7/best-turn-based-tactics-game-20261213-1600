# Emberfall Tactics — Ashen Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Saripudin7/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Saripudin7/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop
browser from static files — entered in the
[make.fun best turn-based tactics game bounty](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

Lead the five heroes of the Ember Pact — Oath Knight, Thorn Archer, Cinder
Mage, Dawn Cleric and Veil Rogue — against the Cinder Host across two maps:
the Ashen Vale and the Sunken Causeway. Positioning matters: emberwood gives
+20 evade, cinder hills +15 hit, old ruins +2 guard, and the rogue's
Backstab doubles from behind. Every attack previews its hit chance, damage
and lethality before you commit, the turn-order bar shows who acts next,
inspecting a foe paints its whole threat zone, and the combat log explains
exactly why a shot missed.

## Play

Serve `game/` with any static HTTP server and open it in desktop Chrome:

```sh
npx serve game        # or: python3 -m http.server -d game
```

- **Mouse:** click a hero, blue tiles move, red-cornered tiles are attack
  range, pulsing foes are valid targets; hover a foe for the damage preview.
- **Keyboard:** Tab cycles heroes, 1–3 picks an ability, arrows + Enter move
  the cursor, Space ends the turn, Esc cancels.

## Layout

- `game/` — the game: `index.html`, `style.css`, and `src/` split by job
  (`data.js` units/maps, `board.js` movement ranges, `combat.js` previews
  and resolution, `ai.js` the Cinder Host brain, `render.js` canvas art,
  `input.js`, `audio.js` procedural sfx, `main.js` turn flow).
- `screenshots/` — real browser renders of the game.
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.

No build step, no network requests, no external assets — all art is drawn in
code and all sound is procedural WebAudio.

## License

MIT — see [LICENSE](LICENSE).
