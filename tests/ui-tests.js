/*
 * Screen checks for Mojangles: do hands entered by tapping through the real screens come out right?
 *
 * The scoring tests (scoring-tests.js) call the engine directly. These checks cover the other half: they load the
 * real app (../index.html) in a frame, press its real buttons in order, and read the numbers off the Result screen.
 * They catch a screen passing the wrong thing to the engine, or showing the engine's answer wrongly.
 *
 * HOW TO RUN
 * Needs a browser and a local web server (a page opened straight from disk cannot reach into the frame):
 *   cd app && python3 -m http.server 8777 --bind 127.0.0.1      then open http://localhost:8777/tests/ui-tests.html
 * The page shows each check as it runs. To record a run in the test report, copy the JSON at the bottom of the page
 * into tests/ui-results.json and run ./tests/run-tests.sh.
 *
 * The checks reset the app's saved settings while they run and put them back at the end.
 *
 * SCORE_CASES:  [what it checks, hand, options, expected lines (not counting the base), expected payments]
 *               Same shorthand and option names as scoring-tests.js. Expected answers were worked out by hand.
 * FLOWER_CASES: [what it checks, { count, dealer, run }, settings, expected lines, expected payments]
 * BEHAVIOUR:    [what it checks, async function (app)]. The function throws if the screen misbehaves.
 */
(function (root) {
  'use strict';

  const SCORE_CASES = [
    ['Worked example: exposed all-pengs hand, dragon peng, two flowers', '[222c] [555d] [888b] [中中中] 33*3d 99c', { f: 2 }, { flowers: 2, honors: 1, allpeng: 10 }, 16],
    ['Worked example: minimum hand against a dealer on a second hand', '[234c] [567d] [789b] [111d] 3*45c 東東', { f: 1, dealer: 'discarder', run: 1 }, { min: 5 }, 11],
    ['Worked example: concealed self-draw with three concealed pengs', '222c 555d 888b 3*45c 678d 99b', { self: true }, { cs: 3, nofh: 3, cp3: 5 }, [15, 14]],
    ['Dealer self-draws on a third hand: all three pay', '234c 567d 789b 111d 3*45c 東東', { f: 2, self: true, dealer: 'winner', run: 2 }, { cs: 3, flowers: 2 }, { each: 13 }],
    ['Dealer wins on a discard on a fourth hand', '234c 567d 789b 111d 3*45c 東東', { f: 2, dealer: 'winner', run: 3 }, { conc: 1, flowers: 2 }, 13],
    ['Half-exposed self-draw', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2, self: true }, { halfexp: 5, flowers: 2 }, [11, 10]],
    ['Fully exposed', '[234c] [567d] [789b] [111d] [345c] 東*東', { f: 2 }, { fullexp: 15, flowers: 2 }, 20],
    ['Both self-draw specials', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, self: true, spec: ['lastdraw', 'repl'] }, { self: 1, lastdraw: 1, repl: 1, flowers: 2 }, [9, 8]],
    ['Both discard specials', '[234c] 567d 789b 111d 3*45c 東東', { f: 2, spec: ['lastdisc', 'rob'] }, { lastdisc: 1, rob: 1, flowers: 2 }, 7],
    ['Single winning tile: the 7 of 7-8-9', '[234c] 567d 111d 345c 7*89b 東東', { f: 2 }, { single: 1, flowers: 2 }, 6],
    ['Four kongs, exposed and concealed', '[1111d] [9999b] [5555c] 7777c 3*45b 東東', { f: 1 }, { flowers: 1, ekong: 3, ckong: 2, kong4: 30 }, 39],
    ['Eight pairs, won on a pair by discard', '22*c 55c 33d 88d 66b 南南 發發 999b', { f: 1 }, { conc: 1, single: 1, flowers: 1, pairs8: 20 }, 26],
    ['Eight pairs in a full flush, four of a kind as two pairs', '11c 11c 22c 33c 44c 55c 66c 77*7c', { self: true }, { cs: 3, nofh: 3, pairs8: 20, fullflush: 50 }, [80, 79]],
    ['Big four winds in a half flush', '[東東東] [南南南] [西西西] [北北北] 3*45c 99c', { f: 1 }, { flowers: 1, bigwinds: 50, halfflush: 10 }, 64],
    ['All honor pengs with three winds and small three dragons', '[東東東] [南南南] [西西西] [中中中] 發發*發 白白', { f: 1 }, { flowers: 1, wind3: 15, smalldragons: 20, allhonor: 20 }, 59],
    ['Big all-chow, concealed and self-drawn', '234c 567d 789b 123b 3*45c 99d', { self: true }, { cs: 3, bigchow: 10 }, [17, 16]],
    ['Seven flowers in an ordinary win', '[234c] 567d 789b 111d 3*45c 東東', { f: 7 }, { flowers: 7 }, 10],
    ['Setting: base changed to 5', '234c 567d 789b 111d 3*45c 東東', { f: 2, set: { base: 5 } }, { conc: 1, flowers: 2 }, 8],
    ['Setting: discard-finished peng counts as concealed', '111d 99*9b [234c] 567d 345c 東東', { f: 1, set: { pengExposed: false } }, { flowers: 1, cp2: 1 }, 5],
  ];

  const FLOWER_CASES = [
    ['Seven flowers', { count: 7 }, {}, { f7: 20 }, 20],
    ['Eight flowers', { count: 8 }, {}, { f8: 40 }, { each: 40 }],
    ['Eight flowers, dealer bonus on, a non-dealer wins', { count: 8, dealer: 'other', run: 0 }, { flowerDealer: true }, { f8: 40 }, [41, 40]],
    ['Seven flowers, dealer bonus on, the eighth-flower holder is the dealer on a third hand', { count: 7, dealer: 'payer', run: 2 }, { flowerDealer: true }, { f7: 20 }, 25],
    ['Seven flowers, both settings on, the dealer wins on a first hand', { count: 7, dealer: 'winner' }, { flowerBase: true, flowerDealer: true }, { base: 3, f7: 20 }, 24],
  ];

  /* ---------- driving the app ---------- */
  const fail = msg => { throw new Error(msg); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* Loads a fresh copy of the app in the frame, with default settings, and returns helpers for pressing its buttons. */
  function open(frame) {
    return new Promise(resolve => {
      localStorage.removeItem('mj-settings');
      frame.onload = () => {
        const d = frame.contentDocument, w = frame.contentWindow;
        const app = {
          d, w,
          q: sel => d.querySelector(sel),
          all: sel => [...d.querySelectorAll(sel)],
          get S() { return w.__mj.S; },
          has: sel => !!d.querySelector(sel),
          off: sel => { const el = d.querySelector(sel); if (!el) fail('Missing: ' + sel); return el.disabled; },
          tap(sel) {
            const el = d.querySelector(sel);
            if (!el) fail(`Nothing to press: ${sel} (on the "${w.__mj.S.screen}" screen)`);
            if (el.disabled) fail(`Button is disabled: ${sel}`);
            el.click();
          },
          tapN(sel, n) { for (let i = 0; i < n; i++) app.tap(sel); },
          /* Adds one set through the pad. s = { kind, conc, tiles } */
          addSet(s) {
            const t = s.tiles[0], honor = t.length === 1;
            app.tap(`[data-a="kind"][data-k="${s.kind}"]`);
            if (s.kind !== 'pair') app.tap(`[data-a="conc"][data-v="${s.conc ? 1 : 0}"]`);
            app.tap(`[data-a="suit"][data-s="${honor ? (w.MojanglesScoring.WINDS.includes(t) ? 'w' : 'g') : t[1]}"]`);
            app.tap(`[data-a="key"][data-v="${honor ? t : t[0]}"]`);
            app.tap('[data-a="add"]');
          },
          addHand(str) { const h = root.MojanglesTests.parse(str); h.sets.forEach(app.addSet); return h; },
          settings(set) {
            app.tap('[data-a="menu"]'); app.tap('[data-a="settings"]');
            Object.keys(set || {}).forEach(k => {
              if (k === 'base') { app.tap('[data-a="basedlg"]'); const diff = set.base - app.S.set.base; app.tapN(`[data-a="basev"][data-v="${diff < 0 ? -1 : 1}"]`, Math.abs(diff)); app.tap('[data-a="basesave"]'); }
              else if (app.S.set[k] !== set[k]) app.tap(`[data-a="toggle"][data-v="${k}"]`);
            });
            app.tap('[data-a="back"]');
          },
          /* Enters a whole regular hand and stops on the Result screen. */
          play(str, o) {
            app.tap('[data-a="start"]');
            if (o.set) app.settings(o.set);
            const h = app.addHand(str);
            app.tap('[data-a="next"]');
            app.tap(`[data-a="how"][data-v="${o.self ? 'self' : 'discard'}"]`);
            if (h.win) app.tap(`[data-a="wintile"][data-s="${h.win.s}"][data-t="${h.win.t}"]`);
            app.tap(`[data-a="flowers"][data-v="${o.f || 0}"]`);
            (o.spec || []).forEach(id => app.tap(`[data-a="spec"][data-v="${id}"]`));
            app.tap('[data-a="next"]');
            app.tap(`[data-a="dealer"][data-v="${o.dealer || 'other'}"]`);
            if (o.run) app.tapN('[data-a="run"][data-v="1"]', o.run);
            app.tap('[data-a="next"]');
          },
          /* Reads the Result screen: { lines: { id: points }, hand, big: [numbers in large type], gets } */
          result() {
            if (!app.has('#lines')) fail(`No result shown (on the "${app.S.screen}" screen)`);
            const lines = {}; app.all('#lines .ln').forEach(b => lines[b.dataset.v] = +b.querySelector('.p').textContent);
            const cell = app.all('#hero .cell').find(c => c.querySelector('.a').textContent === 'Winner gets');
            return { lines, hand: +app.q('#lines .tot span:last-child').textContent, big: app.all('#hero .big').map(b => parseInt(b.textContent, 10)), gets: cell ? parseInt(cell.querySelector('.b').textContent, 10) : null };
          },
        };
        resolve(app);
      };
      frame.src = '../index.html?check=' + Date.now();
    });
  }

  /* Compares the Result screen with the expected lines and payments. Returns '' if it matches, or what differs. */
  function compare(got, want, pay) {
    const sum = Object.values(want).reduce((a, b) => a + b, 0), bad = [];
    if (!same(Object.keys(got.lines).sort().map(k => [k, got.lines[k]]), Object.keys(want).sort().map(k => [k, want[k]]))) bad.push(`lines shown ${JSON.stringify(got.lines)}, expected ${JSON.stringify(want)}`);
    if (got.hand !== sum) bad.push(`hand total shown ${got.hand}, expected ${sum}`);
    const big = typeof pay === 'number' ? [pay] : Array.isArray(pay) ? pay : [pay.each];
    const gets = typeof pay === 'number' ? null : Array.isArray(pay) ? pay[0] + 2 * pay[1] : 3 * pay.each;
    if (!same(got.big, big)) bad.push(`payment shown ${got.big.join(' and ')}, expected ${big.join(' and ')}`);
    if (got.gets !== gets) bad.push(`"Winner gets" shown ${got.gets}, expected ${gets}`);
    return bad.join('; ');
  }

  const PLAIN = '[234c] 567d 789b 111d 3*45c 東東';   // an ordinary hand used by the behaviour checks

  const BEHAVIOUR = [
    ['The pad never offers a fifth copy of a tile', async app => {
      app.tap('[data-a="start"]');
      app.addSet({ kind: 'kong', conc: true, tiles: ['5d', '5d', '5d', '5d'] });
      app.tap('[data-a="kind"][data-k="pair"]'); app.tap('[data-a="suit"][data-s="d"]');
      if (!app.off('[data-a="key"][data-v="5"]')) fail('A pair of 5 dots is offered after a kong of 5 dots');
      if (app.off('[data-a="key"][data-v="6"]')) fail('A pair of 6 dots should still be offered');
      app.tap('[data-a="kind"][data-k="chow"]'); app.tap('[data-a="suit"][data-s="d"]');
      [3, 4, 5].forEach(n => { if (!app.off(`[data-a="key"][data-v="${n}"]`)) fail(`The chow starting on ${n} dots needs a fifth 5 but is offered`); });
    }],
    ['A chow cannot start on 8 or 9 and cannot be winds or dragons', async app => {
      app.tap('[data-a="start"]'); app.tap('[data-a="kind"][data-k="chow"]');
      [8, 9].forEach(n => { if (!app.off(`[data-a="key"][data-v="${n}"]`)) fail(`A chow starting on ${n} is offered`); });
      ['w', 'g'].forEach(s => { if (!app.off(`[data-a="suit"][data-s="${s}"]`)) fail('Winds or dragons are offered for a chow'); });
    }],
    ['After five sets only a pair can be added; a complete hand locks the pad and shows Continue', async app => {
      app.tap('[data-a="start"]');
      const h = root.MojanglesTests.parse(PLAIN);
      h.sets.slice(0, 5).forEach(app.addSet);
      ['chow', 'peng', 'kong'].forEach(k => { if (!app.off(`[data-a="kind"][data-k="${k}"]`)) fail(`A sixth set (${k}) is offered`); });
      if (app.q('.cta').textContent !== 'Add') fail('The main button should still say Add');
      app.addSet(h.sets[5]);
      if (app.q('.cta').textContent !== 'Continue') fail('The main button should say Continue');
      if (!app.q('.padctl').classList.contains('dim')) fail('The pad should be locked');
    }],
    ['Seven pairs and a three-of-a-kind is accepted as eight pairs', async app => {
      app.tap('[data-a="start"]'); app.addHand('22c 55c 33d 88d 66b 南南 發發 999b');
      if (!/eight pairs/.test(app.q('.bar h1').textContent)) fail('The heading does not say eight pairs');
      if (app.q('.cta').textContent !== 'Continue') fail('The hand is not treated as complete');
    }],
    ['The winning tile can only be picked from a concealed set or the pair, never a kong', async app => {
      app.tap('[data-a="start"]'); app.addHand('[234c] 5555d 789b 111d 345c 東東'); app.tap('[data-a="next"]');
      const sets = [...new Set(app.all('[data-a="wintile"]').map(b => +b.dataset.s))];
      if (!same(sets, [2, 3, 4, 5])) fail(`Tiles can be picked in sets ${sets.join(', ')}; expected only the concealed chow, peng and pair`);
      if (!app.off('.cta')) fail('Continue should be disabled until a winning tile is picked');
      app.tap('[data-a="wintile"][data-s="4"][data-t="0"]');
      if (app.off('.cta')) fail('Continue should be enabled once a winning tile is picked');
    }],
    ['Switching between discard and self-draw swaps the special wins and clears any that were ticked', async app => {
      app.tap('[data-a="start"]'); app.addHand(PLAIN); app.tap('[data-a="next"]');
      if (!same(app.all('[data-a="spec"]').map(b => b.dataset.v), ['lastdisc', 'rob'])) fail('A discard win should offer last discard and robbing the kong');
      app.tap('[data-a="spec"][data-v="rob"]'); app.tap('[data-a="how"][data-v="self"]');
      if (!same(app.all('[data-a="spec"]').map(b => b.dataset.v), ['lastdraw', 'repl'])) fail('A self-draw should offer last draw and replacement tile');
      if (app.S.spec.length) fail('The ticked special was not cleared');
    }],
    ['A self-draw does not offer "the discarder" as dealer', async app => {
      app.play(PLAIN, { self: true, f: 1 }); app.tap('[data-a="back"]');
      if (!same(app.all('[data-a="dealer"]').map(b => b.dataset.v), ['winner', 'other'])) fail('Self-draw should offer the winner or another player');
      app.tap('[data-a="back"]'); app.tap('[data-a="how"][data-v="discard"]'); app.tap('[data-a="next"]');
      if (!same(app.all('[data-a="dealer"]').map(b => b.dataset.v), ['winner', 'discarder', 'other'])) fail('A discard win should offer winner, discarder or someone else');
    }],
    ['Changing a set afterwards clears the winning tile, so a stale one cannot be scored', async app => {
      app.play(PLAIN, { f: 2 });
      app.tap('[data-a="back"]'); app.tap('[data-a="back"]'); app.tap('[data-a="back"]');
      app.tap('[data-a="edit"][data-i="1"]'); app.tap('[data-a="flip"]');
      if (app.S.win) fail('The winning tile was kept after a set changed');
      app.tap('[data-a="next"]');
      if (!app.off('.cta')) fail('Continue should be disabled until the winning tile is picked again');
    }],
    ['Editing a set: a peng made into an exposed kong scores as one', async app => {
      app.tap('[data-a="start"]'); app.addHand(PLAIN);
      app.tap('[data-a="edit"][data-i="3"]'); app.tap('[data-a="tokong"]');
      app.tap('[data-a="edit"][data-i="3"]'); app.tap('[data-a="flip"]');
      app.tap('[data-a="next"]'); app.tap('[data-a="wintile"][data-s="4"][data-t="0"]'); app.tap('[data-a="flowers"][data-v="2"]');
      app.tap('[data-a="next"]'); app.tap('[data-a="next"]');
      const bad = compare(app.result(), { base: 3, flowers: 2, ekong: 1 }, 6); if (bad) fail(bad);
    }],
    ['Removing a set reopens the pad', async app => {
      app.tap('[data-a="start"]'); app.addHand(PLAIN);
      app.tap('[data-a="edit"][data-i="0"]'); app.tap('[data-a="remove"]');
      if (app.S.sets.length !== 5) fail('The set was not removed');
      if (app.q('.padctl').classList.contains('dim')) fail('The pad should be open again');
    }],
    ['Reset hand and New hand clear the hand but keep the settings', async app => {
      app.play(PLAIN, { f: 2, dealer: 'winner', run: 2, set: { base: 4 } });
      app.tap('[data-a="newhand"]');
      const S = app.S;
      if (S.screen !== 'pad' || S.sets.length || S.win || S.flowers || S.run || S.dealer !== 'other') fail('New hand left something behind');
      if (S.set.base !== 4) fail('New hand changed the settings');
      app.addSet({ kind: 'pair', conc: true, tiles: ['東', '東'] });
      app.tap('[data-a="menu"]'); app.tap('[data-a="askreset"]'); app.tap('[data-a="reset"]');
      if (app.S.sets.length) fail('Reset hand did not clear the hand');
    }],
    ['Settings are remembered the next time the app opens', async (app, reopen) => {
      app.tap('[data-a="start"]'); app.settings({ base: 6, flowerBase: true });
      const saved = localStorage.getItem('mj-settings');
      const again = await reopen(saved);
      if (again.S.set.base !== 6 || again.S.set.flowerBase !== true) fail('The settings were not remembered');
      again.tap('[data-a="start"]'); again.tap('[data-a="menu"]'); again.tap('[data-a="settings"]'); again.tap('[data-a="defaults"]');
      if (again.S.set.base !== 3 || again.S.set.flowerBase !== false) fail('Restore house defaults did not restore them');
    }],
    ['Tapping a scoring line opens its rule', async app => {
      app.play(PLAIN, { f: 2 }); app.tap('.ln[data-v="flowers"]');
      if (!/Flowers/.test(app.q('.sheet h2').textContent)) fail('The rule sheet did not open on Flowers');
    }],
    ['Lines folded into a bigger line are listed under "did not count"', async app => {
      app.play('234c 567d 789b 111d 3*45c 東東', { f: 2, self: true });
      if (!/^2 lines did not count/.test(app.q('.skip > button').textContent)) fail('Expected "2 lines did not count" for a concealed self-draw');
      app.tap('[data-a="open"]');
      if (app.all('.skip .row').length !== 2) fail('The two folded lines are not listed');
    }],
    ['With "Result leads with the payout" off, the hand\'s points lead and the payment follows', async app => {
      app.play(PLAIN, { f: 2, dealer: 'discarder', run: 1, set: { payFirst: false } });
      if (parseInt(app.q('#hero .big').textContent, 10) !== 5) fail('The large number should be the hand\'s 5 points');
      if (+app.q('.paybar .b').textContent !== 8) fail('The payment bar should show 8 (5 + 3 dealer bonus)');
    }],
    ['One point reads "pt"; more than one reads "pts"', async app => {
      app.play('234c 567d 789b 111d 3*45c 東東', { f: 2, self: true });
      const cell = app.all('#hero .cell').find(c => c.querySelector('.a').textContent === 'Dealer bonus');
      if (cell.querySelector('.pts').textContent !== 'pt') fail('A dealer bonus of +1 should read "pt"');
      if (app.q('#hero .big .pts').textContent !== 'pts') fail('The payment should read "pts"');
    }],
  ];

  /* Runs everything. onResult is called after each check with { n, group, name, pass, detail }. */
  async function runAll(frame, onResult) {
    const keep = localStorage.getItem('mj-settings'), out = [];
    const record = (group, name, detail) => { const x = { n: out.length + 1, group, name, pass: !detail, detail: detail || '' }; out.push(x); onResult(x); };
    try {
      for (const [name, str, o, want, pay] of SCORE_CASES) {
        let detail = '';
        try { const app = await open(frame); app.play(str, o); detail = compare(app.result(), Object.assign({ base: o.set && o.set.base != null ? o.set.base : 3 }, want), pay); } catch (e) { detail = e.message; }
        record('Hands entered through the screens', name, detail);
      }
      for (const [name, h, set, want, pay] of FLOWER_CASES) {
        let detail = '';
        try {
          const app = await open(frame);
          app.tap('[data-a="start"]'); if (Object.keys(set).length) app.settings(set);
          app.tap('[data-a="menu"]'); app.tap('[data-a="flower"]'); app.tap(`[data-a="fw"][data-v="${h.count}"]`);
          if (set.flowerDealer) { app.tap(`[data-a="dealer"][data-v="${h.dealer === 'payer' ? 'discarder' : h.dealer}"]`); if (h.run) app.tapN('[data-a="run"][data-v="1"]', h.run); }
          app.tap('[data-a="next"]');
          detail = compare(app.result(), want, pay);
        } catch (e) { detail = e.message; }
        record('Flower wins entered through the screens', name, detail);
      }
      for (const [name, fn] of BEHAVIOUR) {
        let detail = '';
        try {
          const app = await open(frame);
          await fn(app, async saved => { const p = open(frame); if (saved != null) localStorage.setItem('mj-settings', saved); return p; });
        } catch (e) { detail = e.message; }
        record('How the screens behave', name, detail);
      }
    } finally {
      if (keep == null) localStorage.removeItem('mj-settings'); else localStorage.setItem('mj-settings', keep);
    }
    return out;
  }

  root.MojanglesUiTests = { runAll, SCORE_CASES, FLOWER_CASES, BEHAVIOUR };
})(typeof globalThis !== 'undefined' ? globalThis : this);
