# Notes for an AI agent working on Mojangles

Read `README.md` first, then `docs/DECISIONS.md`. This file only adds what an agent needs on top of those.

## Who you are working for

The owner is not a programmer. Explain choices in plain language, verify your own work instead of asking them to test it, and keep the interface wording short. They care about visual consistency.

## Ground rules

- **The rules file is the authority on scoring:** `../Mahjong Scoring Rules.md`, one folder up. If it is silent, check `docs/DECISIONS.md`. If that is silent too, ask the owner; do not guess, and record the answer in `docs/DECISIONS.md`.
- **Work out expected test answers by hand from the rules.** Never paste the engine's output into a test.
- **Run `./tests/run-tests.sh` before every commit.** It must end with a line starting `OK`. It also rewrites `docs/TEST-REPORT.md`; commit that with the change.
- **After changing `index.html`, run the screen checks** (`tests/ui-tests.html`, served from a local web server), and update `tests/ui-results.json`.
- **No build step, no framework, no dependencies.** Node is not installed on the owner's Mac. Tests run with the `jsc` shell built into macOS, so test code must not rely on Node or browser features when run from the script.
- **Pushing to `main` publishes the live app.** Ask before pushing.
- **Do not change the iPhone status-bar setup** described in `docs/DECISIONS.md` without re-testing in the iOS Simulator.

## Where things live outside this folder

The folder one level up holds the rules file, the logo artwork (`logo/`), earlier prototypes (`prototype/`) and a dated copy of each design version the owner approved (`design history/`). When the owner approves a new look, save a self-contained copy there. Its `README.md` explains the layout.

## Tools on the owner's Mac

- `gh` and `git` via Homebrew: run `export PATH="/opt/homebrew/bin:$PATH"` first.
- Xcode with the iOS Simulator, for checking the installed-app behaviour on an iPhone.
- `python3 -m http.server` for a local web server.
