/* Views and interaction. Views: #line, #choose, #compare, #lab, #practice, #about-<algorithm>. */
(function () {
  const WS = globalThis.WS, $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const main = $('#main');
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('ws-' + k)) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ws-' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const SKINS = ['lined', 'chalk', 'kraft', 'sticky'], TILTS = [-1.6, 1.2, -0.8, 1.9, -1.2];
  // b^d and b^(d/2) become real superscripts.
  const sup = (s) => s.replace(/\^\(([^()]+)\)/g, '<sup>$1</sup>').replace(/\^([a-zℓ]|[\d.]+)/g, '<sup>$1</sup>');
  const STAMP = { bfs: 'cheapest if costs are equal', iddfs: 'cheapest if costs are equal', bidir: 'cheapest if costs are equal', ucs: 'cheapest if none are negative', zeroone: 'cheapest if costs are 0 or 1',
    astar: 'cheapest if h is admissible', idastar: 'cheapest if h is admissible', rbfs: 'cheapest if h is admissible', sma: 'cheapest if it fits', wastar: 'within w of cheapest' };
  const PEGS = '<span class="peg"></span><span class="peg"></span>';
  const link = (id) => `<a href="#about-${id}">${WS.label(id)}</a>`;
  const sheet = (html, cls) => `<div class="hung">${PEGS}<div class="sheet stack ${cls || ''}">${html}</div></div>`;
  const head = (a, b, sub, acts) => `<div class="hero"><h1>${a}<br>${b}</h1><p class="sub">${sub}</p>${acts || ''}</div>`;

  /* Doodles: the shape of each search, drawn in 70x38. */
  const DOODLE = {
    bfs: 'M35 19h.1M27 19a8 8 0 1 0 16 0a8 8 0 1 0-16 0M18 19a17 17 0 1 0 34 0a17 17 0 1 0-34 0',
    dfs: 'M12 4L22 14L16 22L28 30L24 36M22 14L34 18M12 4L30 6',
    dls: 'M12 4L22 14L16 22L28 28M6 33H64',
    iddfs: 'M35 3L26 11H44ZM35 3L18 22H52ZM35 3L9 35H61Z',
    ucs: 'M8 30C12 8 26 4 36 8S62 14 60 28S20 40 8 30M24 24C26 14 44 14 46 24S26 32 24 24',
    zeroone: 'M8 12h54v14H8ZM22 12v14M36 12v14M50 12v14M4 19H0M66 19h4',
    bidir: 'M4 19a11 11 0 1 0 22 0a11 11 0 1 0-22 0M44 19a11 11 0 1 0 22 0a11 11 0 1 0-22 0M28 19H42M33 14L28 19L33 24M37 14L42 19L37 24',
    greedy: 'M4 32C20 28 30 22 44 10M36 9L46 8L46 18M56 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    astar: 'M35 3L40 14L52 15L43 23L46 35L35 28L24 35L27 23L18 15L30 14Z',
    wastar: 'M35 3L40 14L52 15L43 23L46 35L35 28L24 35L27 23L18 15L30 14ZM58 14l3 8l3-8l3 8l3-8',
    idastar: 'M6 34C10 26 14 26 18 34M6 34C14 14 26 14 34 34M6 34C18 2 46 2 62 34',
    rbfs: 'M12 6H48C60 6 60 18 48 18H24C12 18 12 30 24 30H56M50 24L56 30L50 36',
    sma: 'M8 6H62V34H8ZM8 20H62M26 6V34M44 6V34M48 24L58 31M58 24L48 31',
    beam: 'M6 19L62 4M6 19L62 34M6 19H62',
    bellman: 'M10 19H28M40 19H60M53 12L60 19L53 26M34 8V30',
    dstar: 'M4 30L22 20L32 28M32 28L38 8L64 12M28 16L40 30M40 16L28 30',
    ch: 'M6 32H64M6 32C20 2 50 2 64 32M6 32C12 18 26 18 34 32M34 32C42 18 56 18 64 32',
    alphabeta: 'M14 34H30M17 34V22L14 10H18V14H22V10H26V14H30V10L27 22V34M44 34H60M52 8L46 20H58ZM52 20V34',
    local: 'M4 34C14 34 14 18 22 18S30 28 38 22S46 4 54 4S60 20 66 30'
  };
  const doodle = (id) => `<svg viewBox="0 0 70 38" aria-hidden="true"><path d="${DOODLE[id]}"/></svg>`;

  function note(id, i, lines) {
    const label = WS.label(id);
    return `<a class="note ${SKINS[i % 4]}" style="--tilt:${TILTS[i % 5]}deg" href="#about-${id}"><span class="skin"></span><span class="peg"></span>
      <span class="big${label.length > 10 ? ' long' : ''}">${label}</span>${doodle(id)}${lines.map((l) => `<span class="txt">${sup(esc(l))}</span>`).join('')}</a>`;
  }
  const algoNote = (a, i) => note(a.id, i, [a.line, STAMP[a.id] || 'no promises']);

  /* ---------- The line ---------- */
  let day = WS.jokeIndex(new Date());
  function showToday() {
    const h = $('#today');
    if (!h) return;
    const today = WS.JOKES[day];
    h.replaceChildren(today[0], document.createElement('br'), today[1]);
    h.classList.toggle('wordy', today.join('').length > 75);
  }
  function refreshToday() { day = WS.jokeIndex(new Date()); showToday(); }
  function viewLine() {
    main.innerHTML = head('', '', 'Find out which search fits your problem.',
      '<div class="acts"><a class="btn" href="#choose">Help me choose</a><span>or</span><a class="btn" href="#practice">Test me</a></div>') +
      `<h2 class="line-title">Fourteen searches. Take one down to see its cost, its guarantee and where it is used.</h2>
      <div class="line">${WS.ALGOS.map(algoNote).join('')}</div>
      <h2 class="line-title">Sometimes the answer is none of those</h2>
      <div class="line">${Object.keys(WS.BEYOND).map((id, i) => note(id, i + 2, [WS.BEYOND[id].line])).join('')}</div>`;
    $('h1', main).id = 'today';
    showToday();
  }

  /* ---------- One algorithm ---------- */
  function counterSVG(a) {
    const G = a.counter, P = WS.graphProblem(G);
    const got = WS.run(a.id, P, { width: 1, w: 2, limit: 3 });
    let best = null;
    (function walk(s, c, p) {
      if (s === 'G') { if (!best || c < best.cost) best = { cost: c, path: p }; return; }
      for (const [x, y, w] of G.edges) if (x === s && !p.includes(y)) walk(y, c + w, p.concat(y));
    })('S', 0, ['S']);
    const on = (path, x, y) => path.some((s, i) => s === x && path[i + 1] === y);
    let svg = '';
    for (const [x, y, w] of G.edges) {
      const [x1, y1] = G.pos[x], [x2, y2] = G.pos[y], L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      const g = on(got.path, x, y), b = on(best.path, x, y);
      const col = g ? '#c2261c' : b ? '#1c6b3a' : '#8b93a5';
      const ex = x2 - ux * 19, ey = y2 - uy * 19;
      svg += `<path d="M${x1 + ux * 15} ${y1 + uy * 15}L${ex} ${ey}" fill="none" stroke="${col}" stroke-width="3"${b && !g ? ' stroke-dasharray="7 4"' : ''}/>
        <path d="M${ex + ux * 5} ${ey + uy * 5}L${ex - ux * 6 - uy * 5} ${ey - uy * 6 + ux * 5}L${ex - ux * 6 + uy * 5} ${ey - uy * 6 - ux * 5}Z" fill="${col}"/>
        <text x="${(x1 + x2) / 2 + uy * 13}" y="${(y1 + y2) / 2 - ux * 13 + 5}" text-anchor="middle">${String(w).replace('-', '−')}</text>`;
    }
    for (const k in G.pos) {
      const [x, y] = G.pos[k], below = y > 60;
      svg += `<circle cx="${x}" cy="${y}" r="14" fill="#fff" stroke="#1c2233" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle">${k}</text>`;
      if (G.h && k !== 'G' && k !== 'S') svg += `<text x="${x}" y="${below ? y + 30 : y - 19}" text-anchor="middle">h = ${G.h[k]}</text>`;
    }
    return `<svg class="cex" viewBox="0 -18 300 168" role="img" aria-label="Example graph">${svg}</svg>
      <p class="key"><span><i style="background:#c2261c"></i>Returned: ${got.path.join(' → ')}, cost ${String(got.cost).replace('-', '−')}</span><span><i style="background:#1c6b3a"></i>Cheapest (dashed): ${best.path.join(' → ')}, cost ${String(best.cost).replace('-', '−')}</span></p>`;
  }

  function viewAbout(id) {
    const a = WS.byId(id), b = WS.BEYOND[id];
    if (!a && !b) return viewLine();
    if (b) {
      main.innerHTML = `<p style="margin-bottom:14px"><a class="btn" href="#line">Back to the line</a></p>` +
        sheet(`<h2>${b.name}</h2><p class="story">${b.line}</p><div><h3>When and why</h3><p>${b.why}</p></div><div><h3>Where it is used</h3><p>${b.uses}</p></div>`);
      return;
    }
    const list = (xs) => `<ul>${xs.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const i = WS.ALGOS.indexOf(a), prev = WS.ALGOS[(i + 13) % 14], next = WS.ALGOS[(i + 1) % 14];
    main.innerHTML = `<div class="acts" style="margin:0 0 14px"><a class="btn" href="#line">Back to the line</a><a class="btn" href="#about-${prev.id}">← ${prev.short}</a><a class="btn" href="#about-${next.id}">${next.short} →</a></div>` +
      sheet(`<div><h2>${a.name}</h2><p class="story">${a.line}</p></div>
      <div class="two"><div><h3>Use it when</h3>${list(a.pick)}</div><div><h3>Skip it when</h3>${list(a.avoid)}</div></div>
      <div class="scroll"><table><tbody>
        <tr><th scope="row">Time</th><td>${sup(a.time)}</td></tr><tr><th scope="row">Memory</th><td>${sup(a.space)}</td></tr>
        <tr><th scope="row">On an explicit graph</th><td>${sup(a.graph)}</td></tr><tr><th scope="row">Finds a solution if one exists</th><td>${a.complete}</td></tr>
        <tr><th scope="row">Cheapest path</th><td>${a.optimal}</td></tr></tbody></table></div>
      <div class="two"><div class="stack"><div><h3>Why that guarantee</h3><p>${a.why}</p></div><div><h3>What hurts in practice</h3><p>${a.hurts}</p></div></div>
        <div><h3>When it misses the cheapest path</h3>${a.counter ? counterSVG(a) : ''}<p>${a.counterText}</p></div></div>
      <div><h3>Where it is used</h3><ul>${a.uses.map(([n, d]) => `<li><b>${n}.</b> ${d}</li>`).join('')}</ul></div>`);
  }

  /* ---------- Choose ---------- */
  let answers = Object.assign({}, WS.DEFAULTS, store.get('answers', {}));
  let example = '';
  function viewChoose() {
    main.innerHTML = head('Tell me your problem.', "I'll tell you who to call.", 'Change any answer and the pick updates.') +
      `<div class="choose">${sheet(`<div class="controls"><label>Start from an example<select id="ex" class="ink"><option value="">My own problem</option>${WS.SCENARIOS.map((s) => `<option value="${s.id}"${s.id === example ? ' selected' : ''}>${s.title}</option>`).join('')}</select></label></div>
      <p id="extext" class="small soft" hidden></p>
      ${WS.QUESTIONS.map((q) => `<fieldset id="f-${q.id}"><legend>${q.q}</legend><div class="opts">${q.opts.map(([v, l]) => `<label><input type="radio" name="${q.id}" id="${q.id}-${v}" value="${v}"${answers[q.id] === v ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>`).join('')}`)}
      <div id="verdict" aria-live="polite"></div></div>`;
    $$('.choose input').forEach((r) => r.addEventListener('change', () => { answers[r.name] = r.value; example = ''; $('#ex').value = ''; verdict(); }));
    $('#ex').addEventListener('change', (e) => {
      example = e.target.value;
      const s = WS.SCENARIOS.find((x) => x.id === example);
      if (s) answers = Object.assign({}, s.a);
      syncRadios(); verdict();
    });
    verdict();
  }
  function syncRadios() { $$('.choose input').forEach((r) => { r.checked = answers[r.name] === r.value; }); }
  function verdict() {
    store.set('answers', answers);
    const s = WS.SCENARIOS.find((x) => x.id === example), ex = $('#extext');
    ex.hidden = !s; ex.textContent = s ? s.text : '';
    const R = WS.advise(answers), top = R.divert ? null : R.fits[0], el = $('#verdict');
    const all = answers.kind !== 'path', off = { need: answers.kind === 'opponent' || answers.kind === 'config', cost: answers.need === 'any', h: answers.need === 'all', back: answers.need === 'all' };
    WS.QUESTIONS.forEach((q) => $('#f-' + q.id).classList.toggle('dim', q.id !== 'kind' && (all ? (off.need || answers.kind === 'changing' || answers.kind === 'repeated') : !!off[q.id])));
    let html;
    if (R.divert) {
      const b = WS.BEYOND[R.divert];
      html = `<div><p class="soft small">This one needs a different tool</p><p class="pickline">${b.name}</p><p>${b.line}</p></div><p>${b.why}</p>`;
      if (answers.kind === 'changing' || answers.kind === 'repeated' || R.divert === 'bellman') html += R.divert === 'bellman' ? '<p>If no cost is negative, change that answer to see the usual ranking.</p>' : `<p>For a single query on a fixed map, I would pick ${WS.divert(Object.assign({}, answers, { kind: 'path' })) ? link('bellman') : link(R.fits[0].id)}.</p>`;
    } else {
      html = `<div><p class="soft small">${top.status === 'good' ? 'Use' : 'Best available, with a catch'}</p><p class="pickline">${WS.label(top.id)}</p><p>${WS.byId(top.id).name}. ${WS.byId(top.id).line}. ${link(top.id).replace('>' + WS.label(top.id), '>See details')}</p></div>
      <ul>${top.pro.map((p) => `<li>${sup(p)}</li>`).join('')}${top.risk.map((p) => `<li><span class="tag risk">Catch:</span> ${sup(p)}</li>`).join('')}</ul>`;
      if (R.fits.length > 1) html += `<div><h3>Next in line</h3><ol class="rank">${R.fits.slice(1).map((f) => `<li>${link(f.id)} <span class="small">${f.risk.length ? `<span class="tag risk">Catch:</span> ${sup(f.risk.join('. '))}` : sup(f.pro[0] || '')}</span></li>`).join('')}</ol></div>`;
      html += `<details><summary>Ruled out (${R.out.length})</summary><ul class="rank" style="margin-top:10px">${R.out.map((f) => `<li>${link(f.id)} <span class="small">${f.no[0]}</span></li>`).join('')}</ul></details>`;
    }
    const flips = WS.flips(answers).filter((f) => f.q !== 'kind');
    if (flips.length) html += `<div><h3>What would change my mind</h3>${flips.map((f, i) => `<button type="button" class="flip" data-i="${i}"><span>${f.question} <em>${f.label}</em></span><b>${WS.label(f.top)}</b></button>`).join('')}</div>`;
    const picks = R.divert ? [R.divert] : R.fits.slice(0, 3).map((f) => f.id), place = ['use this', '2nd choice', '3rd choice'];
    el.innerHTML = `<div class="line picks">${picks.map((id, i) => note(id, [3, 0, 2][i], [place[i]])).join('')}</div>` + sheet(html);
    $$('.flip', el).forEach((b) => b.addEventListener('click', () => {
      const f = flips[b.dataset.i];
      answers[f.q] = f.v; example = ''; $('#ex').value = '';
      syncRadios(); verdict();
    }));
  }

  /* ---------- Compare ---------- */
  const CX = { b: 4, d: 12, m: 18, eps: 0.5, c: 12, ram: 16 };
  function logCosts() {
    const L = Math.log10(CX.b), lg = Math.log10, d = CX.d, floor = lg(d + 1);
    const inf = Math.max(floor, CX.eps * d * L), ucs = (1 + CX.c) * L, w = 3;
    return [
      ['bfs', d * L, d * L], ['dfs', CX.m * L, lg(CX.b * CX.m)], ['dls', d * L, lg(CX.b * d)], ['iddfs', d * L + lg(CX.b / (CX.b - 1)), lg(CX.b * d)],
      ['ucs', ucs, ucs], ['bidir', Math.max(floor, lg(2) + (d / 2) * L), Math.max(floor, lg(2) + (d / 2) * L)], ['greedy', CX.m * L, CX.m * L],
      ['astar', inf, inf], ['idastar', inf, lg(CX.b * d), '≥ '], ['rbfs', inf, lg(CX.b * d), '≥ '], ['sma', inf, Math.min(inf, lg(CX.ram * 1e6)), '≥ '],
      ['beam', Math.min(d * L + 1, w + L + lg(d)), Math.min(d * L + 1, w + L)]
    ];
  }
  const span = (lgn, base, units) => {
    for (const [name, size, limit] of units) { const v = 10 ** (lgn + base) / size; if (v < limit) return (v < 10 ? v.toPrecision(2) : Math.round(v).toLocaleString('en')) + ' ' + name; }
    return '';
  };
  const asTime = (l) => l > 24 ? 'longer than the universe' : l < 2.9 ? 'under 1 ms' : span(l, -6, [['ms', 1e-3, 1000], ['s', 1, 60], ['min', 60, 60], ['h', 3600, 24], ['days', 86400, 365], ['years', 31557600, 1e6], ['M years', 31557600e6, 1e7]]) || 'longer than the universe';
  const asMem = (l) => span(l, 3, [['kB', 1e3, 1000], ['MB', 1e6, 1000], ['GB', 1e9, 1000], ['TB', 1e12, 1000], ['PB', 1e15, 1000], ['EB', 1e18, 1000]]) || 'more than exists';
  const SLIDERS = [['b', 'Branching factor b', 2, 12, 1], ['d', 'Solution depth d', 2, 24, 1], ['m', 'Deepest branch m', 2, 40, 1], ['eps', 'Heuristic error (0 perfect, 1 useless)', 0, 1, 0.05], ['c', 'Optimal cost ÷ cheapest step', 2, 40, 1], ['ram', 'Your memory, GB', 1, 128, 1]];

  function viewCompare() {
    const mark = { yes: ['good', '✓ '], cond: ['risk', '~ '], no: ['no', '✗ '] };
    main.innerHTML = head('Everybody is optimal', 'until you ask under what conditions.', 'b is branching, d is solution depth, m is maximum depth, ℓ is the limit, w is beam width, ε is the cheapest step, δ is heuristic error.') +
      sheet(`<h2>Side by side</h2><div class="scroll"><table><thead><tr><th>Algorithm</th><th>Time</th><th>Memory</th><th>Cheapest path?</th><th>Always finds one?</th></tr></thead><tbody>
      ${WS.ALGOS.map((a) => `<tr><td>${link(a.id)}</td><td class="o">${sup(a.time.split(',')[0])}</td><td class="o">${sup(a.space)}</td><td><span class="tag ${mark[a.optTag][0]}">${mark[a.optTag][1]}</span>${a.optimal}</td><td>${a.complete}</td></tr>`).join('')}</tbody></table></div>`) +
      '<div style="height:40px"></div>' +
      sheet(`<h2>What the big-O feels like</h2><div class="controls">${SLIDERS.map(([k, l, lo, hi, st]) => `<label><span>${l}: <output id="o-${k}"></output></span><input type="range" id="s-${k}" min="${lo}" max="${hi}" step="${st}" value="${CX[k]}"></label>`).join('')}</div><div id="cx" class="stack"></div>
      <p class="small soft">Assumes 1 million states per second and 1 kB per state, counts the leading term only, and treats the space as a tree. Greedy shows its worst case, and a good heuristic usually does far better. A* and its relatives use b<sup>error × d</sup>. "≥" marks algorithms that also repeat work. Beam uses width 1,000. 0-1 BFS and weighted A* are left out because they have no useful tree formula.</p>`);
    SLIDERS.forEach(([k]) => $('#s-' + k).addEventListener('input', (e) => {
      CX[k] = +e.target.value;
      if (k === 'd' && CX.m < CX.d) CX.m = CX.d;
      if (k === 'm' && CX.m < CX.d) CX.d = CX.m;
      drawCx();
    }));
    drawCx();
  }
  function drawCx() {
    SLIDERS.forEach(([k]) => { $('#o-' + k).textContent = CX[k]; $('#s-' + k).value = CX[k]; });
    const rows = logCosts(), max = Math.max(2, Math.ceil(Math.max(...rows.map((r) => Math.max(r[1], r[2])))));
    const step = Math.max(1, Math.ceil(max / 5)), ticks = [];
    for (let t = 0; t <= max; t += step) ticks.push(t);
    const ram = Math.log10(CX.ram * 1e6);
    const axis = `<div class="crow axis"><b></b><div class="track">${ticks.map((t) => `<span style="left:${t / max * 100}%">${t ? '10<sup>' + t + '</sup>' : '1'}</span>`).join('')}</div><span></span></div>`;
    const n = (l) => l < 4 ? Math.round(10 ** l).toLocaleString('en') : '10^' + l.toFixed(1);
    const panel = (title, i, f, line) => `<div><h3>${title}</h3><div class="chart">${rows.map((r) => `<div class="crow" title="${WS.label(r[0])}: ${n(r[i])} states, ${f(r[i])}"><b>${WS.label(r[0])}</b><div class="track"><i style="width:${r[i] / max * 100}%"></i>${line && ram <= max ? `<u style="left:${ram / max * 100}%"></u>` : ''}</div><span class="val">${i === 1 ? r[3] || '' : ''}${f(r[i])}<span class="alt soft"> · ${sup(n(r[i]))}</span></span></div>`).join('')}${axis}</div></div>`;
    $('#cx').innerHTML = panel('Time (states expanded, log scale)', 1, asTime) + panel('Memory (states stored, log scale, red line is your memory)', 2, asMem, true);
  }

  /* ---------- Lab ---------- */
  const LAB = { p: 'terrain', mode: 'normal', seed: 7, sel: 'astar', res: null, P: null };
  function viewLab() {
    main.innerHTML = head('Big-O is a promise.', 'Here are the receipts.', 'Thirteen algorithms, one problem, counted as they run.') +
      sheet(`<div class="controls"><label>Problem<select id="lp" class="ink">${WS.PROBLEMS.map((p) => `<option value="${p.id}"${p.id === LAB.p ? ' selected' : ''}>${p.name}</option>`).join('')}</select></label>
      <label>Heuristic<select id="lh" class="ink">${[['normal', 'Normal'], ['none', 'None (h = 0)'], ['inflated', 'Inflated ×3']].map(([v, l]) => `<option value="${v}"${v === LAB.mode ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <button id="ln" class="ink" type="button">New instance</button></div><div id="lab" class="stack"></div>`);
    $('#lp').addEventListener('change', (e) => { LAB.p = e.target.value; runLab(); });
    $('#lh').addEventListener('change', (e) => { LAB.mode = e.target.value; runLab(); });
    $('#ln').addEventListener('click', () => { LAB.seed++; runLab(); });
    runLab();
  }
  let labRun = 0;
  function runLab() {
    const me = ++labRun, def = WS.PROBLEMS.find((p) => p.id === LAB.p), P = def.build(LAB.seed, LAB.mode), res = {}, ids = WS.runnable.slice();
    LAB.P = P;
    $('#lab').innerHTML = '<p>Running…</p>';
    (function step() {
      if (me !== labRun || !$('#lab')) return;
      const id = ids.shift();
      if (id) {
        res[id] = WS.run(id, P);
        $('#lab').firstElementChild.textContent = `Running ${WS.label(id)}…`;
        return setTimeout(step, 0);
      }
      LAB.res = res; drawLab(def);
    })();
  }
  function drawLab(def) {
    const { P, res } = LAB, best = res.ucs.cost, num = (x) => Number.isInteger(x) ? x.toLocaleString('en') : x.toFixed(1);
    const say = (r) => {
      if (r.status === 'budget') return ['no', '✗ Gave up at 200,000'];
      if (r.status === 'cutoff') return ['no', `✗ Not within ${P.limit}`];
      if (r.status === 'none') return ['no', '✗ No path'];
      const f = r.cost / best;
      if (f < 1 + 1e-9) return ['good', '✓ Cheapest'];
      return ['risk', f > 3 ? `~ ${num(Math.round(f * 10) / 10)}× the cheapest` : `~ ${Math.max(1, Math.round((f - 1) * 100))}% over`];
    };
    const pic = P.view.type === 'puzzle' ? `<div class="puz" aria-label="Starting board">${P.start.split('').map((c) => c === '0' ? '<span class="gap"></span>' : `<span>${c}</span>`).join('')}</div>` : '<canvas id="map" role="img" aria-label="Search map"></canvas>';
    const keyCost = P.view.type === 'grid' ? (def.id === 'rooms' ? '<span><i style="background:#3b3f4a"></i>Wall</span>' : def.id === 'walls' ? '<span><i style="background:#c9b79a"></i>Breakable wall</span>' : '<span><i style="background:#c9a97a"></i>Costlier ground is darker</span>') : '';
    const key = P.view.type === 'puzzle' ? '' : `<p class="key"><b id="mapname"></b><span><i style="background:#9dbcf2"></i>Expanded early</span><span><i style="background:#1c3690"></i>Expanded late</span><span><i style="background:#c2261c"></i>Path</span>${keyCost}</p>`;
    $('#lab').innerHTML = `<p>${def.detail}</p>${pic}${key}<p class="small soft">${P.view.type === 'puzzle' ? '' : 'Pick an algorithm in the table to see where it looked. '}DLS uses a limit of ${P.limit}, weighted A* uses w = 2, and beam uses width 10. DLS, IDDFS, IDA* and RBFS keep only the current path. SMA* is not run here.</p>
      <div class="scroll"><table><thead><tr><th>Algorithm</th><th>Result</th><th>Path cost</th><th>States expanded</th><th>Most states held</th></tr></thead><tbody>${WS.runnable.map((id) => { const r = res[id], [c, t] = say(r); return `<tr data-id="${id}"><td><button type="button" class="rowbtn">${WS.label(id)}</button></td><td><span class="tag ${c}">${t}</span></td><td class="num">${r.cost == null ? '–' : num(r.cost)}</td><td class="num">${num(r.expanded)}</td><td class="num">${num(r.peak)}</td></tr>`; }).join('')}</tbody></table></div>
      <div><h3>What to look for</h3><p>${def.notice}${LAB.mode === 'inflated' ? ' With the inflated heuristic, informed searches expand less and lose their guarantee.' : LAB.mode === 'none' ? ' With h = 0, A* is doing what UCS does.' : ''}</p></div>`;
    $$('.rowbtn').forEach((b) => b.addEventListener('click', () => { LAB.sel = b.closest('tr').dataset.id; drawMap(); }));
    drawMap();
  }
  function drawMap() {
    $$('#lab tbody tr').forEach((tr) => tr.classList.toggle('sel', tr.dataset.id === LAB.sel));
    const cv = $('#map');
    if (!cv) return;
    $('#mapname').textContent = WS.label(LAB.sel);
    const { P } = LAB, r = LAB.res[LAB.sel], v = P.view, W = cv.width = 1440, H = cv.height = 800, g = cv.getContext('2d');
    const shade = (t) => { const a = [157, 188, 242], b = [28, 54, 144]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`; };
    g.fillStyle = '#fdfcf4'; g.fillRect(0, 0, W, H);
    const at = v.type === 'grid' ? (s) => [(s % v.W + 0.5) * 40, (((s / v.W) | 0) + 0.5) * 40]
      : v.type === 'plane' ? (s) => { const [x, y] = s.split(',').map(Number); return [(x + 16.5) * 40, (y + 8.5) * 40]; }
        : (s) => [v.pts[s][0] / 36 * (W - 80) + 40, v.pts[s][1] / 20 * (H - 80) + 40];
    if (v.type === 'grid') for (let s = 0; s < v.cell.length; s++) {
      const [x, y] = at(s), c = v.cell[s];
      g.fillStyle = c === Infinity ? '#3b3f4a' : LAB.p === 'walls' ? (c ? '#c9b79a' : '#fdfcf4') : `rgb(${253 - (c - 1) * 8},${252 - (c - 1) * 12},${244 - (c - 1) * 18})`;
      g.fillRect(x - 20, y - 20, 40, 40);
    }
    if (v.type === 'plane') { g.strokeStyle = '#d5dfee'; for (let i = 0; i <= 36; i++) { g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40, H); g.moveTo(0, i * 40); g.lineTo(W, i * 40); g.stroke(); } }
    if (v.type === 'graph') { g.strokeStyle = '#a9b2c6'; g.lineWidth = 3; v.adj.forEach((es, s) => es.forEach((e) => { g.beginPath(); g.moveTo(...at(s)); g.lineTo(...at(e.s)); g.stroke(); })); }
    r.order.forEach((s, i) => {
      const [x, y] = at(s);
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) return;
      g.fillStyle = shade(r.order.length > 1 ? i / (r.order.length - 1) : 0);
      if (v.type === 'graph') { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } else g.fillRect(x - 12, y - 12, 24, 24);
    });
    if (r.path) { g.strokeStyle = '#fff'; for (const [c, w] of [['#fff', 14], ['#c2261c', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); r.path.forEach((s, i) => g[i ? 'lineTo' : 'moveTo'](...at(s))); g.stroke(); } }
    for (const [s, t] of [[P.start, 'S'], [P.goalState, 'G']]) { const [x, y] = at(s); g.fillStyle = '#ffec85'; g.strokeStyle = '#1c2233'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1c2233'; g.font = '700 26px Quicksand, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); }
  }

  /* ---------- Practice ---------- */
  let done = store.get('done', {}), qi = 0;
  function viewPractice() {
    const n = WS.SCENARIOS.length, first = WS.SCENARIOS.findIndex((s) => !(s.id in done));
    qi = first < 0 ? 0 : first;
    main.innerHTML = head('You know the theory.', 'Prove it on a Monday.', `${n} problems. Pick the search you would reach for.`) + '<div id="quiz"></div>';
    quiz();
  }
  function quiz() {
    const s = WS.SCENARIOS[qi], n = WS.SCENARIOS.length, picked = done[s.id];
    const right = WS.SCENARIOS.filter((x) => done[x.id] === x.answer).length, tried = Object.keys(done).length;
    let after = '';
    if (picked) {
      const R = WS.advise(s.a), j = !R.divert && R.out.concat(R.fits).find((x) => x.id === picked);
      const why = picked === s.answer ? '' : `<p><b>Why not ${WS.label(picked)}?</b> ${R.divert ? WS.BEYOND[R.divert].why : j && (j.no[0] || j.risk[0]) ? (j.no[0] || j.risk[0]) + '.' : `It would work, but ${WS.label(s.answer)} fits better here.`}</p>`;
      after = `<div class="stack"><p><span class="tag ${picked === s.answer ? 'good' : 'no'}">${picked === s.answer ? '✓ Right.' : '✗ Not this one.'}</span> I would use ${link(s.answer)}.</p>${why}
      <div><h3>The clues</h3><ul>${s.clues.map(([a, b]) => `<li><b>${a}:</b> ${b}</li>`).join('')}</ul></div></div>`;
    }
    $('#quiz').innerHTML = sheet(`<p class="soft small">Problem ${qi + 1} of ${n}. ${right} right out of ${tried} tried.</p><h2>${s.title}</h2><p class="story">${s.text}</p>
      <div class="answers">${s.options.map((o) => `<button type="button" class="ink ${picked ? (o === s.answer ? 'right' : o === picked ? 'wrong' : '') : ''}" data-o="${o}"${picked ? ' disabled' : ''}>${WS.label(o)}</button>`).join('')}</div>${after}
      <div class="controls"><button class="ink" id="qp" type="button">Previous</button><button class="ink" id="qn" type="button">Next</button>${picked ? '<button class="ink" id="qc" type="button">Open in Choose</button>' : ''}${tried ? '<button class="ink" id="qr" type="button">Start over</button>' : ''}</div>`);
    $$('.answers button').forEach((b) => b.addEventListener('click', () => { done[s.id] = b.dataset.o; store.set('done', done); quiz(); $('#qn').focus(); }));
    $('#qp').onclick = () => { qi = (qi + n - 1) % n; quiz(); };
    $('#qn').onclick = () => { qi = (qi + 1) % n; quiz(); };
    if ($('#qc')) $('#qc').onclick = () => { answers = Object.assign({}, s.a); example = s.id; location.hash = 'choose'; };
    if ($('#qr')) $('#qr').onclick = () => { done = {}; qi = 0; store.set('done', done); quiz(); };
  }

  /* ---------- Shell ---------- */
  // The nav joke is random and never the same as today's headline.
  let ji = day;
  const nextJoke = () => { const was = ji; while (ji === was || ji === day) ji = Math.floor(Math.random() * WS.JOKES.length); };
  const isLight = () => document.documentElement.dataset.theme === 'light';
  const tbtn = $('#theme');
  const labelTheme = () => { tbtn.title = isLight() ? 'Switch to dark mode' : 'Switch to light mode'; tbtn.setAttribute('aria-label', tbtn.title); };
  tbtn.addEventListener('click', () => {
    const next = isLight() ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    store.set('theme', next);
    labelTheme();
  });
  const tell = () => { $('#joke').textContent = WS.JOKES[ji].join(' '); };
  $('#joke').addEventListener('click', () => { nextJoke(); tell(); });
  const VIEWS = { line: viewLine, choose: viewChoose, compare: viewCompare, lab: viewLab, practice: viewPractice };
  function route(e) {
    const h = location.hash.slice(1) || 'line';
    if (h.startsWith('about-')) viewAbout(h.slice(6)); else (VIEWS[h] || viewLine)();
    $$('nav a').forEach((a) => {
      if (a.hash === '#' + (VIEWS[h] ? h : 'line')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    scrollTo({ top: 0, behavior: 'instant' });
    if (e) main.focus({ preventScroll: true });
  }
  addEventListener('hashchange', route);
  // A tab left open overnight picks up the new punchline when you come back to it.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshToday(); });
  nextJoke(); labelTheme(); tell(); route();
  // Fetch the other theme's background once idle, so switching is instant.
  addEventListener('load', () => setTimeout(() => { new Image().src = 'img/shreds-' + (isLight() ? 'dark' : 'light') + '.webp'; }, 300));
})();
