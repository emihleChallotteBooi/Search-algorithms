/* Lab problems. build(seed, mode) where mode is 'normal' | 'none' | 'inflated' (heuristic x3). */
(function () {
  const WS = (globalThis.WS = globalThis.WS || {});

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  WS.rng = rng;

  const H = (mode, f) => (mode === 'none' ? () => 0 : mode === 'inflated' ? (s) => 3 * f(s) : f);

  function grid(W, Ht, cell, start, goal, mode) {
    const open = (s) => cell[s] !== Infinity;
    const succ = (s) => {
      const x = s % W, y = (s / W) | 0, out = [];
      if (x < W - 1 && open(s + 1)) out.push({ s: s + 1, c: cell[s + 1] });
      if (y < Ht - 1 && open(s + W)) out.push({ s: s + W, c: cell[s + W] });
      if (x > 0 && open(s - 1)) out.push({ s: s - 1, c: cell[s - 1] });
      if (y > 0 && open(s - W)) out.push({ s: s - W, c: cell[s - W] });
      return out;
    };
    const gx = goal % W, gy = (goal / W) | 0;
    return {
      start, goalState: goal, key: (s) => s, goal: (s) => s === goal, succ, limit: 60,
      h: H(mode, (s) => Math.abs((s % W) - gx) + Math.abs(((s / W) | 0) - gy)),
      view: { type: 'grid', W, H: Ht, cell }
    };
  }

  function solvable(make, seed) {
    for (let i = 0; i < 200; i++) {
      const P = make(seed + i * 1000);
      if (WS.run('bfs', P).status === 'found') return P;
    }
    throw new Error('no solvable instance');
  }

  const W = 36, HT = 20, START = 9 * W + 3, GOAL = 10 * W + 32;

  WS.PROBLEMS = [
    {
      id: 'rooms', name: 'Obstacle grid', costs: 'equal',
      detail: 'Every step costs 1. The heuristic is Manhattan distance, which never overestimates.',
      notice: 'Compare A* with BFS on states expanded, then look at IDDFS and IDA*. A grid has a huge number of routes to the same cell, and algorithms without a visited table walk them again and again.',
      build: (seed, mode) => solvable((sd) => {
        const r = rng(sd), c = new Array(W * HT).fill(1);
        for (let i = 0; i < c.length; i++) if (r() < 0.28 && i !== START && i !== GOAL) c[i] = Infinity;
        return grid(W, HT, c, START, GOAL, mode);
      }, seed)
    },
    {
      id: 'terrain', name: 'Weighted terrain', costs: 'varied',
      detail: 'Entering a cell costs 1 to 9. Manhattan distance is still a safe estimate because the cheapest step costs 1.',
      notice: 'BFS and bidirectional BFS return the path with the fewest steps, which is rarely the cheapest here. UCS and A* agree on cost. A* saves less than on the plain grid because Manhattan distance is a loose estimate when steps cost up to 9.',
      build: (seed, mode) => {
        const r = rng(seed), c = [];
        const blobs = Array.from({ length: 16 }, () => [r() * W, r() * HT, 2 + r() * 4.5, 3 + r() * 6]);
        for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
          let v = 1;
          for (const [bx, by, rad, amp] of blobs) v += amp * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (rad * rad));
          c.push(Math.min(9, Math.round(v)));
        }
        return grid(W, HT, c, START, GOAL, mode);
      }
    },
    {
      id: 'walls', name: 'Breakable walls', costs: 'binary',
      detail: 'Open cells are free to enter and walls cost 1 to break. Manhattan distance overestimates here, because free steps make the true remaining cost smaller.',
      notice: '0-1 BFS gets the optimum with a plain deque. With the normal heuristic A* has no guarantee, because Manhattan distance overestimates. Switch the heuristic to none and A* becomes optimal again.',
      build: (seed, mode) => {
        const r = rng(seed), c = new Array(W * HT).fill(0);
        for (let i = 0; i < c.length; i++) if (r() < 0.46) c[i] = 1;
        c[START] = c[GOAL] = 0;
        return grid(W, HT, c, START, GOAL, mode);
      }
    },
    {
      id: 'roads', name: 'Road network', costs: 'varied',
      detail: '150 junctions. Road length is straight-line distance times a winding factor of 1 to 1.6. The heuristic is straight-line distance.',
      notice: 'Costs are real numbers, so almost every node has its own f value. IDA* raises its bound by tiny amounts and repeats most of the work each time, while A* handles the same graph easily.',
      build: (seed, mode) => solvable((sd) => {
        const r = rng(sd), N = 150, p = [];
        for (let i = 0; i < N; i++) {
          let best = null, bd = -1;
          for (let t = 0; t < 8; t++) {
            const q = [r() * 36, r() * 20];
            const d = p.length ? Math.min(...p.map((o) => Math.hypot(o[0] - q[0], o[1] - q[1]))) : 1;
            if (d > bd) { bd = d; best = q; }
          }
          p.push(best);
        }
        const D = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
        const adj = p.map(() => new Map());
        for (let i = 0; i < N; i++) {
          const near = p.map((_, j) => j).filter((j) => j !== i).sort((a, b) => D(i, a) - D(i, b)).slice(0, 4);
          for (const j of near) if (!adj[i].has(j)) {
            const c = D(i, j) * (1 + 0.6 * r());
            adj[i].set(j, c);
            adj[j].set(i, c);
          }
        }
        const closest = (x, y) => p.reduce((b, q, i) =>
          Math.hypot(q[0] - x, q[1] - y) < Math.hypot(p[b][0] - x, p[b][1] - y) ? i : b, 0);
        const start = closest(2, 4), goal = closest(34, 16);
        const E = adj.map((m) => [...m].map(([s, c]) => ({ s, c })));
        return {
          start, goalState: goal, key: (s) => s, goal: (s) => s === goal, succ: (s) => E[s],
          h: H(mode, (s) => D(s, goal)), limit: 40, view: { type: 'graph', pts: p, adj: E, W: 36, H: 20 }
        };
      }, seed)
    },
    {
      id: 'puzzle', name: '8-puzzle', costs: 'equal',
      detail: 'Scrambled so the shortest solution takes 16 moves. The heuristic is the sum of Manhattan distances.',
      notice: 'IDA* and RBFS hold a few dozen states while BFS holds thousands. The space is close to tree-like at this depth, so having no visited table costs little. DFS finds a solution that is absurdly long.',
      build: (seed, mode) => {
        const r = rng(seed), goalS = '123456780';
        const nb = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]];
        const move = (s, z, j) => { const a = s.split(''); a[z] = a[j]; a[j] = '0'; return a.join(''); };
        const succ = (s) => { const z = s.indexOf('0'); return nb[z].map((j) => ({ s: move(s, z, j), c: 1 })); };
        const seen = new Set([goalS]);
        let layer = [goalS];
        for (let d = 1; d <= 16; d++) {
          const nx = [];
          for (const s of layer) for (const e of succ(s)) if (!seen.has(e.s)) { seen.add(e.s); nx.push(e.s); }
          layer = nx;
        }
        const man = (s) => {
          let t = 0;
          for (let i = 0; i < 9; i++) {
            const v = +s[i];
            if (v) t += Math.abs((i % 3) - ((v - 1) % 3)) + Math.abs(((i / 3) | 0) - (((v - 1) / 3) | 0));
          }
          return t;
        };
        return {
          start: layer[Math.floor(r() * layer.length)], goalState: goalS, key: (s) => s,
          goal: (s) => s === goalS, succ, h: H(mode, man), limit: 18, view: { type: 'puzzle' }
        };
      }
    },
    {
      id: 'plane', name: 'Endless plane', costs: 'equal',
      detail: 'An unbounded grid with no edges and no walls. The goal is 4 right and 3 up. DFS always tries left first.',
      notice: 'DFS heads left and never comes back, which is what incomplete means in practice. Every other algorithm reaches the goal, and DLS only because it was given a limit.',
      build: (seed, mode) => ({
        start: '0,0', goalState: '4,3', key: (s) => s, goal: (s) => s === '4,3', limit: 8,
        succ: (s) => {
          const [x, y] = s.split(',').map(Number);
          return [[x - 1, y], [x, y - 1], [x + 1, y], [x, y + 1]].map((q) => ({ s: q.join(','), c: 1 }));
        },
        h: H(mode, (s) => { const [x, y] = s.split(',').map(Number); return Math.abs(4 - x) + Math.abs(3 - y); }),
        view: { type: 'plane' }
      })
    }
  ];
})();
