/*
 * Test cases for the Mojangles scoring engine (../scoring.js).
 *
 * WHERE THE EXPECTED ANSWERS COME FROM
 * Every expected answer here was worked out by hand from "Mahjong Scoring Rules.md" and the agreed
 * interpretations in docs/DECISIONS.md. None was copied from the engine's output. If the engine and a
 * test disagree, work out which one is wrong from the rules before changing either.
 *
 * HOW TO RUN
 *   ./tests/run-tests.sh            command line (macOS, nothing to install); also rewrites docs/TEST-REPORT.md
 *   tests/scoring-tests.html        the same tests as a readable page in any browser
 *
 * HAND SHORTHAND
 * Sets are separated by spaces. [ ] = exposed, no brackets = concealed. * follows the winning tile.
 *   234c = chow of characters, 777b = peng of bamboo, 5555d = kong of dots, 99c = pair, 中中中 = peng of red dragons.
 *   c = characters, d = dots, b = bamboo. Winds 東 南 西 北 (E S W N). Dragons 中 發 白 (red, green, white).
 *
 * CASE FORMAT
 * CASES:        [group, what it checks, hand, options, expected lines (not counting the base), expected payments, tags]
 * FLOWER_CASES: [what it checks, { count, dealer, run }, settings, expected lines (base included if any), expected payments, tags]
 * BAD_CASES:    [what is wrong, hand, options, tags]   (the engine must refuse these)
 *
 * Options:  self (self-draw; default is a discard win), f (flowers), spec (special wins),
 *           dealer ('winner' | 'discarder'; default is a dealer who neither wins nor pays), run (hands the dealer
 *           has already held), set (house settings that differ from the defaults).
 * Expected lines: { line id: points }. The ids are the keys of LINES in scoring.js. The match is exact:
 *           a line that is not listed must not score.
 * Payments: a number = what the single payer pays; [dealer pays, each of the other two pays];
 *           { each: n } = all three pay n.
 * Tags:     { not: [line ids] } marks a near miss: a hand that looks like it might earn those lines but must not.
 *           The tags feed the coverage table; the exact match above is what enforces them.
 *
 * COVERAGE RULE
 * coverage() checks that every scoring line has at least one test where it scores and at least one where it
 * is held back (either folded into a bigger line, or a tagged near miss). The run fails if any line lacks either.
 */
(function (root) {
  'use strict';
  const CASES = [
    ['Worked examples from the rules', 'Exposed all-pengs hand with a dragon peng and two flowers', '[222c] [555d] [888b] [中中中] 33*3d 99c', { f: 2 }, { flowers: 2, honors: 1, allpeng: 10 }, 16],
    ['Worked examples from the rules', 'Minimum hand against a dealer on a second hand', '[234c] [567d] [789b] [111d] 3*45c 東東', { f: 1, dealer: 'discarder', run: 1 }, { min: 5 }, 11],
    ['Worked examples from the rules', 'Concealed self-draw, no flowers or honors, three concealed pengs', '222c 555d 888b 3*45c 678d 99b', { self: true }, { cs: 3, nofh: 3, cp3: 5 }, [15, 14]],

    ['How the hand was won', 'Concealed hand on a discard', '234c 567d 789b 111d 3*45c 東東', { f: 2 }, { conc: 1, flowers: 2 }, 6, { not: ['halfflush', 'fullflush', 'smallchow'] }],
    ['How the hand was won', 'Concealed self-draw scores 3, not 1 + 1', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true }, { cs: 3, flowers: 2 }, [9, 8]],
    ['How the hand was won', 'Self-draw with an exposed set', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true }, { self: 1, flowers: 2 }, [7, 6], { not: ['cs', 'conc'] }],
    ['How the hand was won', 'A concealed kong does not break a concealed hand', '1111d 234c 567d 789b 3*45c 東東', { f: 1 }, { conc: 1, flowers: 1, ckong: 2 }, 7],
    ['How the hand was won', 'Half-exposed self-draw includes self-draw and single winning tile', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2, self: true }, { halfexp: 5, flowers: 2 }, [11, 10]],
    ['How the hand was won', 'Fully exposed includes single winning tile', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2 }, { fullexp: 15, flowers: 2 }, 20],
    ['How the hand was won', 'Four exposed sets and a concealed kong is not fully exposed', '[234c] [567d] [789b] [111d] 8888c 東*東', { f: 1 }, { single: 1, flowers: 1, ckong: 2 }, 7, { not: ['fullexp'] }],
    ['How the hand was won', 'Last draw and replacement tile add to self-draw', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true, spec: ['lastdraw', 'repl'] }, { self: 1, lastdraw: 1, repl: 1, flowers: 2 }, [9, 8]],
    ['How the hand was won', 'Last discard and robbing the kong', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, spec: ['lastdisc', 'rob'] }, { lastdisc: 1, rob: 1, flowers: 2 }, 7],
    ['How the hand was won', 'Concealed self-draw with a concealed kong', '1111d 234c 567d 789b 3*45c 東東', { f: 1, self: true }, { cs: 3, flowers: 1, ckong: 2 }, [10, 9]],
    ['How the hand was won', 'Win on the last draw, on its own', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true, spec: ['lastdraw'] }, { self: 1, lastdraw: 1, flowers: 2 }, [8, 7]],
    ['How the hand was won', 'Win on a replacement tile, on its own', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true, spec: ['repl'] }, { self: 1, repl: 1, flowers: 2 }, [8, 7]],
    ['How the hand was won', 'Win on the last discard, on its own', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, spec: ['lastdisc'] }, { lastdisc: 1, flowers: 2 }, 6],
    ['How the hand was won', 'Robbing the kong, on its own', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, spec: ['rob'] }, { rob: 1, flowers: 2 }, 6],
    ['How the hand was won', 'Replacement tile on a concealed hand: concealed self-draw plus 1', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, spec: ['repl'] }, { cs: 3, repl: 1, flowers: 2 }, [10, 9]],
    ['How the hand was won', 'Half-exposed self-draw on the last draw', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2, self: true, spec: ['lastdraw'] }, { halfexp: 5, lastdraw: 1, flowers: 2 }, [12, 11]],
    ['How the hand was won', 'Four exposed sets and one concealed set, self-drawn: not half-exposed', '[234c] [567d] [789b] [111d] 345c 東*東', { f: 2, self: true }, { self: 1, single: 1, flowers: 2 }, [8, 7], { not: ['halfexp'] }],
    ['How the hand was won', 'Fully exposed, discarded by a dealer on a second hand', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2, dealer: 'discarder', run: 1 }, { fullexp: 15, flowers: 2 }, 23],

    ['Single winning tile', 'Waiting on the pair', '[234c] 567d 789b 111d 345c 東*東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'Middle of a chow', '[234c] 567d 789b 111d 34*5c 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'Edge: the 3 of 1-2-3', '[234c] 567d 789b 111d 123*c 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'Edge: the 7 of 7-8-9', '[234c] 567d 111d 345c 7*89b 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'The 9 of 7-8-9 is a two-sided wait: no point', '[234c] 567d 111d 345c 789*b 東東', { f: 2 }, { flowers: 2 }, 5, { not: ['single'] }],
    ['Single winning tile', 'Finishing a peng is not a single winning tile', '[234c] 567d 789b 11*1d 345c 東東', { f: 2 }, { flowers: 2 }, 5, { not: ['single', 'cp2'] }],
    ['Single winning tile', 'The 1 of 1-2-3 is a two-sided wait: no point', '[234c] 567d 789b 111d 1*23c 東東', { f: 2 }, { flowers: 2 }, 5, { not: ['single'] }],
    ['Single winning tile', 'Single winning tile adds to concealed self-draw', '234c 567d 789b 111d 34*5c 東東', { f: 2, self: true }, { cs: 3, single: 1, flowers: 2 }, [10, 9]],

    ['Flowers and honors', 'No flowers alone is a minimum hand', '[234c] 567d 789b 111d 3*45c 東東', {}, { min: 5 }, 8, { not: ['flowers', 'nohonor', 'honors'] }],
    ['Flowers and honors', 'No honors, with a flower', '[234c] 567d 789b 111d 3*45c 99d', { f: 1 }, { flowers: 1, nohonor: 1 }, 5, { not: ['min'] }],
    ['Flowers and honors', 'No flowers and no honors scores 3, not 1 + 1', '[234c] 567d 789b 111d 3*45c 99d', {}, { nofh: 3 }, 6],
    ['Flowers and honors', 'Two honor pengs, 1 each', '[中中中] [東東東] 234c 567d 3*45c 99d', { f: 1 }, { flowers: 1, honors: 2 }, 6],
    ['Flowers and honors', 'An honor kong is one honor set plus the kong point', '[中中中中] 234c 567d 789b 3*45c 99d', { f: 1 }, { flowers: 1, honors: 1, ekong: 1 }, 6],
    ['Flowers and honors', 'Seven flowers in an ordinary win are 1 each', '[234c] 567d 789b 111d 3*45c 東東', { f: 7 }, { flowers: 7 }, 10, { not: ['f7', 'noflower'] }],
    ['Flowers and honors', 'Self-draw plus one flower is two points: not a minimum hand', '[234c] 567d 789b 111d 3*45c 東東', { f: 1, self: true }, { self: 1, flowers: 1 }, [6, 5], { not: ['min'] }],
    ['Flowers and honors', 'No flowers, with an honor set: two points, not a minimum hand', '[中中中] 234c 567d 789b 3*45c 99d', {}, { noflower: 1, honors: 1 }, 5, { not: ['min', 'nofh'] }],
    ['Flowers and honors', 'A concealed honor kong: honor set, kong points and a concealed peng', '中中中中 111d [234c] 567d 3*45b 99b', { f: 1 }, { flowers: 1, honors: 1, ckong: 2, cp2: 1 }, 8],
    ['Flowers and honors', 'Two exposed kongs, 1 each', '[1111d] [9999b] 234c 567d 3*45c 東東', { f: 1 }, { flowers: 1, ekong: 2 }, 6],
    ['Flowers and honors', 'Four identical tiles held without declaring a kong score no kong points', '111d 1*23d [234c] 567d 789b 東東', { f: 2 }, { flowers: 2 }, 5, { not: ['ckong', 'ekong'] }],

    ['Concealed pengs', 'Two concealed pengs', '111d 999b [234c] 567d 3*45c 東東', { f: 1 }, { flowers: 1, cp2: 1 }, 5],
    ['Concealed pengs', 'A peng finished by the winning discard counts as exposed', '111d 99*9b [234c] 567d 345c 東東', { f: 1 }, { min: 5 }, 8, { not: ['cp2'] }],
    ['Concealed pengs', 'The same hand with that house setting switched off', '111d 99*9b [234c] 567d 345c 東東', { f: 1, set: { pengExposed: false } }, { flowers: 1, cp2: 1 }, 5],
    ['Concealed pengs', 'A peng finished by self-draw stays concealed', '111d 99*9b [234c] 567d 345c 東東', { f: 1, self: true }, { self: 1, flowers: 1, cp2: 1 }, [7, 6]],
    ['Concealed pengs', 'Three concealed pengs, one of them a concealed kong', '111d 999b 5555c [234c] 3*45b 東東', { f: 1 }, { flowers: 1, ckong: 2, cp3: 5 }, 11],
    ['Concealed pengs', 'Four concealed pengs with a chow', '111d 999b 555c 777c 3*45b 東東', { f: 1, self: true }, { cs: 3, flowers: 1, cp4: 15 }, [23, 22]],
    ['Concealed pengs', 'Four concealed pengs add to All pengs', '111d 999b 555c 777c [333b] 東*東', { f: 1 }, { single: 1, flowers: 1, cp4: 15, allpeng: 10 }, 30],
    ['Concealed pengs', 'Five concealed pengs includes All pengs', '111d 999b 555c 777c 333b 東*東', { f: 1, self: true }, { cs: 3, single: 1, flowers: 1, cp5: 40 }, [49, 48]],
    ['Concealed pengs', 'Five concealed sets won on a discard into a peng: only four count', '111d 999b 555c 777c 33*3b 東東', { f: 1 }, { conc: 1, flowers: 1, cp4: 15, allpeng: 10 }, 30, { not: ['cp5'] }],
    ['Concealed pengs', 'Three concealed pengs, no kongs', '111d 999b 555c [234c] 3*45b 東東', { f: 1 }, { flowers: 1, cp3: 5 }, 9],
    ['Concealed pengs', 'Three concealed sets won on a discard into a peng: only two count', '111d 999b 55*5c [234c] 345b 東東', { f: 1 }, { flowers: 1, cp2: 1 }, 5, { not: ['cp3'] }],
    ['Concealed pengs', 'Five concealed pengs won on a discard into the pair', '111d 999b 555c 777c 333b 東*東', { f: 1 }, { conc: 1, single: 1, flowers: 1, cp5: 40 }, 46],
    ['Concealed pengs', 'Setting off: five concealed pengs won on a discard into a peng', '111d 999b 555c 777c 33*3b 東東', { f: 1, set: { pengExposed: false } }, { conc: 1, flowers: 1, cp5: 40 }, 45],
    ['Concealed pengs', 'An exposed kong is not a concealed peng', '[1111d] 999b 555c [234c] 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 1, cp2: 1 }, 6, { not: ['cp3'] }],

    ['Kongs', 'Four kongs, per-kong points still add', '[1111d] [9999b] [5555c] 7777c 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 3, ckong: 2, kong4: 30 }, 39],
    ['Kongs', 'Four kongs includes the concealed-peng line', '[1111d] [9999b] 5555c 7777c 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 2, ckong: 4, kong4: 30 }, 40],
    ['Kongs', 'Four kongs and a peng also collect All pengs', '[1111d] [9999b] [5555c] [7777c] 33*3b 東東', { f: 1 }, { flowers: 1, ekong: 4, kong4: 30, allpeng: 10 }, 48, { not: ['kong5'] }],
    ['Kongs', 'Five exposed kongs, won on the pair by discard', '[1111d] [9999b] [5555c] [7777c] [3333b] 東*東', { f: 1 }, { fullexp: 15, flowers: 1, ekong: 5, kong5: 50 }, 74],
    ['Kongs', 'Five concealed kongs includes Five concealed pengs and All pengs', '1111d 9999b 5555c 7777c 3333b 東*東', { self: true }, { cs: 3, single: 1, noflower: 1, ckong: 10, kong5: 50 }, [69, 68]],
    ['Kongs', 'Four concealed kongs with a chow: Four concealed pengs is included', '1111d 9999b 5555c 7777c 3*45b 東東', { f: 1 }, { conc: 1, flowers: 1, ckong: 8, kong4: 30 }, 43],
    ['Kongs', 'Four concealed kongs and a concealed peng: Four kongs and Five concealed pengs both score', '1111d 9999b 5555c 7777c 333b 東*東', { f: 1, self: true }, { cs: 3, single: 1, flowers: 1, ckong: 8, cp5: 40, kong4: 30 }, [87, 86]],
    ['Kongs', 'Five kongs, three exposed and two concealed', '[1111d] [9999b] [5555c] 7777c 3333b 東*東', { f: 1 }, { single: 1, flowers: 1, ekong: 3, ckong: 4, kong5: 50 }, 62],
    ['Kongs', 'Three kongs score only their per-kong points', '[1111d] [9999b] 5555c 234c 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 2, ckong: 2 }, 8, { not: ['kong4'] }],

    ['Chow hands', 'Small all-chow with flowers and an honor pair', '[234c] 567d 789b 123b 3*45c 東東', { f: 2 }, { flowers: 2, smallchow: 3 }, 8, { not: ['bigchow'] }],
    ['Chow hands', 'Small all-chow, no flowers, honor pair', '[234c] 567d 789b 123b 3*45c 東東', {}, { noflower: 1, smallchow: 3 }, 7],
    ['Chow hands', 'Small all-chow, a flower, no honors', '[234c] 567d 789b 123b 3*45c 99d', { f: 1 }, { flowers: 1, nohonor: 1, smallchow: 3 }, 8],
    ['Chow hands', 'Big all-chow includes No flowers and no honors', '[234c] 567d 789b 123b 3*45c 99d', {}, { bigchow: 10 }, 13],
    ['Chow hands', 'Big all-chow, concealed and self-drawn', '234c 567d 789b 123b 3*45c 99d', { self: true }, { cs: 3, bigchow: 10 }, [17, 16]],
    ['Chow hands', 'Small all-chow, concealed and self-drawn, with a flower', '234c 567d 789b 123b 3*45c 99d', { f: 1, self: true }, { cs: 3, flowers: 1, nohonor: 1, smallchow: 3 }, [12, 11], { not: ['bigchow'] }],

    ['Peng and pair hands', 'All pengs', '[222c] [555d] [888b] [111d] 33*3d 99c', { f: 1 }, { flowers: 1, nohonor: 1, allpeng: 10 }, 15],
    ['Peng and pair hands', 'Three matching pengs', '[222c] [222d] 222b 567d 3*45c 東東', { f: 1 }, { flowers: 1, match3: 5 }, 9, { not: ['allpeng', 'consec3'] }],
    ['Peng and pair hands', 'Three consecutive pengs', '[222c] [333c] [444c] 567d 3*45b 東東', { f: 1 }, { flowers: 1, consec3: 5 }, 9],
    ['Peng and pair hands', 'Four consecutive pengs: only the highest tier', '[222c] [333c] [444c] [555c] 3*45b 東東', { f: 1 }, { flowers: 1, consec4: 20 }, 24, { not: ['consec3', 'consec5', 'allpeng'] }],
    ['Peng and pair hands', 'Five consecutive pengs with All pengs', '[222c] [333c] [444c] [555c] 66*6c 99d', { f: 1 }, { flowers: 1, nohonor: 1, consec5: 50, allpeng: 10 }, 65, { not: ['consec3', 'consec4', 'fullflush'] }],
    ['Peng and pair hands', 'Five consecutive pengs in a full flush', '[222c] [333c] [444c] [555c] 66*6c 99c', { f: 1 }, { flowers: 1, nohonor: 1, consec5: 50, allpeng: 10, fullflush: 50 }, 115],
    ['Peng and pair hands', 'Eight pairs, won on a pair by discard', '22*c 55c 33d 88d 66b 南南 發發 999b', { f: 1 }, { conc: 1, single: 1, flowers: 1, pairs8: 20 }, 26],
    ['Peng and pair hands', 'Eight pairs, self-drawn into the three-of-a-kind', '22c 55c 33d 88d 66b 南南 發發 99*9b', { self: true }, { cs: 3, noflower: 1, pairs8: 20 }, [28, 27], { not: ['single', 'allpeng', 'cp2'] }],
    ['Peng and pair hands', 'Eight pairs with an honor three-of-a-kind', '22c 55c 33d 88d 66b 南南 99b 發發*發', { f: 1 }, { conc: 1, flowers: 1, honors: 1, pairs8: 20 }, 26],
    ['Peng and pair hands', 'Eight pairs in a full flush, four of a kind as two pairs', '11c 11c 22c 33c 44c 55c 66c 77*7c', { self: true }, { cs: 3, nofh: 3, pairs8: 20, fullflush: 50 }, [80, 79]],
    ['Peng and pair hands', 'Three matching pengs, one of them a kong', '[2222c] [222d] 222b 567d 3*45c 東東', { f: 1 }, { flowers: 1, ekong: 1, match3: 5 }, 10],
    ['Peng and pair hands', 'Matching and consecutive pengs together, with All pengs', '[222c] [222d] [222b] [333c] 44*4c 99d', { f: 1 }, { flowers: 1, nohonor: 1, match3: 5, consec3: 5, allpeng: 10 }, 25],
    ['Peng and pair hands', 'Pengs of 2, 3 and 5 in one suit are not consecutive', '[222c] [333c] [555c] 567d 3*45b 東東', { f: 2 }, { flowers: 2 }, 5, { not: ['consec3', 'allpeng'] }],
    ['Peng and pair hands', 'Consecutive numbers in different suits score nothing', '[222c] [333d] [444b] 567d 3*45b 東東', { f: 2 }, { flowers: 2 }, 5, { not: ['consec3', 'match3'] }],
    ['Peng and pair hands', 'Consecutive pengs with a kong in the run', '[222c] [3333c] [444c] 567d 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 1, consec3: 5 }, 10],
    ['Peng and pair hands', 'All pengs with kongs mixed in', '[222c] [5555d] 8888b [111d] 33*3d 99c', { f: 1 }, { flowers: 1, nohonor: 1, ekong: 1, ckong: 2, allpeng: 10 }, 18],
    ['Peng and pair hands', 'Eight pairs, self-drawn into a pair', '22*c 55c 33d 88d 66b 南南 發發 999b', { f: 1, self: true }, { cs: 3, single: 1, flowers: 1, pairs8: 20 }, [29, 28]],
    ['Peng and pair hands', 'Eight pairs in a half flush', '11c 22c 33c 44c 55c 南南 發發 77*7c', { f: 1 }, { conc: 1, flowers: 1, pairs8: 20, halfflush: 10 }, 35],
    ['Peng and pair hands', 'Eight pairs, the dealer wins on a discard on a second hand', '22*c 55c 33d 88d 66b 南南 發發 999b', { f: 1, dealer: 'winner', run: 1 }, { conc: 1, single: 1, flowers: 1, pairs8: 20 }, 29],

    ['One-suit hands', 'Half flush', '[234c] 567c 789c [中中中] 3*45c 東東', { f: 1 }, { flowers: 1, honors: 1, halfflush: 10 }, 15, { not: ['fullflush'] }],
    ['One-suit hands', 'Full flush also collects No honors', '[234c] 567c 789c [111c] 3*45c 99c', { f: 1 }, { flowers: 1, nohonor: 1, fullflush: 50 }, 55],
    ['One-suit hands', 'Full flush big all-chow, concealed', '234c 567c 789c 123c 3*45c 99c', {}, { conc: 1, bigchow: 10, fullflush: 50 }, 64],
    ['One-suit hands', 'Half flush with only an honor pair', '[234c] 567c 789c [111c] 3*45c 東東', { f: 1 }, { flowers: 1, halfflush: 10 }, 14],
    ['One-suit hands', 'Full flush with no flowers collects No flowers and no honors', '[234c] 567c 789c [111c] 3*45c 99c', {}, { nofh: 3, fullflush: 50 }, 56],

    ['Wind and dragon hands', 'Three wind pengs do not collect honor-set points', '[東東東] [南南南] [西西西] 567d 3*45c 99b', { f: 1 }, { flowers: 1, wind3: 15 }, 19],
    ['Wind and dragon hands', 'A dragon peng beside three wind pengs still scores its point', '[東東東] [南南南] [西西西] [中中中] 3*45c 99b', { f: 1 }, { flowers: 1, honors: 1, wind3: 15 }, 20, { not: ['allhonor', 'smallwinds'] }],
    ['Wind and dragon hands', 'Small four winds', '[東東東] [南南南] [西西西] 567d 3*45c 北北', { f: 1 }, { flowers: 1, smallwinds: 40 }, 44, { not: ['bigwinds'] }],
    ['Wind and dragon hands', 'Big four winds (one suit plus honors is also a half flush)', '[東東東] [南南南] [西西西] [北北北] 3*45c 99c', { f: 1 }, { flowers: 1, bigwinds: 50, halfflush: 10 }, 64],
    ['Wind and dragon hands', 'Two dragon pengs without the dragon pair are plain honor sets', '[中中中] [發發發] 567d 234b 3*45c 99b', { f: 1 }, { flowers: 1, honors: 2 }, 6, { not: ['smalldragons'] }],
    ['Wind and dragon hands', 'Small three dragons', '[中中中] [發發發] 567d 234b 3*45c 白白', { f: 1 }, { flowers: 1, smalldragons: 20 }, 24, { not: ['bigdragons'] }],
    ['Wind and dragon hands', 'Big three dragons', '[中中中] [發發發] [白白白] 567d 3*45c 99b', { f: 1 }, { flowers: 1, bigdragons: 40 }, 44],
    ['Wind and dragon hands', 'All honor pengs with big three dragons; All pengs is included', '[東東東] [南南南] [中中中] [發發發] 白白*白 西西', { f: 1 }, { flowers: 1, bigdragons: 40, allhonor: 20 }, 64],
    ['Wind and dragon hands', 'All honor pengs with three winds and small three dragons', '[東東東] [南南南] [西西西] [中中中] 發發*發 白白', { f: 1 }, { flowers: 1, wind3: 15, smalldragons: 20, allhonor: 20 }, 59],
    ['Wind and dragon hands', 'Two wind pengs and a wind pair are plain honor sets', '[東東東] [南南南] 567d 234b 3*45c 西西', { f: 1 }, { flowers: 1, honors: 2 }, 6, { not: ['wind3', 'smallwinds'] }],
    ['Wind and dragon hands', 'Small four winds beside a dragon peng, in a half flush', '[東東東] [南南南] [西西西] [中中中] 3*45c 北北', { f: 1 }, { flowers: 1, honors: 1, halfflush: 10, smallwinds: 40 }, 55],
    ['Wind and dragon hands', 'Big four winds with a dragon peng: All honor pengs too, and a half flush from the pair', '[東東東] [南南南] [西西西] [北北北] 中中*中 99c', { f: 1 }, { flowers: 1, halfflush: 10, bigwinds: 50, allhonor: 20 }, 84],
    ['Wind and dragon hands', 'Three wind pengs and two dragon pengs: All honor pengs, no honor-set points', '[東東東] [南南南] [西西西] [中中中] 發發*發 99c', { f: 1 }, { flowers: 1, halfflush: 10, wind3: 15, allhonor: 20 }, 49, { not: ['honors', 'smalldragons'] }],
    ['Wind and dragon hands', 'A wind kong inside a wind hand keeps its kong point', '[東東東東] [南南南] [西西西] 567d 3*45c 99b', { f: 1 }, { flowers: 1, ekong: 1, wind3: 15 }, 20, { not: ['honors'] }],
    ['Wind and dragon hands', 'Small three dragons beside a wind peng', '[中中中] [發發發] [東東東] 234b 3*45c 白白', { f: 1 }, { flowers: 1, honors: 1, smalldragons: 20 }, 25],
    ['Wind and dragon hands', 'Big three dragons in a half flush', '[中中中] [發發發] [白白白] 567c 3*45c 99c', { f: 1 }, { flowers: 1, halfflush: 10, bigdragons: 40 }, 54],

    ['Dealer bonus and who pays', 'Non-dealer wins on a non-dealer\'s discard: no bonus', '234c 567d 789b 111d 3*45c 東東', { f: 2 }, { conc: 1, flowers: 2 }, 6],
    ['Dealer bonus and who pays', 'Dealer wins on a discard, first hand: +1', '234c 567d 789b 111d 3*45c 東東', { f: 2, dealer: 'winner' }, { conc: 1, flowers: 2 }, 7],
    ['Dealer bonus and who pays', 'Dealer discards, third hand in a row: +5', '234c 567d 789b 111d 3*45c 東東', { f: 2, dealer: 'discarder', run: 2 }, { conc: 1, flowers: 2 }, 11],
    ['Dealer bonus and who pays', 'Dealer self-draws, third hand in a row: all three pay +5', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, dealer: 'winner', run: 2 }, { cs: 3, flowers: 2 }, { each: 13 }],
    ['Dealer bonus and who pays', 'Non-dealer self-draws, dealer on a second hand: only the dealer pays +3', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, run: 1 }, { cs: 3, flowers: 2 }, [11, 8]],
    ['Dealer bonus and who pays', 'Dealer self-draws on a first hand: all three pay +1', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, dealer: 'winner' }, { cs: 3, flowers: 2 }, { each: 9 }],
    ['Dealer bonus and who pays', 'Non-dealer self-draws, dealer on a fourth hand: only the dealer pays +7', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, run: 3 }, { cs: 3, flowers: 2 }, [15, 8]],
    ['Dealer bonus and who pays', 'Dealer wins on a discard, fourth hand in a row: +7', '234c 567d 789b 111d 3*45c 東東', { f: 2, dealer: 'winner', run: 3 }, { conc: 1, flowers: 2 }, 13],
    ['Dealer bonus and who pays', 'The dealer\'s run is ignored when the dealer neither wins nor pays', '234c 567d 789b 111d 3*45c 東東', { f: 2, run: 4 }, { conc: 1, flowers: 2 }, 6],

    ['House settings', 'Base changed to 5', '234c 567d 789b 111d 3*45c 東東', { f: 2, set: { base: 5 } }, { conc: 1, flowers: 2 }, 8],
    ['House settings', 'Base changed to 0', '234c 567d 789b 111d 3*45c 東東', { f: 2, set: { base: 0 } }, { conc: 1, flowers: 2 }, 3],
    ['House settings', 'Minimum hand with the base at 5', '[234c] 567d 789b 111d 3*45c 東東', { set: { base: 5 } }, { min: 5 }, 10],
  ];

  /* Flower wins: [what it checks, { count, dealer, run }, settings, expected lines, expected payments] */
  const FLOWER_CASES = [
    ['Seven flowers: 20 from the holder of the eighth', { count: 7 }, {}, { f7: 20 }, 20, { not: ['base', 'flowers', 'f8'] }],
    ['Eight flowers: 40 from each player', { count: 8 }, {}, { f8: 40 }, { each: 40 }],
    ['Seven flowers ignores the dealer by default', { count: 7, dealer: 'winner', run: 3 }, {}, { f7: 20 }, 20],
    ['Seven flowers with the base switched on', { count: 7 }, { flowerBase: true }, { base: 3, f7: 20 }, 23],
    ['Seven flowers with the dealer bonus switched on, dealer wins on a second hand', { count: 7, dealer: 'winner', run: 1 }, { flowerDealer: true }, { f7: 20 }, 23],
    ['Eight flowers with the dealer bonus switched on, a non-dealer wins', { count: 8, dealer: 'other', run: 0 }, { flowerDealer: true }, { f8: 40 }, [41, 40]],
    ['Seven flowers, dealer bonus on, the eighth-flower holder is the dealer on a third hand', { count: 7, dealer: 'payer', run: 2 }, { flowerDealer: true }, { f7: 20 }, 25],
    ['Seven flowers, dealer bonus on, but the dealer is not involved', { count: 7, dealer: 'other', run: 2 }, { flowerDealer: true }, { f7: 20 }, 20],
    ['Eight flowers, dealer bonus on, the dealer wins on a first hand', { count: 8, dealer: 'winner' }, { flowerDealer: true }, { f8: 40 }, { each: 41 }],
    ['Eight flowers with the base switched on', { count: 8 }, { flowerBase: true }, { base: 3, f8: 40 }, { each: 43 }],
    ['Both settings on: seven flowers, the dealer wins on a first hand', { count: 7, dealer: 'winner' }, { flowerBase: true, flowerDealer: true }, { base: 3, f7: 20 }, 24],
  ];

  /* Hands the engine should refuse: [what is wrong, hand, options] */
  const BAD_CASES = [
    ['Only four sets', '234c 567d 789b 3*45c 東東', {}],
    ['Five of the same tile', '111d 11*1d 234c 567d 789b 東東', {}],
    ['Winning tile inside an exposed set', '[23*4c] 567d 789b 111d 345c 東東', {}],
    ['Winning tile inside a kong', '555*5d 234c 567d 789b 345c 東東', {}],
    ['No winning tile chosen', '234c 567d 789b 111d 345c 東東', {}],
    ['A self-draw special on a discard win', '234c 567d 789b 111d 3*45c 東東', { spec: ['lastdraw', 'repl'] }, { not: ['lastdraw', 'repl'] }],
    ['A discard special on a self-draw win', '234c 567d 789b 111d 3*45c 東東', { self: true, spec: ['rob', 'lastdisc'] }, { not: ['rob', 'lastdisc'] }],
    ['Six sets', '234c 567d 789b 111d 3*45c 678b 東東', {}],
    ['Two pairs with five sets', '234c 567d 789b 111d 3*45c 東東 南南', {}],
    ['A chow made of honors', '東南西 567d 789b 111d 3*45c 99b', {}],
    ['A chow with a gap', '246c 567d 789b 111d 3*45c 東東', {}],
    ['A chow that runs past 9', '891c 567d 789b 111d 3*45c 東東', {}],
    ['Nine flowers', '234c 567d 789b 111d 3*45c 東東', { f: 9 }],
    ['Eight pairs with a kong in place of the three-of-a-kind', '22*c 55c 33d 88d 66b 南南 發發 9999b', {}, { not: ['pairs8'] }],
  ];

  /* Turn the shorthand into the hand description the engine takes. */
  function parse(str) {
    const sets = []; let win = null;
    str.trim().split(/\s+/).forEach((tok, si) => {
      const conc = tok[0] !== '[';
      const chars = [...tok.replace(/[\[\]]/g, '')];
      const suit = /[cdb]/.test(chars[chars.length - 1]) ? chars.pop() : '';
      const tiles = [];
      chars.forEach(ch => { if (ch === '*') win = { s: si, t: tiles.length - 1 }; else tiles.push(ch + suit); });
      const kind = tiles.length === 2 ? 'pair' : tiles.length === 4 ? 'kong' : tiles[0] === tiles[1] ? 'peng' : 'chow';
      sets.push({ kind, conc, tiles });
    });
    return { sets, win };
  }
  const build = (str, o) => Object.assign(parse(str), { how: o.self ? 'self' : 'discard', flowers: o.f || 0, spec: o.spec || [], dealer: o.dealer || 'other', run: o.run || 0 });

  function payText(p) { return p.map(x => `${x.count > 1 ? x.count + ' x ' : ''}${x.amount} (${x.who})`).join(' + '); }
  function payOk(p, want) {
    if (typeof want === 'number') return p.length === 1 && p[0].count === 1 && p[0].amount === want;
    if (Array.isArray(want)) return p.length === 2 && p[0].who === 'dealer' && p[0].amount === want[0] && p[1].count === 2 && p[1].amount === want[1];
    return p.length === 1 && p[0].count === 3 && p[0].amount === want.each;
  }
  /* Exact match: the engine must score every expected line with the expected points, and nothing else. */
  function linesOk(r, want, base) {
    const got = {}; r.lines.forEach(l => got[l.id] = l.points);
    const w = Object.assign(base == null ? {} : { base }, want);
    return Object.keys(w).length === Object.keys(got).length && Object.keys(w).every(k => got[k] === w[k]);
  }
  /* Checks that hold for every scored hand, whatever it is: the sums are consistent. */
  function sumsOk(r) {
    return r.total === r.lines.reduce((a, l) => a + l.points, 0) && r.collects === r.payments.reduce((a, p) => a + p.amount * p.count, 0);
  }

  /* Runs every case. Each result: { n (test number), group, name, hand, opts, want, pay, not, r (engine output), pass, bad }. */
  function run() {
    const E = root.MojanglesScoring, out = [];
    CASES.forEach(([group, name, str, o, want, pay, tags]) => {
      const r = E.score(build(str, o), o.set);
      const base = o.set && o.set.base != null ? o.set.base : 3;
      const pass = r.ok && linesOk(r, want, base) && payOk(r.payments, pay) && sumsOk(r);
      out.push({ group, name, hand: str, opts: o, want: Object.assign({ base }, want), pay, not: (tags && tags.not) || [], r, pass });
    });
    FLOWER_CASES.forEach(([name, h, set, want, pay, tags]) => {
      const r = E.scoreFlowerWin(h, set);
      out.push({ group: 'Flower wins', name, hand: h.count + ' flowers', opts: Object.assign({ set }, h), want, pay, not: (tags && tags.not) || [], r, pass: r.ok && linesOk(r, want) && payOk(r.payments, pay) && sumsOk(r) });
    });
    BAD_CASES.forEach(([name, str, o, tags]) => {
      const r = E.score(build(str, o));
      out.push({ group: 'Hands that should be refused', name, hand: str, opts: o, not: (tags && tags.not) || [], r, pass: !r.ok, bad: true });
    });
    const r6 = E.scoreFlowerWin({ count: 6 });
    out.push({ group: 'Hands that should be refused', name: 'A flower win with six flowers', hand: '6 flowers', opts: { count: 6 }, not: ['f7', 'f8'], r: r6, pass: !r6.ok, bad: true });
    out.forEach((x, i) => x.n = i + 1);
    return out;
  }

  /*
   * For each scoring line: which tests score it, which show it folded into a bigger line, and which are near misses.
   * ok = it scores somewhere and is held back somewhere.
   */
  function coverage(results) {
    const L = root.MojanglesScoring.LINES;
    return Object.keys(L).map(id => {
      const scored = [], folded = [], near = [];
      results.forEach(x => {
        if (x.r.ok && x.r.lines.some(l => l.id === id)) scored.push(x.n);
        if (x.r.ok && x.r.included.some(l => l.id === id)) folded.push(x.n);
        if (x.not.includes(id)) near.push(x.n);
      });
      return { id, name: L[id][1], zh: L[id][2], points: L[id][0], scored, folded, near, ok: scored.length > 0 && folded.length + near.length > 0 };
    });
  }

  root.MojanglesTests = { run, coverage, parse, build, payText, CASES, FLOWER_CASES, BAD_CASES };
})(typeof globalThis !== 'undefined' ? globalThis : this);
