/* Rule-based advisor. Broken guarantees rule an algorithm out; practical costs lower its rank. */
(function () {
  const WS = (globalThis.WS = globalThis.WS || {});

  WS.QUESTIONS = [
    { id: 'kind', q: 'What kind of problem is it?', opts: [
      ['path', 'Find a path or sequence'], ['opponent', 'Play against an opponent'], ['config', 'Find a good arrangement'],
      ['changing', 'The map changes as I move'], ['repeated', 'Many queries, one fixed graph']] },
    { id: 'need', q: 'What do you need back?', opts: [
      ['optimal', 'The cheapest path'], ['near', 'Close to cheapest, fast'], ['any', 'Any solution'], ['all', 'Visit everything']] },
    { id: 'cost', q: 'What do steps cost?', opts: [
      ['equal', 'All the same'], ['binary', 'Only 0 or 1'], ['varied', 'Different, none negative'], ['negative', 'Some are negative']] },
    { id: 'h', q: 'Can you estimate the distance to the goal?', opts: [
      ['none', 'No'], ['admissible', 'Yes, never too high'], ['over', 'Yes, sometimes too high']] },
    { id: 'mem', q: 'Do the states you visit fit in memory?', opts: [['ok', 'Yes'], ['tight', 'No, far too many']] },
    { id: 'depth', q: 'How deep can branches go?', opts: [
      ['finite', 'Finite, depth unknown'], ['bounded', 'I know a depth limit'], ['infinite', 'Some never end']] },
    { id: 'dup', q: 'Do many routes lead to the same state?', opts: [['few', 'Rarely, like a tree'], ['many', 'Yes, like a grid or map']] },
    { id: 'back', q: 'Can you search backward from a known goal?', opts: [['yes', 'Yes'], ['no', 'No']] }
  ];
  WS.DEFAULTS = { kind: 'path', need: 'optimal', cost: 'varied', h: 'admissible', mem: 'ok', depth: 'finite', dup: 'many', back: 'yes' };

  const INFORMED = ['greedy', 'astar', 'wastar', 'idastar', 'rbfs', 'sma', 'beam'];
  const TIGHT_PENALTY = { bfs: 40, ucs: 35, zeroone: 40, bidir: 15, greedy: 25, astar: 35, wastar: 30 };
  const REPEATS = 'No visited table, so it repeats work on every route to the same state';

  function judge(id, a) {
    const out = { id, score: 0, no: [], risk: [], pro: [] };
    const no = (t) => out.no.push(t);
    const risk = (n, t) => { out.score -= n; out.risk.push(t); };
    const pro = (n, t) => { out.score += n; if (t) out.pro.push(t); };
    const informed = INFORMED.includes(id);
    const guarantee = a.need === 'optimal' || a.need === 'near';

    if (a.need === 'all') {
      if (id === 'dfs') pro(50, 'Visits everything with little bookkeeping, and its finish order gives you cycles and topological sorting');
      else if (id === 'bfs') pro(40, 'Visits everything in order of distance from the start');
      else if (id === 'dls' && a.depth === 'bounded') pro(30, 'Visits everything down to your limit');
      else if (id === 'dls' && a.depth === 'infinite') { pro(15); risk(0, 'Only reaches states within the limit you choose'); }
      else if (id === 'dls') no('You have no depth limit to give it');
      else if (id === 'iddfs') { pro(20); risk(0, 'Revisits shallow states on every pass'); }
      else if (id === 'ucs' && (a.cost === 'varied' || a.cost === 'binary')) pro(35, 'Visits everything in order of cost, giving the cheapest path to every state');
      else if (id === 'ucs') no(a.cost === 'negative' ? 'Negative costs break its ordering' : 'With equal costs it is BFS with a slower queue');
      else no('It aims at one goal, and you want full coverage');
    } else {
      if (informed && a.h === 'none') no('It needs a heuristic and you have none');
      else if (informed && guarantee && a.h === 'over' && a.need === 'optimal') no('Your heuristic can overestimate, so there is no optimality guarantee');
      else if (informed && guarantee && a.h === 'over' && ['idastar', 'rbfs', 'sma'].includes(id)) no('It works hard for a guarantee your heuristic cannot support');
      else if (a.need === 'optimal') {
        if (id === 'greedy') no('It ignores the cost already paid, so its path can be arbitrarily bad');
        if (id === 'wastar') no('It only promises a cost within a factor w of the optimum');
        if (id === 'beam') no('It throws candidates away and may discard the best path');
      }
      if (['bfs', 'iddfs', 'bidir'].includes(id) && guarantee && a.cost !== 'equal') no('It counts steps, and your steps have different costs');
      if (id === 'zeroone' && guarantee && !['equal', 'binary'].includes(a.cost)) no('It only works when every cost is 0 or 1');
      if (id === 'zeroone' && a.need === 'any') no('Any path will do, so cost order buys you nothing');
      if (['dfs', 'dls'].includes(id) && guarantee) no('It returns the first path it meets, with no bound on cost');
      if (id === 'dls' && !guarantee && a.depth !== 'bounded') no('You need to know a depth limit');
      if (id === 'bidir' && a.back === 'no') no('It needs a known goal and moves you can reverse');

      const ucsBase = a.cost === 'equal' ? 30 : a.cost === 'binary' ? 38 : 45;
      const zoBase = a.cost === 'binary' ? 55 : 25;
      out.score += ({
        optimal: { bfs: 40, iddfs: 35, ucs: ucsBase, zeroone: zoBase, bidir: 55, astar: 65, idastar: 45, rbfs: 40, sma: 35 },
        near: { bfs: 40, iddfs: 35, ucs: ucsBase, zeroone: zoBase, bidir: 55, astar: a.h === 'over' ? 58 : 60, wastar: a.h === 'over' ? 48 : 70,
          greedy: 45, beam: 42, idastar: 45, rbfs: 40, sma: 35 },
        any: { bfs: 35, dfs: 45, dls: 55, iddfs: 38, ucs: 15, bidir: 42, greedy: 65, wastar: 55, astar: 45, beam: 45, idastar: 40, rbfs: 38, sma: 35 }
      })[a.need][id] || 0;

      const adm = a.h === 'admissible';
      const say = {
        bfs: guarantee ? 'Equal costs, so the first path found is the cheapest' : 'Complete, and finds the fewest steps',
        dfs: 'Commits to one branch and can reach a solution without exploring widely',
        dls: 'Your known limit stops it going too deep, with memory linear in depth',
        iddfs: 'Finds the shallowest goal with memory linear in depth',
        ucs: guarantee ? 'Optimal for any non-negative costs, no heuristic needed' : '',
        zeroone: a.cost === 'binary' ? 'Optimal for 0/1 costs in linear time, with no priority queue' : '',
        bidir: 'Two half-depth searches of about b^(d/2) states each, where BFS needs b^d',
        greedy: 'Heads straight for the goal, usually with few expansions',
        astar: adm ? 'Optimal with your heuristic, and expands little more than it must' : 'Balances cost paid against estimated cost left',
        wastar: adm ? 'Usually far fewer expansions than A*, and the cost is at most w times the optimum' : 'Leans on the heuristic while still counting cost',
        idastar: adm ? 'Same optimal cost as A*, with memory linear in depth' : 'Guided by the heuristic, with memory linear in depth',
        rbfs: 'Best-first order with memory linear in depth',
        sma: 'Uses exactly the memory you give it and drops the worst leaves when full',
        beam: 'Frontier size is fixed by the beam width'
      }[id];
      if (say) out.pro.push(say);

      if (id === 'idastar' && guarantee && a.cost === 'varied') risk(15, 'Varied costs mean many tiny bound increases and repeated work');
      if (id === 'idastar' && guarantee && a.cost === 'binary') risk(5, 'Zero-cost steps make every pass larger');
      if (id === 'ucs' && guarantee && a.cost === 'equal') risk(0, 'Equal costs make it BFS with a slower queue');
      if (id === 'ucs' && a.need === 'any') risk(0, 'Spends effort on cost order you did not ask for');
      if (id === 'zeroone' && a.cost === 'equal') risk(0, 'With equal costs it does the same work as BFS');
      if (id === 'beam') risk(0, 'Incomplete: it can discard every route to the goal');
      if (id === 'greedy' && a.need === 'near') risk(0, 'No bound on how far from the cheapest the result is');
      if (id === 'astar' && a.h === 'over' && guarantee) risk(0, 'If the estimate is never more than k times too high, the cost is at most k times the optimum');
      if (id === 'wastar' && a.h === 'over' && guarantee) risk(0, 'Its factor-w guarantee needs an estimate that is never too high');
    }

    if (a.depth === 'infinite') {
      if (id === 'dfs') no('It can follow an endless branch and never return');
      if (id === 'greedy') risk(15, 'A misleading heuristic can pull it down an endless branch');
      if (a.need === 'any' && id === 'bfs') pro(15, 'Still finds the goal when some branches never end');
      if (a.need === 'any' && id === 'iddfs') pro(10, 'Still finds the goal when some branches never end');
      if ((id === 'zeroone' || id === 'ucs') && a.cost === 'binary') risk(5, 'An endless chain of free steps would trap it');
    }
    if (a.depth === 'bounded' && id === 'iddfs') out.score -= 5;

    if (a.mem === 'tight') {
      if (TIGHT_PENALTY[id]) risk(TIGHT_PENALTY[id], id === 'bidir' ? 'Still stores both frontiers, about b^(d/2) states' : 'It stores the states it reaches, and yours do not fit');
      if (id === 'idastar') pro(a.need === 'any' ? 20 : 40);
      if (id === 'rbfs') pro(a.need === 'any' ? 20 : 35);
      if (id === 'sma') pro(a.need === 'any' ? 20 : 33);
      if (id === 'beam') pro(30);
      if (id === 'iddfs' || id === 'dfs' || id === 'dls') pro(20);
    }
    if (a.dup === 'many') {
      if (id === 'iddfs' || id === 'rbfs') risk(10, REPEATS);
      if (id === 'idastar') risk(12, REPEATS);
      if (id === 'dls') risk(5, REPEATS);
      if (id === 'sma') out.score += 3;
      if (id === 'dfs' && a.mem === 'tight') risk(15, 'It needs a visited table here, which removes its memory advantage');
    }
    out.status = out.no.length ? 'no' : out.risk.length ? 'risk' : 'good';
    return out;
  }

  WS.divert = function (a) {
    if (a.kind === 'opponent') return 'alphabeta';
    if (a.kind === 'config') return 'local';
    if (a.kind === 'changing') return 'dstar';
    if (a.kind === 'repeated') return 'ch';
    if (a.cost === 'negative' && (a.need === 'optimal' || a.need === 'near')) return 'bellman';
    return null;
  };

  WS.advise = function (a) {
    const divert = WS.divert(a);
    const all = WS.ALGOS.map((x) => judge(x.id, a));
    const fits = all.filter((r) => r.status !== 'no').sort((x, y) => y.score - x.score);
    const out = all.filter((r) => r.status === 'no');
    return { divert, fits, out, top: divert || fits[0].id };
  };

  // Every single-answer change that would change the recommendation.
  WS.flips = function (a) {
    const top = WS.advise(a).top, list = [];
    for (const q of WS.QUESTIONS) for (const [v, label] of q.opts) {
      if (v === a[q.id]) continue;
      const t = WS.advise(Object.assign({}, a, { [q.id]: v })).top;
      if (t !== top) list.push({ q: q.id, v, label, question: q.q, top: t });
    }
    return list;
  };
})();
