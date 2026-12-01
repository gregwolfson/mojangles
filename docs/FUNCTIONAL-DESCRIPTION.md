# Mojangles: what the app does, screen by screen

This describes the app as built on 1 December 2026. It says what each screen shows and what the user can do there. It does not describe colours or layout; the look of each agreed version is kept in the `design history` folder beside the app folder.

The original design brief, written before the app was built, is a separate document and is now out of date.

## The flow

A normal hand runs through four screens in order: **Build the hand**, **The win**, **The dealer**, **Result**. A title screen comes first. A flower win (seven or eight flowers) skips from Build the hand to its own short screen and then to a result. Settings open from any screen.

```
Title -> Build the hand -> The win -> The dealer -> Result -> New hand (back to Build the hand)
              |
              +-> Flower win -> Result
```

## On every screen

- **Back** steps one screen left without losing anything.
- **The "i" button** starts a short tour that spotlights each part of the current screen in turn.
- **The "..." menu** holds Reset hand and Settings. On Build the hand it also holds Flower win.
- **Reset hand** clears the hand and asks for one confirming tap first.
- **Impossible choices are greyed out.** The app does not let the user enter a hand that cannot exist.
- **Scoring terms appear in English with the Chinese name alongside.** Everything else is English.
- **Nothing to sign in to.** The app works offline once it has been opened online. It remembers settings on the device. It does not save hands.

## Title screen

Shows the Mojangles emblem and name on dark green. Tapping anywhere moves to Build the hand.

## Screen 1: Build the hand

The user enters the hand one set at a time.

**Shows**

- **The hand so far.** Each set appears as tiles. Shaded sets are concealed, unshaded sets are exposed, and a dashed set is chosen but not yet added. The tiles shrink to fit as the hand grows.
- **Concealed or Exposed.** A two-sided button. It starts on Concealed and stays on the last choice.
- **The kind of set.** Four buttons: pair, chow, peng, kong. The choice stays selected for the next set.
- **The suit.** Five buttons: characters (C), dots (D), bamboo (B), winds (W), dragons (Dr).
- **The tile.** 1 to 9 for a suit, the four winds, or the three dragons. For a chow the user taps its lowest number, and each button shows the run it gives.
- **The main button.** Add puts the dashed set into the hand. It reads Replace while a set is being changed, and Continue once the hand is complete.

**The user can**

- Choose a kind, a suit and a tile, then press Add. Tapping the chosen tile again, or the dashed set, cancels it.
- Tap a set in the hand to open its sheet: change the tile, make a peng a kong or a kong a peng, switch it between concealed and exposed, or remove it.
- Open the menu for Flower win, Reset hand or Settings.
- Press Continue when the hand is complete.

**Rules the screen enforces**

| Situation | What the pad does |
|---|---|
| Chow | 8 and 9 are greyed out as starting tiles. Winds and dragons are greyed out. |
| Pair | Always concealed. The Concealed or Exposed button is greyed out. |
| Tile used up | A tile is greyed out when choosing it would need a fifth copy, counting every set in the hand. |
| Regular hand | Complete at five sets and one pair. A kind of set that no longer fits is greyed out. |
| Eight pairs | Seven pairs and one peng. Entering a second pair switches the pad to this hand, and chow and kong are greyed out. The heading reads "Build the hand · eight pairs" when it is complete. |
| Complete hand | The pad is locked and dimmed. Sets can still be tapped to change them. |

A set finished by the winning tile is entered as concealed. The next screen records which tile won.

## Screen 2: The win

**Shows**

- **The whole hand**, with a prompt to tap the winning tile. Exposed sets and kongs are faded because the winning tile cannot be in them.
- **A status line** naming the winning tile and what it did: finished the pair, the middle of a chow, the edge of a chow, finished a chow, or finished a peng.
- **Discard or Self-draw.** Starts on Discard.
- **Flowers.** 0 to 7, starting at 0.
- **Special wins**, each an on/off button. A discard win offers Last discard of the hand and Robbed a kong. A self-draw offers Last tile of the wall and After a kong or flower.

**The user can**

- Tap one tile as the winning tile. It turns gold.
- Switch between discard and self-draw. Switching clears any special wins that were on.
- Set the flowers and turn on any special win.
- Press Continue once a winning tile is chosen.

**What the app works out by itself**

- The single-winning-tile point, from the tile tapped.
- Concealed hand, concealed self-draw, half-exposed self-draw and fully exposed, from the sets and how the hand was won.
- Whether a peng finished by the winning discard counts as exposed (a house setting).

Changing any set after this screen clears the winning tile, so it has to be tapped again.

## Screen 3: The dealer

**Shows**

- **Who was the dealer?** For a discard win: the winner, the discarder, or someone else. For a self-draw: the winner, or another player. Starts on someone else.
- **The dealer's run.** A counter of the hands this dealer has already held, starting at 0, with the bonus it gives beside it: +1, then +3, +5 and so on. It is greyed out when the dealer neither wins nor pays.
- **A last check:** the hand, how it was won, the flowers, any special wins and the dealer bonus.
- **Score.**

## Screen 4: Result

**Shows, from the top**

1. **The payment in large type**, with who pays it.
   - Discard: one number, paid by the discarder.
   - Self-draw by the dealer: one number, paid by each of the three players.
   - Self-draw by a non-dealer: two numbers side by side. The dealer pays the first; the other two players each pay the second.
2. **Three small boxes:** the hand's points before the dealer bonus, the dealer bonus, and, for a self-draw, what the winner gets in total.
3. **How it adds up:** one row per scoring line, with its English name, Chinese name and points. The base for winning is the first row. The rows add up to the hand's points.
4. **"N lines did not count"**, where it applies. Tapping it lists each line that was folded into a bigger one, with the reason.
5. **New hand**, which clears the hand and returns to Build the hand.

Numbers are followed by "pts", or "pt" for a single point.

**The user can**

- Tap a scoring row to read its rule.
- Go back to change anything; nothing is lost.
- Start a new hand.

A setting swaps the top of this screen so that the hand's points lead and the payment follows.

## Flower win

Reached from the menu on Build the hand. Seven or eight flowers end the hand on their own, so no sets are entered.

**Shows**

- Two choices: Seven flowers (20) and Eight flowers (40).
- A note that the value is flat: no per-flower points, no base and no dealer bonus, unless the settings add them.
- The dealer question and the dealer's run, only when the setting "Flower wins add the dealer bonus" is on.
- Score, which goes to a result screen laid out like Screen 4.

Seven flowers is paid only by the player holding the eighth flower. Eight flowers is paid by all three players.

## Settings

| Setting | Choices | Starts at |
|---|---|---|
| Base for winning | Any whole number from 0 | 3 |
| Discard-finished peng is exposed | On or off | On |
| Flower wins add the base | On or off | Off |
| Flower wins add the dealer bonus | On or off | Off |
| Words on the pad buttons | On or off | Off |
| Result leads with the payout | On or off | On |

A change takes effect at once and is remembered the next time the app opens. "Restore house defaults" puts all six back.

## Not in this version

- A full editable point table, and switches for how lines stack.
- Running totals for a game of four players.
- Hints that the same tiles would score more if grouped differently. The app scores the hand as entered.
- Converting points to money.
- Saving or sharing scored hands.
- A full Chinese interface.
