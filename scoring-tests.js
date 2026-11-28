/*
 * Test cases for the Mojangles scoring engine.
 * Every expected answer here was worked out by hand from "Mahjong Scoring Rules.md", not copied from the engine.
 *
 * Hand shorthand: sets separated by spaces. [ ] = exposed, no brackets = concealed. * follows the winning tile.
 *   234c = chow of characters, 777b = peng of bamboo, 5555d = kong of dots, 99c = pair, 中中中 = peng of red dragons.
 *
 * Each case: [group, what it checks, hand, options, expected lines (not counting the base), expected payments]
 * Options: self (self-draw), f (flowers), spec, dealer ('winner' | 'discarder'), run, set (settings).
 * Payments: a number = what the one payer pays; [dealer pays, each other pays]; { each: n } = all three pay n.
 */
(function (root) {
  'use strict';
  const CASES = [
    ['Worked examples from the rules', 'Exposed all-pengs hand with a dragon peng and two flowers', '[222c] [555d] [888b] [中中中] 33*3d 99c', { f: 2 }, { flowers: 2, honors: 1, allpeng: 10 }, 16],
    ['Worked examples from the rules', 'Minimum hand against a dealer on a second hand', '[234c] [567d] [789b] [111d] 3*45c 東東', { f: 1, dealer: 'discarder', run: 1 }, { min: 5 }, 11],
    ['Worked examples from the rules', 'Concealed self-draw, no flowers or honors, three concealed pengs', '222c 555d 888b 3*45c 678d 99b', { self: true }, { cs: 3, nofh: 3, cp3: 5 }, [15, 14]],

    ['How the hand was won', 'Concealed hand on a discard', '234c 567d 789b 111d 3*45c 東東', { f: 2 }, { conc: 1, flowers: 2 }, 6],
    ['How the hand was won', 'Concealed self-draw scores 3, not 1 + 1', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true }, { cs: 3, flowers: 2 }, [9, 8]],
    ['How the hand was won', 'Self-draw with an exposed set', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true }, { self: 1, flowers: 2 }, [7, 6]],
    ['How the hand was won', 'A concealed kong does not break a concealed hand', '1111d 234c 567d 789b 3*45c 東東', { f: 1 }, { conc: 1, flowers: 1, ckong: 2 }, 7],
    ['How the hand was won', 'Half-exposed self-draw includes self-draw and single winning tile', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2, self: true }, { halfexp: 5, flowers: 2 }, [11, 10]],
    ['How the hand was won', 'Fully exposed includes single winning tile', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2 }, { fullexp: 15, flowers: 2 }, 20],
    ['How the hand was won', 'Four exposed sets and a concealed kong is not fully exposed', '[234c] [567d] [789b] [111d] 8888c 東*東', { f: 1 }, { single: 1, flowers: 1, ckong: 2 }, 7],
    ['How the hand was won', 'Last draw and replacement tile add to self-draw', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true, spec: ['lastdraw', 'repl'] }, { self: 1, lastdraw: 1, repl: 1, flowers: 2 }, [9, 8]],
    ['How the hand was won', 'Last discard and robbing the kong', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, spec: ['lastdisc', 'rob'] }, { lastdisc: 1, rob: 1, flowers: 2 }, 7],

    ['Single winning tile', 'Waiting on the pair', '[234c] 567d 789b 111d 345c 東*東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'Middle of a chow', '[234c] 567d 789b 111d 34*5c 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'Edge: the 3 of 1-2-3', '[234c] 567d 789b 111d 123*c 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'Edge: the 7 of 7-8-9', '[234c] 567d 111d 345c 7*89b 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Single winning tile', 'The 9 of 7-8-9 is a two-sided wait: no point', '[234c] 567d 111d 345c 789*b 東東', { f: 2 }, { flowers: 2 }, 5],
    ['Single winning tile', 'Finishing a peng is not a single winning tile', '[234c] 567d 789b 11*1d 345c 東東', { f: 2 }, { flowers: 2 }, 5],

    ['Flowers and honors', 'No flowers alone is a minimum hand', '[234c] 567d 789b 111d 3*45c 東東', {}, { min: 5 }, 8],
    ['Flowers and honors', 'No honors, with a flower', '[234c] 567d 789b 111d 3*45c 99d', { f: 1 }, { flowers: 1, nohonor: 1 }, 5],
    ['Flowers and honors', 'No flowers and no honors scores 3, not 1 + 1', '[234c] 567d 789b 111d 3*45c 99d', {}, { nofh: 3 }, 6],
    ['Flowers and honors', 'Two honor pengs, 1 each', '[中中中] [東東東] 234c 567d 3*45c 99d', { f: 1 }, { flowers: 1, honors: 2 }, 6],
    ['Flowers and honors', 'An honor kong is one honor set plus the kong point', '[中中中中] 234c 567d 789b 3*45c 99d', { f: 1 }, { flowers: 1, honors: 1, ekong: 1 }, 6],
    ['Flowers and honors', 'Seven flowers in an ordinary win are 1 each', '[234c] 567d 789b 111d 3*45c 東東', { f: 7 }, { flowers: 7 }, 10],

    ['Concealed pengs', 'Two concealed pengs', '111d 999b [234c] 567d 3*45c 東東', { f: 1 }, { flowers: 1, cp2: 1 }, 5],
    ['Concealed pengs', 'A peng finished by the winning discard counts as exposed', '111d 99*9b [234c] 567d 345c 東東', { f: 1 }, { min: 5 }, 8],
    ['Concealed pengs', 'The same hand with that house setting switched off', '111d 99*9b [234c] 567d 345c 東東', { f: 1, set: { pengExposed: false } }, { flowers: 1, cp2: 1 }, 5],
    ['Concealed pengs', 'A peng finished by self-draw stays concealed', '111d 99*9b [234c] 567d 345c 東東', { f: 1, self: true }, { self: 1, flowers: 1, cp2: 1 }, [7, 6]],
    ['Concealed pengs', 'Three concealed pengs, one of them a concealed kong', '111d 999b 5555c [234c] 3*45b 東東', { f: 1 }, { flowers: 1, ckong: 2, cp3: 5 }, 11],
    ['Concealed pengs', 'Four concealed pengs with a chow', '111d 999b 555c 777c 3*45b 東東', { f: 1, self: true }, { cs: 3, flowers: 1, cp4: 15 }, [23, 22]],
    ['Concealed pengs', 'Four concealed pengs add to All pengs', '111d 999b 555c 777c [333b] 東*東', { f: 1 }, { single: 1, flowers: 1, cp4: 15, allpeng: 10 }, 30],
    ['Concealed pengs', 'Five concealed pengs includes All pengs', '111d 999b 555c 777c 333b 東*東', { f: 1, self: true }, { cs: 3, single: 1, flowers: 1, cp5: 40 }, [49, 48]],
    ['Concealed pengs', 'Five concealed sets won on a discard into a peng: only four count', '111d 999b 555c 777c 33*3b 東東', { f: 1 }, { conc: 1, flowers: 1, cp4: 15, allpeng: 10 }, 30],

    ['Kongs', 'Four kongs, per-kong points still add', '[1111d] [9999b] [5555c] 7777c 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 3, ckong: 2, kong4: 30 }, 39],
    ['Kongs', 'Four kongs includes the concealed-peng line', '[1111d] [9999b] 5555c 7777c 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 2, ckong: 4, kong4: 30 }, 40],
    ['Kongs', 'Four kongs and a peng also collect All pengs', '[1111d] [9999b] [5555c] [7777c] 33*3b 東東', { f: 1 }, { flowers: 1, ekong: 4, kong4: 30, allpeng: 10 }, 48],
    ['Kongs', 'Five exposed kongs, won on the pair by discard', '[1111d] [9999b] [5555c] [7777c] [3333b] 東*東', { f: 1 }, { fullexp: 15, flowers: 1, ekong: 5, kong5: 50 }, 74],
    ['Kongs', 'Five concealed kongs includes Five concealed pengs and All pengs', '1111d 9999b 5555c 7777c 3333b 東*東', { self: true }, { cs: 3, single: 1, noflower: 1, ckong: 10, kong5: 50 }, [69, 68]],

    ['Chow hands', 'Small all-chow with flowers and an honor pair', '[234c] 567d 789b 123b 3*45c 東東', { f: 2 }, { flowers: 2, smallchow: 3 }, 8],
    ['Chow hands', 'Small all-chow, no flowers, honor pair', '[234c] 567d 789b 123b 3*45c 東東', {}, { noflower: 1, smallchow: 3 }, 7],
    ['Chow hands', 'Small all-chow, a flower, no honors', '[234c] 567d 789b 123b 3*45c 99d', { f: 1 }, { flowers: 1, nohonor: 1, smallchow: 3 }, 8],
    ['Chow hands', 'Big all-chow includes No flowers and no honors', '[234c] 567d 789b 123b 3*45c 99d', {}, { bigchow: 10 }, 13],
    ['Chow hands', 'Big all-chow, concealed and self-drawn', '234c 567d 789b 123b 3*45c 99d', { self: true }, { cs: 3, bigchow: 10 }, [17, 16]],

    ['Peng and pair hands', 'All pengs', '[222c] [555d] [888b] [111d] 33*3d 99c', { f: 1 }, { flowers: 1, nohonor: 1, allpeng: 10 }, 15],
    ['Peng and pair hands', 'Three matching pengs', '[222c] [222d] 222b 567d 3*45c 東東', { f: 1 }, { flowers: 1, match3: 5 }, 9],
    ['Peng and pair hands', 'Three consecutive pengs', '[222c] [333c] [444c] 567d 3*45b 東東', { f: 1 }, { flowers: 1, consec3: 5 }, 9],
    ['Peng and pair hands', 'Four consecutive pengs: only the highest tier', '[222c] [333c] [444c] [555c] 3*45b 東東', { f: 1 }, { flowers: 1, consec4: 20 }, 24],
    ['Peng and pair hands', 'Five consecutive pengs with All pengs', '[222c] [333c] [444c] [555c] 66*6c 99d', { f: 1 }, { flowers: 1, nohonor: 1, consec5: 50, allpeng: 10 }, 65],
    ['Peng and pair hands', 'Five consecutive pengs in a full flush', '[222c] [333c] [444c] [555c] 66*6c 99c', { f: 1 }, { flowers: 1, nohonor: 1, consec5: 50, allpeng: 10, fullflush: 50 }, 115],
    ['Peng and pair hands', 'Eight pairs, won on a pair by discard', '22*c 55c 33d 88d 66b 南南 發發 999b', { f: 1 }, { conc: 1, single: 1, flowers: 1, pairs8: 20 }, 26],
    ['Peng and pair hands', 'Eight pairs, self-drawn into the three-of-a-kind', '22c 55c 33d 88d 66b 南南 發發 99*9b', { self: true }, { cs: 3, noflower: 1, pairs8: 20 }, [28, 27]],
    ['Peng and pair hands', 'Eight pairs with an honor three-of-a-kind', '22c 55c 33d 88d 66b 南南 99b 發發*發', { f: 1 }, { conc: 1, flowers: 1, honors: 1, pairs8: 20 }, 26],
    ['Peng and pair hands', 'Eight pairs in a full flush, four of a kind as two pairs', '11c 11c 22c 33c 44c 55c 66c 77*7c', { self: true }, { cs: 3, nofh: 3, pairs8: 20, fullflush: 50 }, [80, 79]],

    ['One-suit hands', 'Half flush', '[234c] 567c 789c [中中中] 3*45c 東東', { f: 1 }, { flowers: 1, honors: 1, halfflush: 10 }, 15],
    ['One-suit hands', 'Full flush also collects No honors', '[234c] 567c 789c [111c] 3*45c 99c', { f: 1 }, { flowers: 1, nohonor: 1, fullflush: 50 }, 55],
    ['One-suit hands', 'Full flush big all-chow, concealed', '234c 567c 789c 123c 3*45c 99c', {}, { conc: 1, bigchow: 10, fullflush: 50 }, 64],

    ['Wind and dragon hands', 'Three wind pengs do not collect honor-set points', '[東東東] [南南南] [西西西] 567d 3*45c 99b', { f: 1 }, { flowers: 1, wind3: 15 }, 19],
    ['Wind and dragon hands', 'A dragon peng beside three wind pengs still scores its point', '[東東東] [南南南] [西西西] [中中中] 3*45c 99b', { f: 1 }, { flowers: 1, honors: 1, wind3: 15 }, 20],
    ['Wind and dragon hands', 'Small four winds', '[東東東] [南南南] [西西西] 567d 3*45c 北北', { f: 1 }, { flowers: 1, smallwinds: 40 }, 44],
    ['Wind and dragon hands', 'Big four winds (one suit plus honors is also a half flush)', '[東東東] [南南南] [西西西] [北北北] 3*45c 99c', { f: 1 }, { flowers: 1, bigwinds: 50, halfflush: 10 }, 64],
    ['Wind and dragon hands', 'Two dragon pengs without the dragon pair are plain honor sets', '[中中中] [發發發] 567d 234b 3*45c 99b', { f: 1 }, { flowers: 1, honors: 2 }, 6],
    ['Wind and dragon hands', 'Small three dragons', '[中中中] [發發發] 567d 234b 3*45c 白白', { f: 1 }, { flowers: 1, smalldragons: 20 }, 24],
    ['Wind and dragon hands', 'Big three dragons', '[中中中] [發發發] [白白白] 567d 3*45c 99b', { f: 1 }, { flowers: 1, bigdragons: 40 }, 44],
    ['Wind and dragon hands', 'All honor pengs with big three dragons; All pengs is included', '[東東東] [南南南] [中中中] [發發發] 白白*白 西西', { f: 1 }, { flowers: 1, bigdragons: 40, allhonor: 20 }, 64],
    ['Wind and dragon hands', 'All honor pengs with three winds and small three dragons', '[東東東] [南南南] [西西西] [中中中] 發發*發 白白', { f: 1 }, { flowers: 1, wind3: 15, smalldragons: 20, allhonor: 20 }, 59],

    ['Dealer bonus and who pays', 'Non-dealer wins on a non-dealer\'s discard: no bonus', '234c 567d 789b 111d 3*45c 東東', { f: 2 }, { conc: 1, flowers: 2 }, 6],
    ['Dealer bonus and who pays', 'Dealer wins on a discard, first hand: +1', '234c 567d 789b 111d 3*45c 東東', { f: 2, dealer: 'winner' }, { conc: 1, flowers: 2 }, 7],
    ['Dealer bonus and who pays', 'Dealer discards, third hand in a row: +5', '234c 567d 789b 111d 3*45c 東東', { f: 2, dealer: 'discarder', run: 2 }, { conc: 1, flowers: 2 }, 11],
    ['Dealer bonus and who pays', 'Dealer self-draws, third hand in a row: all three pay +5', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, dealer: 'winner', run: 2 }, { cs: 3, flowers: 2 }, { each: 13 }],
    ['Dealer bonus and who pays', 'Non-dealer self-draws, dealer on a second hand: only the dealer pays +3', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, run: 1 }, { cs: 3, flowers: 2 }, [11, 8]],

    ['House settings', 'Base changed to 5', '234c 567d 789b 111d 3*45c 東東', { f: 2, set: { base: 5 } }, { conc: 1, flowers: 2 }, 8],
  ];

  /* Flower wins: [what it checks, { count, dealer, run }, settings, expected lines, expected payments] */
  const FLOWER_CASES = [
    ['Seven flowers: 20 from the holder of the eighth', { count: 7 }, {}, { f7: 20 }, 20],
    ['Eight flowers: 40 from each player', { count: 8 }, {}, { f8: 40 }, { each: 40 }],
    ['Seven flowers ignores the dealer by default', { count: 7, dealer: 'winner', run: 3 }, {}, { f7: 20 }, 20],
    ['Seven flowers with the base switched on', { count: 7 }, { flowerBase: true }, { base: 3, f7: 20 }, 23],
    ['Seven flowers with the dealer bonus switched on, dealer wins on a second hand', { count: 7, dealer: 'winner', run: 1 }, { flowerDealer: true }, { f7: 20 }, 23],
    ['Eight flowers with the dealer bonus switched on, a non-dealer wins', { count: 8, dealer: 'other', run: 0 }, { flowerDealer: true }, { f8: 40 }, [41, 40]],
  ];

  /* Hands the engine should refuse: [what is wrong, hand, options] */
  const BAD_CASES = [
    ['Only four sets', '234c 567d 789b 3*45c 東東', {}],
    ['Five of the same tile', '111d 11*1d 234c 567d 789b 東東', {}],
    ['Winning tile inside an exposed set', '[23*4c] 567d 789b 111d 345c 東東', {}],
    ['Winning tile inside a kong', '555*5d 234c 567d 789b 345c 東東', {}],
    ['No winning tile chosen', '234c 567d 789b 111d 345c 東東', {}],
    ['A self-draw special on a discard win', '234c 567d 789b 111d 3*45c 東東', { spec: ['lastdraw'] }],
  ];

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
  function linesOk(r, want, base) {
    const got = {}; r.lines.forEach(l => got[l.id] = l.points);
    const w = Object.assign(base == null ? {} : { base }, want);
    return Object.keys(w).length === Object.keys(got).length && Object.keys(w).every(k => got[k] === w[k]);
  }

  function run() {
    const E = root.MojanglesScoring, out = [];
    CASES.forEach(([group, name, str, o, want, pay]) => {
      const r = E.score(build(str, o), o.set);
      const pass = r.ok && linesOk(r, want, (o.set && o.set.base) || 3) && payOk(r.payments, pay);
      out.push({ group, name, hand: str, opts: o, want, pay, r, pass });
    });
    FLOWER_CASES.forEach(([name, h, set, want, pay]) => {
      const r = E.scoreFlowerWin(h, set);
      out.push({ group: 'Flower wins', name, hand: h.count + ' flowers', opts: Object.assign({ set }, h), want, pay, r, pass: r.ok && linesOk(r, want) && payOk(r.payments, pay) });
    });
    BAD_CASES.forEach(([name, str, o]) => {
      const r = E.score(build(str, o));
      out.push({ group: 'Hands that should be refused', name, hand: str, opts: o, r, pass: !r.ok, bad: true });
    });
    return out;
  }

  root.MojanglesTests = { run, payText, CASES, FLOWER_CASES, BAD_CASES };

  // Command-line run (no browser): print a summary.
  if (typeof document === 'undefined' && typeof print === 'function') {
    const res = run(), fails = res.filter(x => !x.pass);
    fails.forEach(x => print(`FAIL: ${x.group} / ${x.name}\n  hand: ${x.hand}\n  expected: ${JSON.stringify(x.want)} pay ${JSON.stringify(x.pay)}\n  got: ${x.r.ok ? JSON.stringify(x.r.lines.map(l => [l.id, l.points])) + ' pay ' + payText(x.r.payments) : x.r.errors.join(' ')}`));
    print(`${res.length - fails.length} of ${res.length} passed`);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
