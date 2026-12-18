# Testing — Gilded Tide

## Logic self-check

```sh
node logic-test.mjs
```

Runs the game's own script headlessly (stub `module`, no DOM) and checks:

- offline guarantee: no `http(s)://`, `fetch`, XHR or WebSocket references
- card pool (12) and starter deck (15) integrity; three tides, rising HP
- opening hand of 5, stage-1 energy 3, first intent is an attack
- energy gate: unaffordable cards are refused without side effects
- attack math: Power and Vulnerable stacking (7 + 2, ×1.5 → 13)
- Perfect Block: full block takes 0 damage and scores +60
- unblocked heavy blow damage; discard reshuffle into the draw pile
- stage-clear screen + 8 HP recovery; energy grows 3 → 4 on tide 2
- defeat path at 0 HP
- a greedy bot plays a full seeded run and wins all three tides
- seeded shuffle determinism (same seed → same opening hand)
- every card cost fits the maximum energy cap

## Packaging check

```sh
node main.ts
```

Copies `game/` and `screenshots/` to `out/` (or `$MAKEFUN_OUTPUT_DIR`) and
writes `dossier.json` via the official kit `vendor/makefun-game.ts`.
Exit code 0 means the entry tree satisfies the dossier caps.

## Screenshots

`screenshots/` holds four real headless-Chrome renders of the game itself
(1280×720 PNG, each ≤ 256 KiB): title, mid-battle on tide 2 (both hands,
HP bars, intent, readable card values), victory, and defeat. Deterministic
demo states are selected with `?screen=title|battle|victory|defeat`.
The first screenshot by filename (`01-title.png`) is the cover.
