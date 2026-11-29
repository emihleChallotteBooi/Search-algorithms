// Run with: node test/run.js
const assert = require('assert');
['data', 'daily', 'engine', 'problems', 'advisor'].forEach((f) => require('../js/' + f + '.js'));
const WS = globalThis.WS;
let n = 0;
const ok = (cond, msg) => { n++; assert(cond, msg); };

// 1. Guarantees hold on every lab problem, over several seeds.
for (const p of WS.PROBLEMS) for (const seed of [1, 2, 3, 7, 11]) for (const mode of ['normal', 'none']) {
  const P = p.build(seed, mode);
  const best = WS.run('ucs', P).cost;
  const eq = (id) => { const r = WS.run(id, P); ok(r.status === 'found' && Math.abs(r.cost - best) < 1e-6, `${p.id}/${seed}/${mode}/${id} ${r.status} ${r.cost} vs ${best}`); };
  const ifFound = (id, f) => { const r = WS.run(id, P, { budget: 60000 }); if (r.status === 'found') ok(r.cost <= best * f + 1e-6, `${p.id}/${seed}/${mode}/${id} ${r.cost} vs ${best}`); };
  const admissible = mode === 'none' || p.id !== 'walls';
  if (p.costs === 'equal') { eq('bfs'); eq('bidir'); ifFound('iddfs', 1); }
  if (p.costs !== 'varied') eq('zeroone');
  if (admissible) { eq('astar'); ifFound('wastar', 2); ifFound('idastar', 1); ifFound('rbfs', 1); }
}

// 2. Every counterexample really makes the algorithm miss the optimum.
for (const a of WS.ALGOS) if (a.counter) {
  const r = WS.run(a.id, WS.graphProblem(a.counter), { width: 1, w: 2, limit: 3 });
  const costs = [];
  (function walk(s, c, seen) {
    if (s === 'G') return costs.push(c);
    for (const [x, y, w] of a.counter.edges) if (x === s && !seen.includes(y)) walk(y, c + w, seen.concat(y));
  })('S', 0, ['S']);
  ok(r.status === 'found' && r.cost > Math.min(...costs), `${a.id} counterexample: got ${r.cost}, best ${Math.min(...costs)}`);
}

// 3. The advisor agrees with every practice problem.
for (const s of WS.SCENARIOS) {
  ok(s.options.includes(s.answer), s.id + ' options');
  const r = WS.advise(s.a);
  ok(r.top === s.answer, `${s.id}: advisor says ${r.top}, expected ${s.answer} ${JSON.stringify(r.fits.slice(0, 3).map((f) => [f.id, f.score]))}`);
}

// 4. Over every combination of answers: there is always a pick, and it never breaks a guarantee.
let combos = [{}];
for (const q of WS.QUESTIONS) combos = combos.flatMap((c) => q.opts.map(([v]) => Object.assign({}, c, { [q.id]: v })));
const tops = {};
for (const a of combos) {
  const r = WS.advise(a);
  ok(r.top, JSON.stringify(a));
  tops[r.top] = (tops[r.top] || 0) + 1;
  if (r.divert) continue;
  if (a.need === 'optimal') {
    ok(!['dfs', 'dls', 'greedy', 'wastar', 'beam'].includes(r.top), r.top + JSON.stringify(a));
    if (a.cost !== 'equal') ok(!['bfs', 'iddfs', 'bidir'].includes(r.top), r.top + JSON.stringify(a));
    if (a.h !== 'admissible') ok(!['astar', 'idastar', 'rbfs', 'sma'].includes(r.top), r.top + JSON.stringify(a));
  }
  if (a.depth === 'infinite') ok(r.top !== 'dfs', JSON.stringify(a));
}
// Daily punchline.
const year = Array.from({ length: WS.JOKES.length }, (_, i) => WS.jokeIndex(new Date(2026, 0, 1 + i)));
ok(new Set(year).size === WS.JOKES.length, 'no repeat until every joke is used');
ok(WS.jokeIndex(new Date(2026, 0, 1, 0, 1)) === WS.jokeIndex(new Date(2026, 0, 1, 23, 59)), 'same all day');
ok(new Set(WS.JOKES.map((j) => j.join())).size === WS.JOKES.length, 'no duplicate jokes');
ok(WS.JOKES.every((j) => j.length === 2 && j[0] && j[1] && j.join('').length < 125), 'jokes fit the headline');
console.log(n + ' checks passed over ' + combos.length + ' answer combinations');
console.log('Times recommended:', tops);

// 5. Lab overview, for a human to read against the notes in problems.js.
if (process.argv.includes('--lab')) for (const p of WS.PROBLEMS) {
  const P = p.build(7, 'normal');
  console.log('\n' + p.name);
  for (const id of WS.runnable) { const t = Date.now(), r = WS.run(id, P); console.log(id.padEnd(8), r.status.padEnd(7), String(r.cost && +r.cost.toFixed(1)).padEnd(8), 'exp', r.expanded, 'mem', r.peak, (Date.now() - t) + 'ms'); }
}
