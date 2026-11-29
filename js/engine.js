/* Instrumented search algorithms.
   Problem: { start, key(s), goal(s), succ(s) -> [{s, c}], h(s), goalState?, pred?(s) -> [state] }
   Memory model, matching how each algorithm is normally used:
   - BFS, DFS, UCS, 0-1 BFS, bidirectional, greedy, A*, weighted A*, beam keep a visited table.
   - DLS, IDDFS, IDA*, RBFS keep only the current path (plus its siblings). */
(function () {
  const WS = (globalThis.WS = globalThis.WS || {});
  class OutOfBudget extends Error {}

  class Heap {
    constructor() { this.a = []; this.seq = 0; }
    get size() { return this.a.length; }
    less(x, y) { return x.p !== y.p ? x.p < y.p : x.t !== y.t ? x.t < y.t : x.n < y.n; }
    push(p, t, v) {
      const a = this.a;
      let i = a.length;
      a.push({ p, t, v, n: this.seq++ });
      while (i) {
        const q = (i - 1) >> 1;
        if (!this.less(a[i], a[q])) break;
        [a[i], a[q]] = [a[q], a[i]];
        i = q;
      }
    }
    pop() {
      const a = this.a, top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          let m = i;
          const l = 2 * i + 1, r = l + 1;
          if (l < a.length && this.less(a[l], a[m])) m = l;
          if (r < a.length && this.less(a[r], a[m])) m = r;
          if (m === i) break;
          [a[i], a[m]] = [a[m], a[i]];
          i = m;
        }
      }
      return top.v;
    }
  }

  function tracker(P, budget) {
    const seen = new Set();
    return {
      expanded: 0, peak: 1, order: [],
      expand(s) {
        if (this.expanded >= budget) throw new OutOfBudget();
        this.expanded++;
        const k = P.key(s);
        if (!seen.has(k)) { seen.add(k); this.order.push(s); }
        return P.succ(s);
      },
      hold(n) { if (n > this.peak) this.peak = n; }
    };
  }

  const unwind = (n) => {
    const out = [];
    for (; n; n = n.p) out.push(n.s);
    return out.reverse();
  };

  function pathCost(P, path) {
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const k = P.key(path[i]);
      total += Math.min(...P.succ(path[i - 1]).filter((e) => P.key(e.s) === k).map((e) => e.c));
    }
    return total;
  }

  function bfs(P, T) {
    if (P.goal(P.start)) return [P.start];
    const seen = new Set([P.key(P.start)]), q = [{ s: P.start, p: null }];
    for (let i = 0; i < q.length; i++) {
      const n = q[i];
      for (const e of T.expand(n.s)) {
        const k = P.key(e.s);
        if (seen.has(k)) continue;
        seen.add(k);
        const child = { s: e.s, p: n };
        T.hold(seen.size);
        if (P.goal(e.s)) return unwind(child);
        q.push(child);
      }
    }
    return null;
  }

  function dfs(P, T) {
    const done = new Set(), stack = [{ s: P.start, p: null }];
    while (stack.length) {
      const n = stack.pop(), k = P.key(n.s);
      if (done.has(k)) continue;
      if (P.goal(n.s)) return unwind(n);
      done.add(k);
      const es = T.expand(n.s);
      for (let i = es.length - 1; i >= 0; i--) {
        if (!done.has(P.key(es[i].s))) stack.push({ s: es[i].s, p: n });
      }
      T.hold(done.size + stack.length);
    }
    return null;
  }

  // Returns a path, null (space exhausted) or 'cutoff'.
  function limited(P, T, limit) {
    const onPath = new Set(), path = [];
    let held = 0;
    function go(s, left) {
      path.push(s);
      if (P.goal(s)) return path.slice();
      if (left === 0) { path.pop(); return 'cutoff'; }
      const k = P.key(s);
      onPath.add(k);
      const es = T.expand(s);
      held += es.length;
      T.hold(held + 1);
      let cut = false;
      for (const e of es) {
        if (onPath.has(P.key(e.s))) continue;
        const r = go(e.s, left - 1);
        if (r === 'cutoff') cut = true;
        else if (r) return r;
      }
      held -= es.length;
      onPath.delete(k);
      path.pop();
      return cut ? 'cutoff' : null;
    }
    return go(P.start, limit);
  }

  function iddfs(P, T) {
    for (let l = 0; l < 5000; l++) {
      const r = limited(P, T, l);
      if (r !== 'cutoff') return r;
    }
    return null;
  }

  function bestFirst(P, T, prio, reopen) {
    const open = new Heap(), g = new Map(), closed = new Set();
    const h0 = P.h(P.start);
    g.set(P.key(P.start), 0);
    open.push(prio(0, h0), h0, { s: P.start, p: null, g: 0 });
    while (open.size) {
      const n = open.pop(), k = P.key(n.s);
      if (n.g > g.get(k) || closed.has(k)) continue;
      if (P.goal(n.s)) return unwind(n);
      closed.add(k);
      for (const e of T.expand(n.s)) {
        const ek = P.key(e.s), ng = n.g + e.c;
        if (g.has(ek) && (!reopen || ng >= g.get(ek))) continue;
        g.set(ek, ng);
        closed.delete(ek);
        const h = P.h(e.s);
        open.push(prio(ng, h), h, { s: e.s, p: n, g: ng });
      }
      T.hold(closed.size + open.size);
    }
    return null;
  }

  // "front" takes zero-cost pushes, "back" takes cost-1 pushes: together they act as the deque.
  function zeroOne(P, T) {
    const g = new Map([[P.key(P.start), 0]]), done = new Set();
    const front = [{ s: P.start, p: null, g: 0 }], back = [];
    let bi = 0;
    while (front.length || bi < back.length) {
      const n = front.length ? front.pop() : back[bi++], k = P.key(n.s);
      if (done.has(k) || n.g > g.get(k)) continue;
      if (P.goal(n.s)) return unwind(n);
      done.add(k);
      for (const e of T.expand(n.s)) {
        const ek = P.key(e.s), ng = n.g + e.c;
        if (g.has(ek) && ng >= g.get(ek)) continue;
        g.set(ek, ng);
        (e.c === 0 ? front : back).push({ s: e.s, p: n, g: ng });
      }
      T.hold(done.size + front.length + back.length - bi);
    }
    return null;
  }

  function bidirectional(P, T) {
    if (P.goal(P.start)) return [P.start];
    const pred = P.pred || ((s) => P.succ(s).map((e) => e.s));
    const F = new Map([[P.key(P.start), { s: P.start, p: null, d: 0 }]]);
    const B = new Map([[P.key(P.goalState), { s: P.goalState, p: null, d: 0 }]]);
    let fq = [...F.values()], bq = [...B.values()];
    while (fq.length && bq.length) {
      const fwd = fq.length <= bq.length;
      const q = fwd ? fq : bq, mine = fwd ? F : B, other = fwd ? B : F;
      const next = [];
      let best = null;
      for (const n of q) {
        const es = T.expand(n.s);
        for (const s of fwd ? es.map((e) => e.s) : pred(n.s)) {
          const k = P.key(s);
          if (mine.has(k)) continue;
          const c = { s, p: n, d: n.d + 1 };
          mine.set(k, c);
          next.push(c);
          // Finish the whole layer: the first meeting point is not always the shortest.
          if (other.has(k) && (!best || c.d + other.get(k).d < best.len)) {
            best = { len: c.d + other.get(k).d, k };
          }
        }
        T.hold(F.size + B.size);
      }
      if (best) {
        const left = unwind(F.get(best.k)), right = unwind(B.get(best.k)).reverse();
        return left.concat(right.slice(1));
      }
      if (fwd) fq = next; else bq = next;
    }
    return null;
  }

  function idastar(P, T) {
    const onPath = new Set(), path = [];
    let found = null, held = 0;
    function go(s, g, bound) {
      const f = g + P.h(s);
      if (f > bound + 1e-9) return f;
      path.push(s);
      if (P.goal(s)) { found = path.slice(); return f; }
      const k = P.key(s);
      onPath.add(k);
      const es = T.expand(s);
      held += es.length;
      T.hold(held + 1);
      let min = Infinity;
      for (const e of es) {
        if (onPath.has(P.key(e.s))) continue;
        const r = go(e.s, g + e.c, bound);
        if (found) return r;
        if (r < min) min = r;
      }
      held -= es.length;
      onPath.delete(k);
      path.pop();
      return min;
    }
    let bound = P.h(P.start);
    for (;;) {
      const r = go(P.start, 0, bound);
      if (found) return found;
      if (r === Infinity) return null;
      bound = r;
    }
  }

  function rbfs(P, T) {
    const onPath = new Set(), path = [];
    let held = 0;
    function go(s, g, f, limit) {
      path.push(s);
      if (P.goal(s)) return [path.slice(), f];
      const k = P.key(s);
      onPath.add(k);
      const kids = [];
      for (const e of T.expand(s)) {
        if (onPath.has(P.key(e.s))) continue;
        const ng = g + e.c;
        kids.push({ s: e.s, g: ng, f: Math.max(ng + P.h(e.s), f) });
      }
      held += kids.length;
      T.hold(held + 1);
      let out = [null, Infinity];
      while (kids.length) {
        kids.sort((a, b) => a.f - b.f);
        const b = kids[0];
        if (b.f > limit || b.f === Infinity) { out = [null, b.f]; break; }
        const alt = kids.length > 1 ? kids[1].f : Infinity;
        const r = go(b.s, b.g, b.f, Math.min(limit, alt));
        if (r[0]) return r;
        b.f = r[1];
      }
      held -= kids.length;
      onPath.delete(k);
      path.pop();
      return out;
    }
    return go(P.start, 0, P.h(P.start), Infinity)[0];
  }

  function beam(P, T, width) {
    if (P.goal(P.start)) return [P.start];
    const seen = new Set([P.key(P.start)]);
    let layer = [{ s: P.start, p: null, g: 0 }];
    while (layer.length) {
      const next = new Map();
      let win = null;
      for (const n of layer) {
        for (const e of T.expand(n.s)) {
          const k = P.key(e.s), g = n.g + e.c;
          if (seen.has(k)) continue;
          const c = { s: e.s, p: n, g, f: g + P.h(e.s) };
          if (P.goal(e.s)) { if (!win || g < win.g) win = c; continue; }
          if (!next.has(k) || g < next.get(k).g) next.set(k, c);
        }
      }
      T.hold(seen.size + next.size);
      if (win) return unwind(win);
      layer = [...next.values()].sort((a, b) => a.f - b.f).slice(0, width);
      for (const n of layer) seen.add(P.key(n.s));
    }
    return null;
  }

  const RUN = {
    bfs: (P, T) => bfs(P, T),
    dfs: (P, T) => dfs(P, T),
    dls: (P, T, o) => limited(P, T, o.limit),
    iddfs: (P, T) => iddfs(P, T),
    ucs: (P, T) => bestFirst(P, T, (g) => g, true),
    zeroone: (P, T) => zeroOne(P, T),
    bidir: (P, T) => bidirectional(P, T),
    greedy: (P, T) => bestFirst(P, T, (g, h) => h, false),
    astar: (P, T) => bestFirst(P, T, (g, h) => g + h, true),
    wastar: (P, T, o) => bestFirst(P, T, (g, h) => g + o.w * h, true),
    idastar: (P, T) => idastar(P, T),
    rbfs: (P, T) => rbfs(P, T),
    beam: (P, T, o) => beam(P, T, o.width)
  };

  WS.runnable = Object.keys(RUN);
  WS.run = function (id, P, opts) {
    const o = Object.assign({ budget: 200000, w: 2, width: 10, limit: P.limit || 20 }, opts);
    const T = tracker(P, o.budget);
    let path = null, status;
    try {
      path = RUN[id](P, T, o);
      if (path === 'cutoff') { path = null; status = 'cutoff'; }
      else status = path ? 'found' : 'none';
    } catch (e) {
      // RangeError means the recursion outgrew the call stack, which counts as giving up.
      if (!(e instanceof OutOfBudget) && !(e instanceof RangeError)) throw e;
      status = 'budget';
    }
    return { id, status, path, cost: path ? pathCost(P, path) : null, expanded: T.expanded, peak: T.peak, order: T.order };
  };

  // Small explicit graphs, used for the counterexamples.
  WS.graphProblem = function (G) {
    const adj = {}, rev = {};
    for (const [a, b, c] of G.edges) {
      (adj[a] = adj[a] || []).push({ s: b, c });
      (rev[b] = rev[b] || []).push(a);
    }
    return {
      start: 'S', goalState: 'G', key: (s) => s, goal: (s) => s === 'G',
      succ: (s) => adj[s] || [], pred: (s) => rev[s] || [], h: (s) => (G.h && G.h[s]) || 0
    };
  };
})();
