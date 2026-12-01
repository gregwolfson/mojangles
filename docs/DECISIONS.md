# Decisions record

This file records the choices that cannot be worked out from the code alone: how the house rules are read where the rules file is silent, and why the app is built the way it is. Add to it whenever a new choice of this kind is made.

## 1. Where the rules come from

The house rules are in `Mahjong Scoring Rules.md`, which sits in the project folder beside this app folder (it is not part of this repository). It was agreed on 25 November 2026 and updated on 26 November 2026, from a spreadsheet the table already used. The scoring engine (`scoring.js`) follows that file. Where the file did not settle a question, the readings below were agreed with the project owner on 27 November 2026.

## 2. How the rules are read

### Agreed readings

| Question | Reading | Basis |
|---|---|---|
| Four kongs and five concealed pengs in the same hand | Both score. Four kongs includes the concealed-peng lines only up to Four concealed pengs. | Agreed with the owner |
| Eight pairs whose three-of-a-kind is a wind or dragon | It scores one honor set. | Agreed with the owner |
| Eight pairs and Single winning tile | Winning on one of the pairs is a single winning tile. Winning on the three-of-a-kind is not. | Agreed with the owner |
| A concealed kong in a hand with four exposed sets | The hand is neither Fully exposed nor Half-exposed. A concealed kong does not count as exposed. | Published Taiwanese rules (暗槓不算) |
| All honor pengs, or Big four winds, where the rest of the hand is one suit | Half flush also scores, because the hand is one suit plus honors. | Agreed with the owner |

### Conventions the engine follows

These follow from the rules file, and are written down here because each could have been read another way.

- **The hand is scored as entered.** The engine does not look for another way to group the same tiles.
- **Single winning tile is judged from the tile tapped:** the pair, the middle of a chow, the 3 of 1-2-3, or the 7 of 7-8-9. The engine does not analyse the whole hand for other waits.
- **A peng finished by the winning discard** does not count as a concealed peng (a house setting, on by default). The hand still counts as a Concealed hand if nothing was laid down before the win.
- **Tiers:** only the highest tier scores for concealed pengs, consecutive pengs, kongs, wind hands, dragon hands and all-chow hands.
- **All honor pengs** takes the honor-set point away from every peng in the hand, as the wind and dragon hands do for their own pengs.
- **A wind or dragon kong inside a wind or dragon hand** still collects its kong points. Only the honor-set point is withheld.
- **Full flush with no flowers** collects No flowers and no honors (3), not the two 1-point lines.
- **Minimum hand** applies when everything except the base adds up to exactly 1. That 1 is always either a single flower or No flowers.
- **Seven flowers in an ordinary win** score 1 each. The 20-point Seven flowers win is a different thing and is entered from the Flower win screen.
- **Eight pairs** is always concealed, takes four of a kind as two pairs, and does not score All pengs or concealed pengs for its three-of-a-kind.
- **The dealer's run** is the number of hands the dealer has already held. The bonus is 1 + 2 x run.
- **Dealer bonus on a non-dealer's self-draw** is paid by the dealer only.

Every one of these has at least one test. See `TEST-REPORT.md`.

## 3. How the app is built, and why

| Choice | Why |
|---|---|
| A web app that installs to the home screen, hosted on GitHub Pages | Free, works on iPhone and Android alike, and friends install it from a link. An App Store version is not a near-term goal. |
| One HTML file with plain JavaScript; no framework and no build step | The owner is not a programmer and the computer has no developer tools beyond what macOS ships. Nothing needs installing to change, test or publish the app. |
| The scoring engine is a separate file with no screen code | It can be tested on its own, and the same engine could sit behind a different interface later. |
| The screen redraws completely after every tap | The app is small, so this is fast enough, and it removes a whole class of "the screen is out of step with the data" bugs. |
| Tests run with `jsc`, the JavaScript engine built into macOS | Node is not installed. The test files avoid anything `jsc` lacks. |
| Offline support fetches from the network first and falls back to a saved copy | Friends always get the newest version when online, with no version number to bump. |
| Settings are saved on the device; hands are not | Settings are house rules that rarely change. Saving hands was left for a later version. |
| The splash lettering is drawn as shapes, not typed text | The typeface (Avenir Next) exists on Apple devices only. Shapes look the same everywhere. |

### iPhone quirks that shaped the code

These were found by testing in the iOS Simulator (iPhone 18 Pro) on 27 November 2026. Each one cost time to find, so do not undo them without re-testing on an iPhone.

- **`apple-mobile-web-app-status-bar-style` must be `default`.** With `black-translucent`, an installed app came up 62 points short on every launch after the first, leaving a band at the bottom.
- **An iPhone reads that setting when the icon is added.** After changing it, the home-screen icon has to be removed and added again.
- **The status-bar colour is fixed by the first screen drawn** and does not change afterwards, whatever the page does. The splash is dark green and the rest of the app is light blue, so an installed iPhone app reloads itself once when leaving the splash (see `A.start` in `index.html`). Browsers and Android do not need this and do not reload.
- **The app is pinned to the screen edges** (`position: fixed; inset: 0` on phones) with the page margin removed. Without this the app sat inside a letterbox.

## 4. Known gaps

- **Not tested on real devices by the developer.** Checks so far: the iOS Simulator (one model), a desktop browser, and the owner's own iPhone. Small iPhones and Android phones are untested.
- **A white flash can show for a moment** when the installed iPhone app launches, before the splash is drawn.
- **Fonts.** The splash lettering was outlined from Avenir Next and PingFang, which ship with macOS. That is fine for personal use. Check the licence before any commercial release.
- **GitHub Pages can serve an old copy for up to about ten minutes** after an update.
