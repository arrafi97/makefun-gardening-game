# KEBUN SENJA — Taman Empat Musim

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/arrafi97/makefun-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/arrafi97/makefun-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

Entry for the make.fun bounty **[Make the best gardening game](https://make.fun/bounty/best-gardening-game-20261201-2200)** — a complete original gardening game in static files, no network, played with keyboard and mouse in desktop Chrome.

## The game

Senja the gardener tends three beds through four seasons — **Semi, Kemarau, Hujan, Gugur** — 28 days in all. Plant six crops on their own schedules (fast cheap kangkung, slow dear labu), water the soil so it carries moisture between days, and harvest when the season pays extra. Rain waters for free; caterpillars eat your crops; wilted plants drink and stand back up. Reach **600 coins** before the season ends.

- **Beds with crops at several stages of growth** — seed, sprout, young, growing, ready to harvest, plus wilted and pest-eaten states, each crop drawn differently (tomat, wortel, cabai, jagung, labu, kangkung).
- **A watering can in hand** — Senja holds her can beside the beds, and pours it over thirsty plots.
- **Seed and harvest inventory** — six seed cards with price, days and stock, plus a harvest ledger counting every crop sold.
- **Season calendar on screen** — four seasons, seven day-dots each, the current day ringed in gold, with each season's bonus crops named.

## How to play

| Input | Action |
| --- | --- |
| `1–6` or click a seed card | Choose a seed |
| Click a bed | Plant / water / harvest with the selected tool |
| `W` | Watering can · `E` harvest · `F` fertiliser · `R` remove |
| `B` | Buy fertiliser (5 coins) |
| `Space` | Sleep — end the day, crops grow overnight |
| `P` pause · `M` mute · `Enter` start/continue · `R` restart at the end |

Water matters: a crop only grows overnight if its soil is wet enough, and dry soil wilts it after two nights. Each season rewards two crops with faster growth and +25% sale price — plant what the season rewards, not just what pays most.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. All art is drawn in code and all sounds are synthesised with WebAudio — no files are loaded over the network.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's vendored `buildDossier`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, taken with headless Chromium from the `?shot=` setups in `game/src/shots.js` (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).
