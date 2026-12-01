# Mojangles

A score calculator for winning hands in Taiwanese (16-tile) mahjong, using one table's house rules. You enter the hand, say how it was won and who the dealer was, and the app shows the points, who pays what, and how the score adds up.

- **Live app:** https://gregwolfson.github.io/mojangles/
- **What it does, screen by screen:** [docs/FUNCTIONAL-DESCRIPTION.md](docs/FUNCTIONAL-DESCRIPTION.md)
- **Why it is built this way, and how the rules are read:** [docs/DECISIONS.md](docs/DECISIONS.md)
- **Test results:** [docs/TEST-REPORT.md](docs/TEST-REPORT.md)

It is a web app that installs to a phone's home screen. There is no server, no account and no build step: the files in this folder are the app.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole interface: styles, the splash artwork, and the code for every screen. |
| `scoring.js` | The scoring engine. Turns a described hand into scoring lines and payments. No screen code. |
| `sw.js` | Offline support (a service worker). Saves a copy of the app so it opens without a connection. |
| `manifest.webmanifest` | Tells a phone the app's name, icon and colours when it is added to the home screen. |
| `icons/` | The app icon in the sizes phones ask for. `icon.svg` is the original. |
| `tests/` | The tests. See [Testing](#testing). |
| `docs/` | The documents linked above. |
| `.nojekyll` | An empty file that tells GitHub Pages to serve the files as they are. |
| `CLAUDE.md` | Short standing instructions for an AI coding agent working in this folder. |

The house rules themselves are in `Mahjong Scoring Rules.md`, one folder up from this one, with the logo artwork, earlier prototypes and saved design versions. That outer folder is not part of this repository; its own `README.md` describes it.

## How the code is organised

### The scoring engine (`scoring.js`)

The engine exposes one object, `MojanglesScoring`:

| Name | What it does |
|---|---|
| `score(hand, settings)` | Scores a regular hand. |
| `scoreFlowerWin(hand, settings)` | Scores a seven- or eight-flower win. |
| `validate(hand)` | Lists what is wrong with a hand description. An empty list means it can be scored. |
| `LINES` | Every scoring line: its id, points, English name and Chinese name. |
| `DEFAULTS` | The house settings the engine uses when none are given. |

The shape of a hand description and of the result is documented at the top of `scoring.js`. To change a rule's points, edit `LINES`. To change how rules combine, edit the matching section of `score`, which follows the order of the point tables in the rules file.

### The interface (`index.html`)

The script at the bottom of the file is laid out in this order:

1. **Constants:** icons, tile names, the list of suits and set kinds, default settings.
2. **State:** one object, `S`, holds everything: the current screen, the sets entered, the winning tile, the dealer details, the settings and any open pop-up.
3. **Hand logic:** what can still be added to the hand (`canKind`, `canTiles`), and when it is complete.
4. **Scoring:** `score()` and `flowerScore()` hand `S` to the engine. The rule text shown when a line is tapped is in `RULE_TEXT`.
5. **Pieces:** small functions that draw a tile, the top bar and the hand.
6. **Screens:** one function per screen (`vPad`, `vWin`, `vDealer`, `vResult`, `vFlower`, `vFResult`, `vSettings`, `vTitle`). Each returns the screen as HTML text.
7. **Pop-ups:** the menu, dialogs, the sheet for a set, the rule sheet and the tour (`vOverlay`).
8. **Drawing and actions:** `render()` redraws the whole screen from `S`. Every button carries a `data-a` name; one click handler looks that name up in the actions table `A`, runs it to change `S`, and redraws.

So adding a button means giving it a `data-a` name and adding an action of that name to `A`. Adding a screen means writing a `v...` function, adding it to `VIEWS`, and adding it to the `next` and `back` actions.

All colours are named once at the top of the styles, under `:root`.

## Running the app on a computer

Open `index.html` in a browser. Everything works except offline support and installing, which need a web address. For those, serve the folder:

```bash
python3 -m http.server 8777 --bind 127.0.0.1
```

Then open http://localhost:8777/. An iPhone simulator on the same Mac can reach that address too.

## Testing

There are two sets of tests. Both compare the app with answers worked out by hand from the rules file.

| Set | What it checks | How to run it |
|---|---|---|
| Scoring tests (`tests/scoring-tests.js`) | The engine's points and payments, for 147 hands. Also checks that every scoring line is covered. | `./tests/run-tests.sh` |
| Screen checks (`tests/ui-tests.js`) | Hands entered by pressing the real buttons show the right result, and the screens refuse impossible input. 40 checks. | Serve the folder as above, then open http://localhost:8777/tests/ui-tests.html |

```bash
./tests/run-tests.sh
```

The script needs only macOS. It prints a one-line result and rewrites `docs/TEST-REPORT.md`. On another system, open `tests/scoring-tests.html` in a browser to see the same tests as a page.

The screen checks need a browser, so the script cannot run them. After running them, copy the short record at the bottom of the page into `tests/ui-results.json` and run the script again so the report shows the new run.

| File in `tests/` | What it is |
|---|---|
| `scoring-tests.js` | The scoring test cases and the code that runs them. The format is explained at the top of the file. |
| `scoring-tests.html` | Shows the scoring tests as a readable page. |
| `ui-tests.js` | The screen checks and the code that presses the app's buttons. |
| `ui-tests.html` | Runs the screen checks beside a live copy of the app. |
| `ui-results.json` | The record of the last screen-check run. |
| `report.js` | Writes `docs/TEST-REPORT.md`. |
| `cli.js` | Prints the one-line result in the terminal. |
| `run-tests.sh` | Runs the scoring tests and rewrites the report. |

**When a rule changes:** change the rules file first, then the expected answers in the tests, then the engine, and run the tests until they pass. Never copy the engine's output into a test as the expected answer.

## Publishing

The live app is this repository's `main` branch, served by GitHub Pages. Publishing is a commit and a push:

```bash
git add -A && git commit -m "Describe the change" && git push
```

The new version is live in about a minute, though GitHub can serve the old one for up to ten. Phones pick it up the next time the app is opened with a connection; there is no version number to change.

Run the tests before every push.

## Limits to know about

- The app scores the hand as entered. It does not suggest a better grouping of the same tiles.
- It scores one hand at a time and keeps no running totals.
- See "Known gaps" in [docs/DECISIONS.md](docs/DECISIONS.md) for what has not been tested.
