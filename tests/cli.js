/*
 * Command-line summary of the scoring tests. Loaded after scoring.js and scoring-tests.js by run-tests.sh.
 * Prints each failure, any gap in coverage, and a one-line total. The last line starts with "OK" or "FAILED".
 */
(function () {
  const T = MojanglesTests, res = T.run(), fails = res.filter(x => !x.pass), gaps = T.coverage(res).filter(c => !c.ok);
  fails.forEach(x => print(`FAIL #${x.n}: ${x.group} / ${x.name}\n  hand: ${x.hand}\n  expected: ${JSON.stringify(x.want)} pay ${JSON.stringify(x.pay)}\n  got: ${x.r.ok ? JSON.stringify(x.r.lines.map(l => [l.id, l.points])) + ' pay ' + T.payText(x.r.payments) : x.r.errors.join(' ')}`));
  gaps.forEach(c => print(`COVERAGE GAP: ${c.name} (${c.id}) scores in ${c.scored.length} tests and is held back in ${c.folded.length + c.near.length}`));
  print(`${fails.length || gaps.length ? 'FAILED' : 'OK'}: ${res.length - fails.length} of ${res.length} scoring tests passed; ${gaps.length} coverage gaps`);
})();
