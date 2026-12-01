/*
 * Mojangles scoring engine.
 * Scores a Taiwanese mahjong winning hand by the house rules in "Mahjong Scoring Rules.md".
 * No screen code here: this file only turns a described hand into a list of scoring lines and payments.
 *
 * A hand is described like this:
 *   {
 *     sets:    [{ kind: 'chow' | 'peng' | 'kong' | 'pair', conc: true | false, tiles: ['2c', '3c', '4c'] }, ...],
 *     win:     { s: index of the set, t: index of the tile in that set },   // the winning tile
 *     how:     'discard' | 'self',
 *     flowers: 0 to 8,
 *     spec:    any of 'lastdraw', 'repl', 'lastdisc', 'rob',
 *     dealer:  'winner' | 'discarder' | 'other',
 *     run:     hands the dealer has already held (0 = first hand as dealer)
 *   }
 * Tiles: a number and a suit letter ('5c' characters, '5d' dots, '5b' bamboo), or one honor character
 * (winds 東 南 西 北, dragons 中 發 白). A chow lists its tiles lowest first. conc: true = concealed.
 * Eight pairs is entered as seven sets of kind 'pair' and one of kind 'peng'.
 *
 * Settings (all optional; DEFAULTS below):
 *   base          points for winning, added to every regular hand
 *   pengExposed   true = a peng finished by the winning discard does not count as a concealed peng
 *   flowerBase    true = a seven- or eight-flower win also gets the base
 *   flowerDealer  true = a seven- or eight-flower win also gets the dealer bonus
 *
 * score() and scoreFlowerWin() return:
 *   {
 *     ok:          false if the hand cannot be scored; then errors lists why and nothing else is set
 *     errors:      [text, ...]
 *     lines:       [{ id, name, zh, points, note }, ...]   every line that scored, base first, in LINES order
 *     total:       the hand's points: the sum of lines, before any dealer bonus
 *     included:    [{ id, name, zh, points, by, byName }, ...]   lines that applied but were not counted again,
 *                  because line `by` includes or replaces them
 *     dealerBonus: the bonus on top of total for a payer who owes it (0 if nobody does)
 *     payments:    [{ who: 'discarder' | 'each' | 'dealer' | 'others', count, amount, bonus }, ...]
 *                  amount is what each of `count` players pays, bonus included
 *     collects:    what the winner receives in all
 *   }
 *
 * The stacking rules, and the readings agreed where the rules file is silent, are in docs/DECISIONS.md.
 * Every rule here has a test in tests/scoring-tests.js. Run ./tests/run-tests.sh after any change.
 */
(function (root) {
  'use strict';

  const WINDS = ['東', '南', '西', '北'], DRAGONS = ['中', '發', '白'];
  const DEFAULTS = { base: 3, pengExposed: true, flowerBase: false, flowerDealer: false };

  // id: [points, English name, Chinese name]. Points of null are worked out per hand.
  const LINES = {
    base: [null, 'Winning', '胡'],
    conc: [1, 'Concealed hand', '門清'],
    self: [1, 'Self-draw', '自摸'],
    cs: [3, 'Concealed self-draw', '一摸三'],
    single: [1, 'Single winning tile', '獨聽'],
    halfexp: [5, 'Half-exposed self-draw', '半求'],
    fullexp: [15, 'Fully exposed', '全求人'],
    lastdraw: [1, 'Win on the last draw', '海底撈月'],
    lastdisc: [1, 'Win on the last discard', '河底撈魚'],
    rob: [1, 'Robbing the kong', '搶槓'],
    repl: [1, 'Win on a replacement tile', '槓上開花'],
    flowers: [null, 'Flowers', '花'],
    noflower: [1, 'No flowers', '無花'],
    honors: [null, 'Honor sets', '字'],
    nohonor: [1, 'No honors', '無字'],
    nofh: [3, 'No flowers and no honors', '無花無字'],
    ekong: [null, 'Exposed kong', '明槓'],
    ckong: [null, 'Concealed kong', '暗槓'],
    cp2: [1, 'Two concealed pengs', '兩暗崁'],
    cp3: [5, 'Three concealed pengs', '三暗崁'],
    cp4: [15, 'Four concealed pengs', '四暗崁'],
    cp5: [40, 'Five concealed pengs', '五暗崁'],
    kong4: [30, 'Four kongs', '四槓'],
    kong5: [50, 'Five kongs', '五槓'],
    smallchow: [3, 'Small all-chow', '小平胡'],
    bigchow: [10, 'Big all-chow', '大平胡'],
    match3: [5, 'Three matching pengs', '三相碰'],
    consec3: [5, 'Three consecutive pengs', '三連碰'],
    consec4: [20, 'Four consecutive pengs', '四連碰'],
    consec5: [50, 'Five consecutive pengs', '五連碰'],
    allpeng: [10, 'All pengs', '對對胡'],
    pairs8: [20, 'Eight pairs', '八對半'],
    halfflush: [10, 'Half flush', '湊一色'],
    fullflush: [50, 'Full flush', '清一色'],
    wind3: [15, 'Three wind pengs', '三風碰'],
    smallwinds: [40, 'Small four winds', '小四喜'],
    bigwinds: [50, 'Big four winds', '大四喜'],
    smalldragons: [20, 'Small three dragons', '小三元'],
    bigdragons: [40, 'Big three dragons', '大三元'],
    allhonor: [20, 'All honor pengs', '全字碰'],
    min: [5, 'Minimum hand', '小胡'],
    f7: [20, 'Seven flowers', '七搶一'],
    f8: [40, 'Eight flowers', '八朵花'],
  };

  const isHonor = t => t.length === 1;
  const isWind = t => WINDS.includes(t);
  const isDragon = t => DRAGONS.includes(t);
  const num = t => +t[0];

  /* Counts the sets by kind and says which of the two winning shapes the hand has, if either. */
  function shape(sets) {
    const c = { chow: 0, peng: 0, kong: 0, pair: 0 };
    sets.forEach(s => c[s.kind]++);
    c.regular = c.chow + c.peng + c.kong === 5 && c.pair === 1;
    c.pairs8 = c.chow === 0 && c.kong === 0 && c.peng === 1 && c.pair === 7;
    return c;
  }

  /*
   * Is the winning tile the only tile that could finish the hand, judged by the shape it completes?
   * True for the pair, the middle of a chow, the 3 of 1-2-3 and the 7 of 7-8-9. The rest of the hand is not analysed.
   */
  function isSingle(hand) {
    const w = hand.win;
    if (!w) return false;
    const s = hand.sets[w.s];
    if (s.kind === 'pair') return true;
    if (s.kind !== 'chow') return false;
    const lo = num(s.tiles[0]);
    return w.t === 1 || (lo === 1 && w.t === 2) || (lo === 7 && w.t === 0);
  }

  /* Returns a list of problems with the description of the hand. An empty list means it can be scored. */
  function validate(hand) {
    const E = [], sets = hand.sets || [], c = shape(sets);
    if (!c.regular && !c.pairs8) E.push('A winning hand is five sets and a pair, or seven pairs and a three-of-a-kind.');
    const n = {};
    sets.forEach(s => {
      const want = s.kind === 'pair' ? 2 : s.kind === 'kong' ? 4 : 3;
      if (!s.tiles || s.tiles.length !== want) E.push(`A ${s.kind} needs ${want} tiles.`);
      else if (s.kind === 'chow') {
        const ok = s.tiles.every(t => !isHonor(t) && t[1] === s.tiles[0][1]) && num(s.tiles[1]) === num(s.tiles[0]) + 1 && num(s.tiles[2]) === num(s.tiles[0]) + 2;
        if (!ok) E.push('A chow is three consecutive tiles in one suit.');
      } else if (!s.tiles.every(t => t === s.tiles[0])) E.push(`A ${s.kind} is ${want} identical tiles.`);
      (s.tiles || []).forEach(t => n[t] = (n[t] || 0) + 1);
    });
    if (Object.values(n).some(v => v > 4)) E.push('There are only four of each tile.');
    if (!(hand.flowers >= 0 && hand.flowers <= 8)) E.push('Flowers must be between 0 and 8.');
    if (hand.how !== 'discard' && hand.how !== 'self') E.push('The win must be a discard or a self-draw.');
    const w = hand.win;
    if (!w || !sets[w.s] || sets[w.s].tiles[w.t] == null) E.push('Choose the winning tile.');
    else {
      const s = sets[w.s];
      if (s.kind === 'kong') E.push('The winning tile cannot be part of a kong.');
      else if (s.kind !== 'pair' && !s.conc && !c.pairs8) E.push('The winning tile cannot be part of a set that was already exposed.');
    }
    const bad = (hand.spec || []).filter(x => !(hand.how === 'self' ? ['lastdraw', 'repl'] : ['lastdisc', 'rob']).includes(x));
    if (bad.length) E.push('That special win does not match how the hand was won.');
    return E;
  }

  /*
   * Scores a regular hand. Works through the point tables in the order of the rules file. Each section calls
   * add() for a line that scores and drop() for a line that applies but is folded into another.
   */
  function score(hand, settings) {
    const set = Object.assign({}, DEFAULTS, settings || {});
    const errors = validate(hand);
    if (errors.length) return { ok: false, errors };

    const sets = hand.sets, c = shape(sets);
    const self = hand.how === 'self', flowers = hand.flowers || 0, spec = hand.spec || [];
    const body = sets.filter(s => s.kind !== 'pair');
    const pairs = sets.filter(s => s.kind === 'pair');
    const trips = body.filter(s => s.kind === 'peng' || s.kind === 'kong');
    const winSet = sets[hand.win.s];

    const got = {};        // id -> { points, note }
    const dropped = [];    // lines that apply but score nothing extra: { id, points, by }
    const add = (id, points, note) => { got[id] = { points: points == null ? LINES[id][0] : points, note: note || '' }; };
    const drop = (id, by, points) => dropped.push({ id, points: points == null ? LINES[id][0] : points, by });

    add('base', set.base);

    /* ---- how the hand was won ---- */
    // Eight pairs can never have a set taken from a discard, so it always counts as concealed.
    const noneExposed = c.pairs8 || body.every(s => s.conc);
    const allExposed = c.regular && body.every(s => !s.conc);
    const single = isSingle(hand);
    if (allExposed && self) {
      add('halfexp'); drop('self', 'halfexp'); if (single) drop('single', 'halfexp');
    } else if (allExposed) {
      add('fullexp'); if (single) drop('single', 'fullexp');
    } else {
      if (self && noneExposed) { add('cs'); drop('conc', 'cs'); drop('self', 'cs'); }
      else if (self) add('self');
      else if (noneExposed) add('conc');
      if (single) add('single');
    }
    ['lastdraw', 'repl', 'lastdisc', 'rob'].forEach(id => { if (spec.includes(id)) add(id); });

    /* ---- chow hands ---- */
    const anyHonor = sets.some(s => isHonor(s.tiles[0]));
    const bigChow = c.chow === 5 && flowers === 0 && !anyHonor;
    if (bigChow) { add('bigchow'); drop('smallchow', 'bigchow'); drop('nofh', 'bigchow'); }
    else if (c.chow === 5) add('smallchow');

    /* ---- flowers and honors ---- */
    if (flowers) add('flowers', flowers, flowers > 1 ? `${flowers}, 1 each` : '');
    if (!bigChow) {
      if (flowers === 0 && !anyHonor) { add('nofh'); drop('noflower', 'nofh'); drop('nohonor', 'nofh'); }
      else if (flowers === 0) add('noflower');
      else if (!anyHonor) add('nohonor');
    }

    /* ---- wind and dragon hands ---- */
    const windSets = trips.filter(s => isWind(s.tiles[0])), dragonSets = trips.filter(s => isDragon(s.tiles[0]));
    const pairTile = c.regular ? pairs[0].tiles[0] : null;
    const used = new Set();   // honor sets that form a wind or dragon hand: no per-set point
    let windHand = null, dragonHand = null;
    if (windSets.length === 4) windHand = 'bigwinds';
    else if (windSets.length === 3) windHand = isWind(pairTile) ? 'smallwinds' : 'wind3';
    if (windHand) {
      add(windHand); windSets.forEach(s => used.add(s));
      if (windHand === 'bigwinds') { drop('smallwinds', windHand); drop('wind3', windHand); }
      if (windHand === 'smallwinds') drop('wind3', windHand);
    }
    if (dragonSets.length === 3) dragonHand = 'bigdragons';
    else if (dragonSets.length === 2 && isDragon(pairTile)) dragonHand = 'smalldragons';
    if (dragonHand) { add(dragonHand); dragonSets.forEach(s => used.add(s)); }
    const allHonor = c.regular && trips.length === 5 && trips.every(s => isHonor(s.tiles[0]));
    if (allHonor) { add('allhonor'); trips.forEach(s => used.add(s)); }
    const honorSets = trips.filter(s => isHonor(s.tiles[0]) && !used.has(s));
    if (honorSets.length) add('honors', honorSets.length, honorSets.map(s => s.tiles[0]).join(' ') + (honorSets.length > 1 ? ', 1 each' : ''));

    /* ---- kongs and concealed pengs ---- */
    const ek = body.filter(s => s.kind === 'kong' && !s.conc).length, ck = body.filter(s => s.kind === 'kong' && s.conc).length;
    if (ek) add('ekong', ek, ek > 1 ? `${ek}, 1 each` : '');
    if (ck) add('ckong', ck * 2, ck > 1 ? `${ck}, 2 each` : '');
    // A peng finished by the winning discard counts as exposed (a house setting).
    let cp = c.regular ? trips.filter(s => s.conc && !(set.pengExposed && !self && s === winSet)).length : 0;
    const kongs = ek + ck;
    const allPeng = c.regular && trips.length === 5;
    let allPengBy = allHonor ? 'allhonor' : null;
    if (kongs === 5) {
      add('kong5'); drop('kong4', 'kong5'); allPengBy = allPengBy || 'kong5';
      if (cp === 5) drop('cp5', 'kong5');
      else if (cp >= 2) drop('cp' + cp, 'kong5');
    } else {
      if (kongs === 4) add('kong4');
      if (cp === 5) { add('cp5'); allPengBy = allPengBy || 'cp5'; }
      else if (cp >= 2) {
        if (kongs === 4) drop('cp' + cp, 'kong4');
        else add('cp' + cp);
      }
    }

    /* ---- peng and pair hands ---- */
    if (allPeng) { if (allPengBy) drop('allpeng', allPengBy); else add('allpeng'); }
    if (c.pairs8) add('pairs8');
    const suited = trips.filter(s => !isHonor(s.tiles[0]));
    for (let n = 1; n <= 9; n++) {
      if (['c', 'd', 'b'].every(su => suited.some(s => s.tiles[0] === n + su))) add('match3', null, `${n} in all three suits`);
    }
    let best = 0;
    ['c', 'd', 'b'].forEach(su => {
      let run = 0;
      for (let n = 1; n <= 9; n++) { run = suited.some(s => s.tiles[0] === n + su) ? run + 1 : 0; best = Math.max(best, run); }
    });
    if (best >= 3) add('consec' + best);

    /* ---- one-suit hands ---- */
    const suits = new Set(sets.filter(s => !isHonor(s.tiles[0])).map(s => s.tiles[0][1]));
    if (suits.size === 1) add(anyHonor ? 'halfflush' : 'fullflush');

    /* ---- minimum hand ---- */
    // If everything except the base comes to exactly 1 point, that point is replaced by the 5-point minimum hand.
    const others = Object.keys(got).filter(id => id !== 'base');
    if (others.reduce((a, id) => a + got[id].points, 0) === 1) {
      const id = others[0];
      delete got[id];
      drop(id, 'min', 1);
      add('min', null, `in place of ${LINES[id][1]}`);
    }

    return finish(hand, set, got, dropped, self ? 3 : 1, true);
  }

  /* A seven- or eight-flower win: a flat value. hand = { count: 7 | 8, dealer: 'winner' | 'payer' | 'other', run } */
  function scoreFlowerWin(hand, settings) {
    const set = Object.assign({}, DEFAULTS, settings || {});
    if (hand.count !== 7 && hand.count !== 8) return { ok: false, errors: ['A flower win is seven or eight flowers.'] };
    const got = {};
    if (set.flowerBase) got.base = { points: set.base, note: '' };
    got[hand.count === 7 ? 'f7' : 'f8'] = { points: LINES[hand.count === 7 ? 'f7' : 'f8'][0], note: '' };
    const h = { how: hand.count === 8 ? 'self' : 'discard', dealer: hand.dealer === 'payer' ? 'discarder' : hand.dealer, run: hand.run };
    return finish(h, set, got, [], hand.count === 8 ? 3 : 1, set.flowerDealer);
  }

  /*
   * Turns the scored lines into the result object and works out who pays.
   * payers: 3 = every other player pays (self-draw, eight flowers); 1 = one player pays (discard, seven flowers).
   * withBonus: false = no dealer bonus at all (flower wins, unless the setting adds it).
   * The dealer bonus is 1 + 2 x (hands already held). If the dealer wins, every payer adds it. If a non-dealer
   * wins, only the dealer adds it, and only if the dealer is one of the payers.
   */
  function finish(hand, set, got, dropped, payers, withBonus) {
    const lines = Object.keys(LINES).filter(id => got[id]).map(id => ({ id, name: LINES[id][1], zh: LINES[id][2], points: got[id].points, note: got[id].note }));
    const total = lines.reduce((a, l) => a + l.points, 0);
    const self = payers === 3, dealer = hand.dealer || 'other';
    const bonus = withBonus ? 1 + 2 * (hand.run || 0) : 0;
    let payments;
    if (self) {
      payments = dealer === 'winner'
        ? [{ who: 'each', count: 3, amount: total + bonus, bonus }]
        : withBonus
          ? [{ who: 'dealer', count: 1, amount: total + bonus, bonus }, { who: 'others', count: 2, amount: total, bonus: 0 }]
          : [{ who: 'each', count: 3, amount: total, bonus: 0 }];
    } else {
      const b = dealer === 'other' ? 0 : bonus;
      payments = [{ who: 'discarder', count: 1, amount: total + b, bonus: b }];
    }
    return {
      ok: true, errors: [], lines, total,
      included: dropped.map(d => ({ id: d.id, name: LINES[d.id][1], zh: LINES[d.id][2], points: d.points, by: d.by, byName: LINES[d.by][1] })),
      dealerBonus: payments.reduce((a, p) => Math.max(a, p.bonus), 0),
      payments,
      collects: payments.reduce((a, p) => a + p.amount * p.count, 0),
    };
  }

  root.MojanglesScoring = { score, scoreFlowerWin, validate, isSingle, LINES, DEFAULTS, WINDS, DRAGONS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
