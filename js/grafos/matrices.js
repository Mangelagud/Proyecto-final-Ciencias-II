/**
 * js/grafos/matrices.js
 * Matrices de Grafos:
 * - Matriz de distancia y circuitos (MDC): distancias (Floyd + diámetro, radio, centro/bicentro,
 *   mediana y cintura), circuitos simples, circuitos fundamentales, conjuntos de corte y
 *   conjuntos de corte fundamentales (grafos ponderados dirigidos o no dirigidos).
 * - Matriz de incidencia y adyacencia (MIA): incidencia (1, -1, 0) y adyacencia de vértices
 *   y de aristas (1, -1, ±1, 0) con marcadores de signo en extremos (grafos sin peso).
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;
  const G = CC2.GraphCore;

  const DESC_MDC = {
    distancias: 'Calcula Floyd, tabla de caminos mínimos (V₁..Vₙ) y propiedades métricas (diámetro, radio, centro/bicentro, mediana y cintura).',
    circuitos: 'Enumera circuitos simples, elimina duplicados/contenidos y construye la matriz binaria de circuitos por arista (C₁..Cₖ).',
    circuitosFundamentales: 'Obtiene árbol de expansión (Kruskal), cuerdas, nulidad y genera la matriz binaria de circuitos fundamentales (CF₁..CFₖ).',
    cortes: 'Enumera conjuntos de corte minimales y construye la matriz binaria de conjuntos de corte (CC₁..CCₖ).',
    cortesFundamentales: 'A partir de ramas y cuerdas genera conjuntos de corte fundamentales (CCF₁..CCFₖ) y su matriz binaria.'
  };

  const DESC_MIA = {
    incidencia: 'Relaciona vértices (filas) contra aristas (columnas). Dirigido: 1 salida, -1 entrada, 0 no incide. No dirigido: 1 / 0.',
    adyacencia: 'Genera la matriz de adyacencia de vértices y la matriz de adyacencia de aristas (con signos 1, -1, ±1 en grafos dirigidos).'
  };

  const mkState = (matrixMode) => ({
    vertices: [],           // [{ id, x, y }]
    aristas: [],            // mdc: [{ inicio, fin, peso, etiqueta, dirigida }] | mia: [{ inicio, fin, etiqueta }]
    matrixMode,
    isDirected: true,
    hasResult: false,
    resHtml: 'Pulse <strong>Calcular</strong>.',
    tablaHtml: '<div class="text-xs text-slate-400 text-center py-6">Resultado pendiente de cálculo.</div>',
    hlOrigN: {}, hlOrigE: {}, hlResN: {}, hlResE: {},
    nodeSub: {}, edgeStartMap: {}, edgeEndMap: {},
    msg: null
  });

  const MAT = {
    mdc: mkState('distancias'),
    mia: mkState('incidencia')
  };

  function idxToLabel(index) {
    let n = index + 1, out = '';
    while (n > 0) {
      n -= 1;
      out = String.fromCharCode(97 + (n % 26)) + out;
      n = Math.floor(n / 26);
    }
    return out;
  }

  function autoLabel(edges) {
    const used = new Set(edges.map(e => e.etiqueta));
    let i = 0;
    while (used.has(idxToLabel(i))) i += 1;
    return idxToLabel(i);
  }

  function subNum(n) {
    const map = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
    return String(n).split('').map(d => map[d] || d).join('');
  }

  function isWeaklyConnected(vertices, edges) {
    if (!vertices.length) return false;
    const adj = {};
    vertices.forEach(v => { adj[v.id] = []; });
    edges.forEach(e => {
      if (adj[e.inicio] && adj[e.fin]) { adj[e.inicio].push(e.fin); adj[e.fin].push(e.inicio); }
    });
    const vis = new Set(), stk = [vertices[0].id];
    while (stk.length) {
      const u = stk.pop(); if (vis.has(u)) continue; vis.add(u);
      (adj[u] || []).forEach(w => { if (!vis.has(w)) stk.push(w); });
    }
    return vis.size === vertices.length;
  }

  function resetResult(mode) {
    const st = MAT[mode];
    st.hasResult = false;
    st.resHtml = 'Pulse <strong>Calcular</strong>.';
    st.tablaHtml = '<div class="text-xs text-slate-400 text-center py-6">Resultado pendiente de cálculo.</div>';
    st.hlResN = {}; st.hlResE = {}; st.nodeSub = {}; st.edgeStartMap = {}; st.edgeEndMap = {};
  }

  // ---- Renderizador D3 especializado (curvas bidireccionales, signos 1/-1 en extremos, •••) ----
  function renderMatD3(cid, vertices, edges, opts = {}) {
    const box = document.getElementById(cid);
    if (!box) return;
    box.innerHTML = '';

    const height = opts.height || 295;
    const directed = !!opts.directed;
    const hlN = opts.hlNodes || {}, hlE = opts.hlEdges || {};
    const nodeSub = opts.nodeSub || {}, sMap = opts.edgeStartMap || {}, eMap = opts.edgeEndMap || {};

    if (!vertices.length) {
      box.innerHTML = `<div class="h-full min-h-[${height}px] flex items-center justify-center text-xs text-slate-400 p-4 text-center">${opts.emptyText || 'Agregue vértices y aristas para visualizar.'}</div>`;
      return;
    }

    const MAX_V = 36;
    let truncated = false, hidden = 0, visV = vertices;
    if (vertices.length > MAX_V) {
      truncated = true;
      const sel = new Set([...vertices.slice(0, 14).map(v => v.id), ...Object.keys(hlN), ...vertices.slice(-4).map(v => v.id)]);
      visV = vertices.filter(v => sel.has(v.id));
      hidden = vertices.length - visV.length;
    }

    const width = Math.max(280, box.clientWidth || 350);
    const r = visV.length > 18 ? 14 : 17;
    const minX = r + 10, maxX = width - r - 10, minY = r + 10, maxY = height - r - 20;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const svg = d3.select(box).append('svg').attr('class', 'grafo-svg').attr('viewBox', `0 0 ${width} ${height}`).attr('preserveAspectRatio', 'xMidYMid meet');
    const safeId = cid.replace(/[^a-zA-Z0-9_-]/g, '_');

    if (directed) {
      const defs = svg.append('defs');
      [['base', '#64748B'], ['result', '#10B981'], ['mst', '#2563EB'], ['eval', '#F59E0B'], ['insert', '#10B981'], ['delete', '#EF4444'], ['cut', '#EF4444']].forEach(([sf, col]) => {
        defs.append('marker')
          .attr('id', `marr-${safeId}-${sf}`)
          .attr('viewBox', '0 0 10 10').attr('refX', 9).attr('refY', 5)
          .attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto')
          .append('path').attr('d', 'M 0 0 L 10 5 L 0 10 z').attr('fill', col);
      });
    }

    const nodes = visV.map((v, idx) => {
      const fb = G.nextPosition(idx, visV.length, width, height);
      v.x = clamp(Number.isFinite(v.x) ? v.x : fb.x, minX, maxX);
      v.y = clamp(Number.isFinite(v.y) ? v.y : fb.y, minY, maxY);
      return { ref: v, id: v.id, x: v.x, y: v.y, isEllipsis: false };
    });
    if (truncated) nodes.push({ ref: null, id: `••• (+${hidden})`, x: maxX - 32, y: maxY - 10, isEllipsis: true });

    const byId = {};
    nodes.forEach(n => { if (!n.isEllipsis) byId[n.id] = n; });

    const dirSet = new Set(edges.map(e => G.edgeKeyDir(e.inicio, e.fin)));
    const links = edges.map(e => ({
      inicio: e.inicio, fin: e.fin, etiqueta: e.etiqueta, peso: e.peso,
      signKey: `${G.edgeKeyDir(e.inicio, e.fin)}|${e.etiqueta}`,
      hasOpp: directed && dirSet.has(G.edgeKeyDir(e.fin, e.inicio)),
      source: byId[e.inicio], target: byId[e.fin]
    })).filter(l => l.source && l.target);

    const getHl = d => hlE[d.etiqueta] || null;
    const link = svg.append('g').selectAll('path').data(links).enter().append('path')
      .attr('class', d => {
        const h = getHl(d);
        if (h === 'result') return 'grafo-link g-edge-found';
        if (h) return `grafo-link g-edge-${h}`;
        return 'grafo-link';
      })
      .attr('marker-end', d => {
        if (!directed) return null;
        const h = getHl(d);
        return `url(#marr-${safeId}-${['result', 'mst', 'eval', 'insert', 'delete', 'cut'].includes(h) ? h : 'base'})`;
      });

    const edgeLabel = svg.append('g').selectAll('text.em').data(links).enter().append('text')
      .attr('class', 'grafo-edge-label').attr('text-anchor', 'middle').text(d => d.etiqueta || '');
    const sLabel = svg.append('g').selectAll('text.es').data(links).enter().append('text')
      .attr('class', 'grafo-edge-sign').attr('text-anchor', 'middle').text(d => sMap[d.signKey] || '');
    const eLabel = svg.append('g').selectAll('text.ee').data(links).enter().append('text')
      .attr('class', 'grafo-edge-sign').attr('text-anchor', 'middle').text(d => eMap[d.signKey] || '');

    const node = svg.append('g').selectAll('circle').data(nodes).enter().append('circle')
      .attr('class', d => d.isEllipsis ? 'grafo-node-ellipsis' : `grafo-node-circle${hlN[d.id] ? ` g-node-${hlN[d.id]}` : ''}`)
      .attr('r', d => d.isEllipsis ? r + 4 : r)
      .call(d3.drag().on('drag', (ev, d) => {
        if (d.isEllipsis) return;
        d.x = clamp(ev.x, minX, maxX); d.y = clamp(ev.y, minY, maxY);
        if (d.ref) { d.ref.x = d.x; d.ref.y = d.y; }
        update();
      }));

    const nodeLabel = svg.append('g').selectAll('text.nm').data(nodes).enter().append('text')
      .attr('class', d => d.isEllipsis ? 'text-[10px] font-mono font-bold fill-slate-600 pointer-events-none' : 'grafo-node-label')
      .attr('text-anchor', 'middle').attr('dy', '0.35em').text(d => d.id);

    const nodeSubEl = svg.append('g').selectAll('text.ns').data(nodes.filter(n => !n.isEllipsis)).enter().append('text')
      .attr('class', 'grafo-node-subtext').attr('text-anchor', 'middle');

    function geom(d) {
      const sx = d.source.x, sy = d.source.y, tx = d.target.x, ty = d.target.y;
      const dx = tx - sx, dy = ty - sy, dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist, nx = -uy, ny = ux;
      const pad = directed ? r + 3 : r + 1;
      if (!d.hasOpp) {
        const x1 = sx + ux * (r + 1), y1 = sy + uy * (r + 1), x2 = tx - ux * pad, y2 = ty - uy * pad;
        return {
          path: `M ${x1} ${y1} L ${x2} ${y2}`,
          lx: (x1 + x2) / 2 + nx * 9, ly: (y1 + y2) / 2 + ny * 9,
          sX: x1 + ux * 10 + nx * 10, sY: y1 + uy * 10 + ny * 10,
          eX: x2 - ux * 10 + nx * 10, eY: y2 - uy * 10 + ny * 10
        };
      }
      const off = Math.min(28, Math.max(18, dist * 0.16));
      const mx = (sx + tx) / 2 + nx * off, my = (sy + ty) / 2 + ny * off;
      const d1 = Math.hypot(mx - sx, my - sy) || 1, d2 = Math.hypot(tx - mx, ty - my) || 1;
      const ux1 = (mx - sx) / d1, uy1 = (my - sy) / d1, ux2 = (tx - mx) / d2, uy2 = (ty - my) / d2;
      const x1 = sx + ux1 * (r + 1), y1 = sy + uy1 * (r + 1), x2 = tx - ux2 * pad, y2 = ty - uy2 * pad;
      return {
        path: `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`,
        lx: 0.25 * x1 + 0.5 * mx + 0.25 * x2 + nx * 6, ly: 0.25 * y1 + 0.5 * my + 0.25 * y2 + ny * 6,
        sX: x1 + ux1 * 11 + nx * 9, sY: y1 + uy1 * 11 + ny * 9,
        eX: x2 - ux2 * 11 + nx * 9, eY: y2 - uy2 * 11 + ny * 9
      };
    }

    function update() {
      link.attr('d', d => geom(d).path);
      edgeLabel.attr('x', d => geom(d).lx).attr('y', d => geom(d).ly);
      sLabel.attr('x', d => geom(d).sX).attr('y', d => geom(d).sY);
      eLabel.attr('x', d => geom(d).eX).attr('y', d => geom(d).eY);
      node.attr('cx', d => d.x).attr('cy', d => d.y);
      nodeLabel.attr('x', d => d.x).attr('y', d => d.y);
      nodeSubEl.attr('x', d => d.x).attr('y', d => d.y + r + 12).text(d => nodeSub[d.id] || '');
    }
    update();

    if (truncated) {
      const b = document.createElement('div');
      b.className = 'px-2 py-1 bg-slate-100 border-t border-slate-200 text-[10px] font-mono text-slate-500 text-center';
      b.textContent = `Vista compacta: ${visV.length}/${vertices.length} vértices y ${links.length}/${edges.length} aristas (••• omitidos)`;
      box.appendChild(b);
    }
  }

  // ---- Tablas compactas (•••) ----
  function cellCls(val) {
    const s = String(val);
    if (s === '1') return 'mat-cell-pos';
    if (s === '-1') return 'mat-cell-neg';
    if (s === '&plusmn;1' || s === '±1') return 'mat-cell-pm';
    return 'text-slate-400';
  }

  function buildMatrixHtml(title, rLabels, cLabels, getCell, opts = {}) {
    const aRow = opts.activeRow ?? -1, aCol = opts.activeCol ?? -1;
    const limR = opts.limR ?? rLabels.length, limC = opts.limC ?? cLabels.length;
    if (!rLabels.length || !cLabels.length) {
      return `<div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-1.5 bg-slate-50 border-b text-xs font-display font-bold">${E.esc(title)}</div><div class="p-4 text-xs text-slate-400 text-center">Sin filas para mostrar.</div></div>`;
    }
    const rVis = E.compactIndices(rLabels.length, 12, aRow >= 0 ? [aRow] : []);
    const cVis = E.compactIndices(cLabels.length, 12, aCol >= 0 ? [aCol] : []);

    return `
      <div class="rounded-xl border border-slate-200 bg-white overflow-hidden mb-3 last:mb-0">
        <div class="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex justify-between text-xs font-display font-bold text-navy-900">
          <span>${E.esc(title)}</span>
          <span class="font-mono text-[10px] text-slate-400">${rLabels.length}×${cLabels.length}</span>
        </div>
        <div class="p-2 overflow-x-auto">
          <table class="cc2-matrix-table">
            <thead><tr><th></th>${cVis.map(c => c === -1 ? '<th>•••</th>' : `<th class="${c === aCol ? 'mat-pivot' : ''}">${E.esc(cLabels[c])}</th>`).join('')}</tr></thead>
            <tbody>${rVis.map(r => r === -1
              ? `<tr><th>•••</th>${cVis.map(() => '<td class="text-slate-300">⋮</td>').join('')}</tr>`
              : `<tr><th class="${r === aRow ? 'mat-pivot' : ''}">${E.esc(rLabels[r])}</th>${cVis.map(c => {
                if (c === -1) return '<td class="text-slate-300">•••</td>';
                if (r >= limR || c >= limC) return '<td class="text-slate-200">·</td>';
                const val = getCell(r, c);
                return `<td class="${r === aRow || c === aCol ? 'mat-pivot' : cellCls(val)}">${val}</td>`;
              }).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  function buildBinaryHtml(title, rows, edgeLabels, prefix, opts = {}) {
    const rLabels = rows.map((_, i) => `${prefix}${i + 1}`);
    const rSets = rows.map(r => new Set(r));
    return buildMatrixHtml(title, rLabels, edgeLabels, (r, c) => (rSets[r].has(edgeLabels[c]) ? '1' : '0'), opts);
  }

  function buildDistTableHtml(ids, dist, totals, ecc, activeIdx = -1, revealed = null) {
    const vis = E.compactIndices(ids.length, 8, activeIdx >= 0 ? [activeIdx] : []);
    const head1 = vis.map(i => i === -1 ? '<th>•••</th>' : `<th colspan="2" class="${i === activeIdx ? 'mat-pivot' : ''}">V${subNum(i + 1)} (${E.esc(ids[i])})</th>`).join('');
    const head2 = vis.map(i => i === -1 ? '<th>•••</th>' : `<th class="${i === activeIdx ? 'mat-pivot' : ''}">Vij</th><th class="${i === activeIdx ? 'mat-pivot' : ''}">mín.</th>`).join('');
    const rows = vis.map(j => j === -1
      ? `<tr>${vis.map(i => i === -1 ? '<td class="text-slate-300">⋱</td>' : '<td colspan="2" class="text-slate-300">⋮</td>').join('')}</tr>`
      : `<tr>${vis.map(i => {
        if (i === -1) return '<td class="text-slate-300">•••</td>';
        const show = !revealed || revealed.has(i);
        const cls = i === activeIdx ? 'bg-amber-50/70' : '';
        if (i === j) return `<td class="${cls}"></td><td class="${cls}"></td>`;
        const val = show ? (Number.isFinite(dist[i][j]) ? dist[i][j] : '') : '·';
        return `<td class="${cls} text-slate-500">V${i + 1}${j + 1}</td><td class="${cls} font-bold">${val}</td>`;
      }).join('')}</tr>`).join('');
    const totRow = `<tr class="bg-blue-50/50 font-semibold">${vis.map(i => i === -1 ? '<td>•••</td>' : `<td>Dist mín</td><td class="text-blue-800 font-bold">${(!revealed || revealed.has(i)) ? totals[i] : '·'}</td>`).join('')}</tr>`;
    const eccRow = `<tr class="bg-emerald-50/50 font-semibold">${vis.map(i => i === -1 ? '<td>•••</td>' : `<td>Excentricidad</td><td class="text-emerald-800 font-bold">${(!revealed || revealed.has(i)) ? (Number.isFinite(ecc[i]) ? ecc[i] : '') : '·'}</td>`).join('')}</tr>`;

    return `<div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-1.5 bg-slate-50 border-b text-xs font-display font-bold">Tabla de Distancias y Caminos Mínimos</div><div class="p-2 overflow-x-auto"><table class="cc2-matrix-table"><thead><tr>${head1}</tr><tr>${head2}</tr></thead><tbody>${rows}${totRow}${eccRow}</tbody></table></div></div>`;
  }

  // ---- Algoritmos teóricos exactos de matrices.js y matricesSinPeso.js ----
  function floydAll(st) {
    const ids = st.vertices.map(v => v.id), idx = {}, n = ids.length;
    ids.forEach((id, i) => { idx[id] = i; });
    const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
    st.aristas.forEach(e => {
      const i = idx[e.inicio], j = idx[e.fin];
      if (i === undefined || j === undefined) return;
      if (Number(e.peso) < d[i][j]) d[i][j] = Number(e.peso);
      if (!st.isDirected && Number(e.peso) < d[j][i]) d[j][i] = Number(e.peso);
    });
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (Number.isFinite(d[i][k]) && Number.isFinite(d[k][j]) && d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
    }
    return { ids, dist: d };
  }

  function simpleCycles(st) {
    const adj = {}; st.vertices.forEach(v => { adj[v.id] = []; });
    st.aristas.forEach(e => {
      if (adj[e.inicio]) adj[e.inicio].push({ to: e.fin, edge: e });
      if (!st.isDirected && adj[e.fin]) adj[e.fin].push({ to: e.inicio, edge: e });
    });
    const rots = a => a.map((_, i) => a.slice(i).concat(a.slice(0, i)));
    const canon = lbls => (st.isDirected ? rots(lbls) : rots(lbls).concat(rots(lbls.slice().reverse()))).map(x => x.join('|')).sort()[0];
    const map = new Map();
    st.vertices.forEach(sv => {
      const start = sv.id, pV = [start], pE = [], uE = new Set();
      function dfs(u) {
        (adj[u] || []).forEach(step => {
          const e = step.edge; if (uE.has(e.etiqueta)) return;
          if (step.to === start && pE.length > 1) {
            const lbls = pE.concat([e.etiqueta]), k = canon(lbls);
            if (!map.has(k)) map.set(k, lbls);
            return;
          }
          if (pV.includes(step.to)) return;
          pV.push(step.to); pE.push(e.etiqueta); uE.add(e.etiqueta);
          dfs(step.to);
          uE.delete(e.etiqueta); pE.pop(); pV.pop();
        });
      }
      dfs(start);
    });
    const all = Array.from(map.values());
    return all.filter((ci, i) => !all.some((cj, j) => i !== j && cj.length > ci.length && ci.every(x => cj.includes(x)))).sort((a, b) => a.length - b.length);
  }

  function kruskal(st) {
    const p = {}, rk = {}; st.vertices.forEach(v => { p[v.id] = v.id; rk[v.id] = 0; });
    const find = x => (p[x] !== x ? (p[x] = find(p[x])) : x);
    const unite = (a, b) => {
      const ra = find(a), rb = find(b); if (ra === rb) return false;
      if (rk[ra] < rk[rb]) p[ra] = rb; else if (rk[ra] > rk[rb]) p[rb] = ra; else { p[rb] = ra; rk[ra]++; }
      return true;
    };
    const sorted = st.aristas.slice().sort((a, b) => (a.peso !== b.peso ? a.peso - b.peso : a.etiqueta.localeCompare(b.etiqueta)));
    const branches = []; sorted.forEach(e => { if (unite(e.inicio, e.fin)) branches.push(e); });
    if (branches.length !== st.vertices.length - 1) throw new Error('No fue posible construir un árbol de expansión válido.');
    const bSet = new Set(branches.map(b => b.etiqueta));
    const chords = st.aristas.filter(e => !bSet.has(e.etiqueta));
    const treeAdj = {}; st.vertices.forEach(v => { treeAdj[v.id] = []; });
    branches.forEach(e => { treeAdj[e.inicio].push({ to: e.fin, edge: e }); treeAdj[e.fin].push({ to: e.inicio, edge: e }); });
    return { branches, chords, treeAdj };
  }

  function pathInTree(treeAdj, a, b) {
    const vis = new Set();
    function dfs(u, path) {
      if (u === b) return path; vis.add(u);
      for (const s of (treeAdj[u] || [])) {
        if (!vis.has(s.to)) { const r = dfs(s.to, path.concat([s.edge])); if (r) return r; }
      }
      return null;
    }
    return dfs(a, []);
  }

  function compCount(vertices, edges) {
    const adj = {}; vertices.forEach(v => { adj[v.id] = []; });
    edges.forEach(e => { if (adj[e.inicio] && adj[e.fin]) { adj[e.inicio].push(e.fin); adj[e.fin].push(e.inicio); } });
    const vis = new Set(); let c = 0;
    vertices.forEach(v => {
      if (vis.has(v.id)) return; c++;
      const stk = [v.id];
      while (stk.length) { const u = stk.pop(); if (vis.has(u)) continue; vis.add(u); adj[u].forEach(w => { if (!vis.has(w)) stk.push(w); }); }
    });
    return c;
  }

  function minimalCutSets(st) {
    if (st.aristas.length > 15) throw new Error('Máximo recomendado para búsqueda exhaustiva de cortes: 15 aristas.');
    const idxs = st.aristas.map((_, i) => i), cuts = [];
    const comb = (k, s, acc, out) => {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (let i = s; i < idxs.length; i++) { acc.push(idxs[i]); comb(k, i + 1, acc, out); acc.pop(); }
    };
    for (let k = 1; k <= st.aristas.length; k++) {
      const list = []; comb(k, 0, [], list);
      for (const c of list) {
        const rem = new Set(c), left = st.aristas.filter((_, i) => !rem.has(i));
        if (compCount(st.vertices, left) <= 1) continue;
        const lbls = c.map(i => st.aristas[i].etiqueta).sort();
        if (cuts.some(x => x.every(el => lbls.includes(el)))) continue;
        cuts.push(lbls);
      }
    }
    return cuts.sort((a, b) => a.length - b.length || a.join('|').localeCompare(b.join('|')));
  }

  function renderAll(mode) {
    const st = MAT[mode];
    const notEl = document.getElementById('matNotacion'), resEl = document.getElementById('matResBox'), tabEl = document.getElementById('matTablaBox');
    if (notEl) {
      const where = st.aristas.map(e => mode === 'mdc' ? `${E.esc(e.etiqueta)}=${e.peso}` : `${E.esc(e.etiqueta)}=${E.esc(e.inicio)}${st.isDirected ? '→' : '—'}${E.esc(e.fin)}`);
      notEl.innerHTML = `<div class="font-display font-bold text-xs text-navy-900 mb-1">G = {S, A} (${st.isDirected ? 'Dirigido' : 'No dirigido'})</div>
        <div class="font-mono text-[11px] text-slate-700"><strong>S</strong>={${G.formatVerticesCompact(st.vertices)}}<br><strong>A</strong>={${G.formatRepeatedCompact(st.aristas.map(e => e.etiqueta))}}${where.length ? `<br><span class="text-[10px] text-slate-500">Donde: {${where.slice(0, 14).join(', ')}${where.length > 14 ? ', •••' : ''}}</span>` : ''}</div>`;
    }
    if (resEl) resEl.innerHTML = `<div class="font-display font-bold text-xs text-emerald-800 mb-1">Resultado</div><div class="text-xs text-slate-700 max-h-40 overflow-y-auto">${st.resHtml}</div>`;
    if (tabEl) tabEl.innerHTML = st.tablaHtml;

    renderMatD3('matCanvasOrig', st.vertices, st.aristas, { directed: st.isDirected, hlNodes: st.hlOrigN, hlEdges: st.hlOrigE });
    renderMatD3('matCanvasRes', st.hasResult ? st.vertices : [], st.hasResult ? st.aristas : [], {
      directed: st.isDirected, hlNodes: st.hlResN, hlEdges: st.hlResE,
      nodeSub: st.nodeSub, edgeStartMap: st.edgeStartMap, edgeEndMap: st.edgeEndMap,
      emptyText: 'Pulse "Calcular" para animar la matriz y el grafo.'
    });
  }

  const API = {
    setMsg(mode, html, type) {
      MAT[mode].msg = { html, type };
      const el = document.getElementById('matStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(MAT[mode].msg);
    },
    setMode(mode, v) { E.cancelAll(); MAT[mode].matrixMode = v; resetResult(mode); CC2.App.refreshWorkspace(); },
    setDir(mode, v) { E.cancelAll(); MAT[mode].isDirected = !!v; resetResult(mode); CC2.App.refreshWorkspace(); },

    addVertex(mode) {
      E.cancelAll();
      const st = MAT[mode], inp = document.getElementById('matVInput'), id = G.norm(inp?.value);
      if (!id) return this.setMsg(mode, 'Ingrese un vértice válido.', 'warning');
      if (st.vertices.some(v => v.id === id)) return this.setMsg(mode, `"${E.esc(id)}" ya existe.`, 'warning');
      const p = G.nextPosition(st.vertices.length, st.vertices.length + 1);
      st.vertices.push({ id, x: p.x, y: p.y });
      if (inp) inp.value = '';
      resetResult(mode); st.hlOrigN = { [id]: 'insert' }; st.hlOrigE = {};
      const m = `Vértice <strong>"${E.esc(id)}"</strong> agregado.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Vértice', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { st.hlOrigN = {}; E.animating = false; renderAll(mode); }, E.delay(580));
    },

    delVertex(mode) {
      E.cancelAll();
      const st = MAT[mode], inp = document.getElementById('matVInput'), id = G.norm(inp?.value);
      if (!id || !st.vertices.some(v => v.id === id)) return this.setMsg(mode, 'El vértice no existe.', 'warning');
      const inc = {}; st.aristas.forEach(e => { if (e.inicio === id || e.fin === id) inc[e.etiqueta] = 'delete'; });
      st.hlOrigN = { [id]: 'delete' }; st.hlOrigE = inc; E.animating = true; renderAll(mode);
      E.schedule(() => {
        st.vertices = st.vertices.filter(v => v.id !== id);
        st.aristas = st.aristas.filter(e => e.inicio !== id && e.fin !== id);
        if (inp) inp.value = '';
        st.hlOrigN = {}; st.hlOrigE = {}; resetResult(mode);
        const m = `Vértice <strong>"${E.esc(id)}"</strong> eliminado.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Vértice', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(460));
    },

    addEdge(mode) {
      E.cancelAll();
      const st = MAT[mode];
      const uEl = document.getElementById('matAIni'), vEl = document.getElementById('matAFin'), dEl = document.getElementById('matADir'), pEl = document.getElementById('matAPeso'), nEl = document.getElementById('matANom');
      let inicio = G.norm(uEl?.value), fin = G.norm(vEl?.value), etiqueta = G.norm(nEl?.value);
      if (!inicio || !fin) return this.setMsg(mode, 'Ingrese ambos vértices.', 'warning');
      if (inicio === fin) return this.setMsg(mode, 'No se permiten lazos.', 'warning');
      if (!st.vertices.some(v => v.id === inicio) || !st.vertices.some(v => v.id === fin)) return this.setMsg(mode, 'Ambos vértices deben existir.', 'warning');
      if (st.isDirected && dEl && dEl.value === 'ba') [inicio, fin] = [fin, inicio];
      const dup = st.aristas.some(e => st.isDirected ? G.edgeKeyDir(e.inicio, e.fin) === G.edgeKeyDir(inicio, fin) : G.edgeKeyUnd(e.inicio, e.fin) === G.edgeKeyUnd(inicio, fin));
      if (dup) return this.setMsg(mode, 'La arista ya existe.', 'warning');
      let peso = null;
      if (mode === 'mdc') {
        const raw = (pEl?.value ?? '').trim(); peso = Number(raw);
        if (raw === '' || !Number.isFinite(peso)) return this.setMsg(mode, 'El peso debe ser numérico.', 'warning');
      }
      if (!etiqueta) etiqueta = autoLabel(st.aristas);
      if (st.aristas.some(e => e.etiqueta === etiqueta)) return this.setMsg(mode, `La etiqueta "${E.esc(etiqueta)}" ya existe.`, 'warning');
      st.aristas.push(mode === 'mdc' ? { inicio, fin, peso, etiqueta, dirigida: st.isDirected } : { inicio, fin, etiqueta });
      if (uEl) uEl.value = ''; if (vEl) vEl.value = ''; if (pEl) pEl.value = ''; if (nEl) nEl.value = '';
      resetResult(mode); st.hlOrigN = { [inicio]: 'eval', [fin]: 'eval' }; st.hlOrigE = { [etiqueta]: 'insert' };
      const m = `Arista <strong>${E.esc(etiqueta)}</strong> (${E.esc(inicio)}${st.isDirected ? '→' : '—'}${E.esc(fin)})${mode === 'mdc' ? ` peso ${peso}` : ''} agregada.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Arista', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { st.hlOrigN = {}; st.hlOrigE = {}; E.animating = false; renderAll(mode); }, E.delay(580));
    },

    delEdge(mode) {
      E.cancelAll();
      const st = MAT[mode];
      const uEl = document.getElementById('matAIni'), vEl = document.getElementById('matAFin'), dEl = document.getElementById('matADir'), nEl = document.getElementById('matANom');
      let inicio = G.norm(uEl?.value), fin = G.norm(vEl?.value), etiqueta = G.norm(nEl?.value);
      if (st.isDirected && dEl && dEl.value === 'ba') [inicio, fin] = [fin, inicio];
      const target = st.aristas.find(e => (etiqueta && !inicio && !fin) ? e.etiqueta === etiqueta : (st.isDirected ? G.edgeKeyDir(e.inicio, e.fin) === G.edgeKeyDir(inicio, fin) : G.edgeKeyUnd(e.inicio, e.fin) === G.edgeKeyUnd(inicio, fin)));
      if (!target) return this.setMsg(mode, 'Arista no encontrada.', 'warning');
      st.hlOrigE = { [target.etiqueta]: 'delete' }; E.animating = true; renderAll(mode);
      E.schedule(() => {
        st.aristas = st.aristas.filter(e => e.etiqueta !== target.etiqueta);
        if (uEl) uEl.value = ''; if (vEl) vEl.value = ''; if (nEl) nEl.value = '';
        st.hlOrigE = {}; resetResult(mode);
        const m = `Arista <strong>${E.esc(target.etiqueta)}</strong> eliminada.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Arista', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(460));
    },

    calculate(mode) {
      E.cancelAll();
      const st = MAT[mode], modKey = CC2.App.getModuleKey();
      if (!st.vertices.length || !st.aristas.length) return this.setMsg(mode, 'Ingrese vértices y aristas para operar.', 'warning');
      if (!isWeaklyConnected(st.vertices, st.aristas)) return this.setMsg(mode, 'El grafo debe ser conexo.', 'danger');

      try {
        E.animating = true; st.hasResult = true; st.nodeSub = {}; st.edgeStartMap = {}; st.edgeEndMap = {};
        const eLabels = st.aristas.map(e => e.etiqueta).sort();

        if (mode === 'mdc' && st.matrixMode === 'distancias') {
          const { ids, dist } = floydAll(st), n = ids.length, totals = [], ecc = [];
          for (let i = 0; i < n; i++) {
            let s = 0, mx = -1;
            for (let j = 0; j < n; j++) if (i !== j && Number.isFinite(dist[i][j])) { s += dist[i][j]; mx = Math.max(mx, dist[i][j]); }
            totals[i] = s; ecc[i] = mx < 0 ? Infinity : mx;
          }
          const finE = ecc.filter(Number.isFinite);
          const diam = finE.length ? Math.max(...finE) : Infinity, rad = finE.length ? Math.min(...finE) : Infinity;
          const centroIdx = ecc.map((v, i) => v === rad ? i : -1).filter(i => i >= 0);
          let medIdx = 0; for (let i = 1; i < n; i++) if (totals[i] < totals[medIdx]) medIdx = i;
          const cycs = simpleCycles(st), cint = cycs.length ? Math.min(...cycs.map(c => c.length)) : null;

          const rev = new Set(), anim = E.compactIndices(n, 8).filter(i => i >= 0);
          let t = E.delay(180);
          anim.forEach(vi => {
            E.schedule(() => {
              rev.add(vi); st.hlResN = { [ids[vi]]: 'eval' }; st.nodeSub[ids[vi]] = `e=${Number.isFinite(ecc[vi]) ? ecc[vi] : '∞'}`;
              st.tablaHtml = buildDistTableHtml(ids, dist, totals, ecc, vi, rev);
              st.resHtml = `Analizando V${subNum(vi + 1)} (${E.esc(ids[vi])}): Dist mín = <code>${totals[vi]}</code>, Exc = <code>${st.nodeSub[ids[vi]]}</code>.`;
              renderAll('mdc'); E.addLog(modKey, `V${subNum(vi + 1)}`, st.resHtml, 'step');
            }, t);
            t += E.delay(400);
          });
          E.schedule(() => {
            st.hlResN = {}; centroIdx.forEach(i => { st.hlResN[ids[i]] = 'active'; });
            const fmtI = v => Number.isFinite(v) ? String(v) : '&infin;';
            const cLbl = centroIdx.length === 2 ? 'Bicentro' : 'Centro';
            st.resHtml = `<div class="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[11px]">
              <div><strong>Diámetro:</strong> ${fmtI(diam)}</div><div><strong>Radio:</strong> ${fmtI(rad)}</div>
              <div><strong>${cLbl}:</strong> {${centroIdx.map(i => E.esc(ids[i])).join(', ')}}</div><div><strong>Mediana:</strong> ${E.esc(ids[medIdx])}</div>
              <div class="col-span-2"><strong>Cintura:</strong> ${cint === null ? 'No existe circuito' : `${cint} aristas`}</div></div>`;
            st.tablaHtml = buildDistTableHtml(ids, dist, totals, ecc, -1, null);
            this.setMsg('mdc', 'Matriz de distancias calculada.', 'success'); E.addLog(modKey, 'Resultado', `Diámetro=${fmtI(diam)}, Radio=${fmtI(rad)}.`, 'success');
            renderAll('mdc'); E.animating = false;
          }, t);
          return;
        }

        if (mode === 'mdc' && st.matrixMode === 'circuitos') {
          const cycs = simpleCycles(st);
          let t = E.delay(180);
          cycs.slice(0, 12).forEach((c, i) => {
            E.schedule(() => {
              st.hlResE = {}; c.forEach(l => { st.hlResE[l] = 'eval'; });
              st.resHtml = `Circuito <strong>C${i + 1}</strong> = {<code>${c.map(E.esc).join(', ')}</code>}.`;
              st.tablaHtml = buildBinaryHtml('Matriz de Circuitos', cycs, eLabels, 'C', { activeRow: i, limR: i + 1 });
              renderAll('mdc'); E.addLog(modKey, `C${i + 1}`, st.resHtml, 'step');
            }, t);
            t += E.delay(420);
          });
          E.schedule(() => {
            st.hlResE = {};
            st.resHtml = `<strong>Circuitos (${cycs.length}):</strong><br><span class="font-mono text-[11px]">${cycs.length ? cycs.slice(0, 16).map((c, i) => `C${i + 1}={${c.join(', ')}}`).join('<br>') : 'Sin circuitos simples.'}</span>`;
            st.tablaHtml = buildBinaryHtml('Matriz de Circuitos', cycs, eLabels, 'C');
            this.setMsg('mdc', `Matriz de circuitos generada (${cycs.length}×${eLabels.length}).`, 'success');
            renderAll('mdc'); E.animating = false;
          }, t);
          return;
        }

        if (mode === 'mdc' && st.matrixMode === 'circuitosFundamentales') {
          const tr = kruskal(st);
          const rows = tr.chords.map(c => [c.etiqueta].concat((pathInTree(tr.treeAdj, c.inicio, c.fin) || []).map(e => e.etiqueta)));
          const bHl = {}; tr.branches.forEach(b => { bHl[b.etiqueta] = 'mst'; });
          let t = E.delay(200);
          rows.slice(0, 12).forEach((r, i) => {
            E.schedule(() => {
              st.hlResE = { ...bHl }; r.forEach(l => { st.hlResE[l] = l === tr.chords[i].etiqueta ? 'result' : 'eval'; });
              st.resHtml = `Cuerda <strong>${E.esc(tr.chords[i].etiqueta)}</strong> → <strong>CF${i + 1}</strong> = {<code>${r.join(', ')}</code>}.`;
              st.tablaHtml = buildBinaryHtml('Circuitos Fundamentales', rows, eLabels, 'CF', { activeRow: i, limR: i + 1 });
              renderAll('mdc'); E.addLog(modKey, `CF${i + 1}`, st.resHtml, 'step');
            }, t);
            t += E.delay(440);
          });
          E.schedule(() => {
            st.hlResE = {}; tr.chords.forEach(c => { st.hlResE[c.etiqueta] = 'result'; });
            st.resHtml = `<strong>Cuerdas:</strong> {${tr.chords.map(c => c.etiqueta).join(', ')}} · <strong>Nulidad:</strong> ${tr.chords.length}<br><span class="font-mono text-[11px]">${rows.map((r, i) => `CF${i + 1}={${r.join(', ')}}`).join('<br>') || 'No existen'}</span>`;
            st.tablaHtml = buildBinaryHtml('Circuitos Fundamentales', rows, eLabels, 'CF');
            this.setMsg('mdc', `Circuitos fundamentales calculados (Nulidad=${tr.chords.length}).`, 'success');
            renderAll('mdc'); E.animating = false;
          }, t);
          return;
        }

        if (mode === 'mdc' && st.matrixMode === 'cortes') {
          const cuts = minimalCutSets(st);
          let t = E.delay(180);
          cuts.slice(0, 12).forEach((c, i) => {
            E.schedule(() => {
              st.hlResE = {}; c.forEach(l => { st.hlResE[l] = 'cut'; });
              st.resHtml = `Corte minimal <strong>CC${i + 1}</strong> = {<code>${c.join(', ')}</code>}.`;
              st.tablaHtml = buildBinaryHtml('Conjuntos de Corte', cuts, eLabels, 'CC', { activeRow: i, limR: i + 1 });
              renderAll('mdc'); E.addLog(modKey, `CC${i + 1}`, st.resHtml, 'step');
            }, t);
            t += E.delay(420);
          });
          E.schedule(() => {
            st.hlResE = {};
            st.resHtml = `<strong>Conjuntos de corte (${cuts.length}):</strong><br><span class="font-mono text-[11px]">${cuts.slice(0, 16).map((c, i) => `CC${i + 1}={${c.join(', ')}}`).join('<br>')}</span>`;
            st.tablaHtml = buildBinaryHtml('Conjuntos de Corte', cuts, eLabels, 'CC');
            this.setMsg('mdc', `Conjuntos de corte generados (${cuts.length}×${eLabels.length}).`, 'success');
            renderAll('mdc'); E.animating = false;
          }, t);
          return;
        }

        if (mode === 'mdc' && st.matrixMode === 'cortesFundamentales') {
          const tr = kruskal(st);
          const rows = tr.branches.map(b => {
            const adj = {}; st.vertices.forEach(v => { adj[v.id] = []; });
            tr.branches.forEach(e => { if (e.etiqueta !== b.etiqueta) { adj[e.inicio].push(e.fin); adj[e.fin].push(e.inicio); } });
            const compA = new Set(), stk = [b.inicio];
            while (stk.length) { const u = stk.pop(); if (compA.has(u)) continue; compA.add(u); adj[u].forEach(w => { if (!compA.has(w)) stk.push(w); }); }
            const r = [b.etiqueta];
            tr.chords.forEach(c => { if (compA.has(c.inicio) !== compA.has(c.fin)) r.push(c.etiqueta); });
            return { branch: b.etiqueta, compA, r };
          });
          const rawRows = rows.map(x => x.r);
          let t = E.delay(180);
          rows.slice(0, 12).forEach((item, i) => {
            E.schedule(() => {
              st.hlResN = {}; st.vertices.forEach(v => { st.hlResN[v.id] = item.compA.has(v.id) ? 'active' : 'eval'; });
              st.hlResE = {}; item.r.forEach(l => { st.hlResE[l] = l === item.branch ? 'cut' : 'eval'; });
              st.resHtml = `Rama <strong>${E.esc(item.branch)}</strong> → <strong>CCF${i + 1}</strong> = {<code>${item.r.join(', ')}</code>}.`;
              st.tablaHtml = buildBinaryHtml('Conjuntos de Corte Fundamentales', rawRows, eLabels, 'CCF', { activeRow: i, limR: i + 1 });
              renderAll('mdc'); E.addLog(modKey, `CCF${i + 1}`, st.resHtml, 'step');
            }, t);
            t += E.delay(440);
          });
          E.schedule(() => {
            st.hlResN = {}; st.hlResE = {}; tr.branches.forEach(b => { st.hlResE[b.etiqueta] = 'result'; });
            st.resHtml = `<strong>Ramas:</strong> {${tr.branches.map(b => b.etiqueta).join(', ')}} · <strong>Rango:</strong> ${tr.branches.length}<br><span class="font-mono text-[11px]">${rawRows.map((r, i) => `CCF${i + 1}={${r.join(', ')}}`).join('<br>')}</span>`;
            st.tablaHtml = buildBinaryHtml('Conjuntos de Corte Fundamentales', rawRows, eLabels, 'CCF');
            this.setMsg('mdc', `CCF calculados (Rango=${tr.branches.length}).`, 'success');
            renderAll('mdc'); E.animating = false;
          }, t);
          return;
        }

        // ---- MIA: Incidencia y Adyacencia ----
        const vLabels = st.vertices.map(v => v.id), edgeLabels = st.aristas.map(e => e.etiqueta);
        if (st.matrixMode === 'incidencia') {
          const getC = (i, j) => {
            const v = vLabels[i], e = st.aristas[j];
            if (!st.isDirected) return (e.inicio === v || e.fin === v) ? '1' : '0';
            return e.inicio === v ? '1' : (e.fin === v ? '-1' : '0');
          };
          let t = E.delay(180);
          E.compactIndices(edgeLabels.length, 8).filter(i => i >= 0).forEach(ci => {
            E.schedule(() => {
              const e = st.aristas[ci];
              st.hlResN = { [e.inicio]: 'insert', [e.fin]: st.isDirected ? 'delete' : 'insert' };
              st.hlResE = { [e.etiqueta]: 'eval' };
              st.resHtml = `Columna <strong>${E.esc(e.etiqueta)}</strong> (${E.esc(e.inicio)}${st.isDirected ? '→' : '—'}${E.esc(e.fin)}).`;
              st.tablaHtml = buildMatrixHtml('Matriz de Incidencia', vLabels, edgeLabels, getC, { activeCol: ci, limC: ci + 1 });
              renderAll('mia'); E.addLog(modKey, `Col ${E.esc(e.etiqueta)}`, st.resHtml, 'step');
            }, t);
            t += E.delay(380);
          });
          E.schedule(() => {
            st.hlResN = {}; st.hlResE = {}; st.aristas.forEach(e => { st.hlResE[e.etiqueta] = 'result'; });
            st.resHtml = `<strong>Matriz de incidencia completada</strong> (${vLabels.length}×${edgeLabels.length}).`;
            st.tablaHtml = buildMatrixHtml('Matriz de Incidencia', vLabels, edgeLabels, getC);
            this.setMsg('mia', 'Matriz de incidencia generada.', 'success');
            renderAll('mia'); E.animating = false;
          }, t);
          return;
        }

        // Adyacencia (vértices + aristas)
        const encSign = (p, n) => (p && n ? '&plusmn;1' : p ? '1' : n ? '-1' : '0');
        const incS = (e, v) => (e.inicio === v ? 1 : (e.fin === v ? -1 : 0));
        const getV = (i, j) => {
          if (i === j) return '0';
          const a = vLabels[i], b = vLabels[j];
          if (!st.isDirected) return st.aristas.some(e => G.edgeKeyUnd(e.inicio, e.fin) === G.edgeKeyUnd(a, b)) ? '1' : '0';
          return encSign(st.aristas.some(e => e.inicio === a && e.fin === b), st.aristas.some(e => e.inicio === b && e.fin === a));
        };
        const getE = (i, j) => {
          if (i === j) return '0';
          const a = st.aristas[i], b = st.aristas[j];
          if (!st.isDirected) return (a.inicio === b.inicio || a.inicio === b.fin || a.fin === b.inicio || a.fin === b.fin) ? '1' : '0';
          const sh = [];
          if (a.inicio === b.inicio || a.inicio === b.fin) sh.push(a.inicio);
          if (a.fin === b.inicio || a.fin === b.fin) sh.push(a.fin);
          if (!sh.length) return '0';
          let pos = false, neg = false, mix = false;
          sh.forEach(v => {
            const sA = incS(a, v), sB = incS(b, v);
            if (sA === 1 && sB === 1) pos = true;
            else if (sA === -1 && sB === -1) neg = true;
            else if (sA * sB === -1) mix = true;
          });
          return mix ? '&plusmn;1' : encSign(pos, neg);
        };

        if (st.isDirected) {
          st.aristas.forEach(e => {
            const k = `${G.edgeKeyDir(e.inicio, e.fin)}|${e.etiqueta}`;
            st.edgeStartMap[k] = '1'; st.edgeEndMap[k] = '-1';
          });
        }

        let t = E.delay(180);
        E.compactIndices(vLabels.length, 6).filter(i => i >= 0).forEach(ri => {
          E.schedule(() => {
            st.hlResN = { [vLabels[ri]]: 'eval' }; st.hlResE = {};
            st.resHtml = `Adyacencia de vértices → fila <strong>${E.esc(vLabels[ri])}</strong>.`;
            st.tablaHtml = buildMatrixHtml('Adyacencia de Vértices', vLabels, vLabels, getV, { activeRow: ri, limR: ri + 1 });
            renderAll('mia');
          }, t);
          t += E.delay(340);
        });
        E.compactIndices(edgeLabels.length, 6).filter(i => i >= 0).forEach(ri => {
          E.schedule(() => {
            st.hlResN = {}; st.hlResE = { [edgeLabels[ri]]: 'eval' };
            st.resHtml = `Adyacencia de aristas → fila <strong>${E.esc(edgeLabels[ri])}</strong>.`;
            st.tablaHtml = buildMatrixHtml('Adyacencia de Vértices', vLabels, vLabels, getV) +
              buildMatrixHtml('Adyacencia de Aristas', edgeLabels, edgeLabels, getE, { activeRow: ri, limR: ri + 1 });
            renderAll('mia');
          }, t);
          t += E.delay(340);
        });
        E.schedule(() => {
          st.hlResN = {}; st.hlResE = {}; st.aristas.forEach(e => { st.hlResE[e.etiqueta] = 'result'; });
          st.resHtml = '<strong>Matrices de adyacencia de vértices y aristas completadas.</strong>';
          st.tablaHtml = buildMatrixHtml('Adyacencia de Vértices', vLabels, vLabels, getV) + buildMatrixHtml('Adyacencia de Aristas', edgeLabels, edgeLabels, getE);
          this.setMsg('mia', 'Matrices de adyacencia generadas.', 'success'); E.addLog(modKey, 'Adyacencia', st.resHtml, 'success');
          renderAll('mia'); E.animating = false;
        }, t);
      } catch (err) {
        E.animating = false;
        this.setMsg(mode, err.message || 'Error al calcular.', 'danger');
      }
    },

    clear(mode) {
      L.confirm('Limpiar matrices', '¿Desea limpiar el grafo y las matrices calculadas?', 'Limpiar', true, () => {
        E.cancelAll(); MAT[mode].vertices = []; MAT[mode].aristas = []; resetResult(mode);
        this.setMsg(mode, 'Estructura limpiada.', 'info'); renderAll(mode);
      });
    },

    save(mode) {
      const st = MAT[mode]; if (!st.vertices.length) return this.setMsg(mode, 'No hay grafo para guardar.', 'warning');
      const payload = { tipo: mode === 'mdc' ? 'matrices_grafo' : 'matrices_sin_peso', mode: st.matrixMode, isDirected: st.isDirected, vertices: st.vertices, aristas: st.aristas };
      L.downloadJson(payload, `${payload.tipo}.json`);
      L.save({ compatGroup: 'grafo_generico', name: `Matrices ${mode.toUpperCase()} (|S|=${st.vertices.length})`, summary: st.isDirected ? 'Dirigido' : 'No dirigido', payload });
      this.setMsg(mode, 'Guardado en JSON y Biblioteca compartida.', 'success');
    },

    load(mode) {
      L.openLoaderModal(['grafo_generico', 'operaciones_un_grafo', 'operaciones_dos_grafos', 'distancia_arboles'], (data, src, err) => {
        if (err || !data) return this.setMsg(mode, 'Error al cargar JSON.', 'danger');
        E.cancelAll();
        const isDir = data.isDirected !== undefined ? !!data.isDirected : MAT[mode].isDirected;
        const parsed = G.parseUniversalGraph(data, { directed: isDir });
        const aristas = [];
        parsed.aristas.forEach(e => {
          let etq = e.etiqueta || e.nombre;
          if (!etq || aristas.some(x => x.etiqueta === etq)) etq = autoLabel(aristas);
          aristas.push(mode === 'mdc' ? { inicio: e.inicio, fin: e.fin, peso: e.peso, etiqueta: etq, dirigida: isDir } : { inicio: e.inicio, fin: e.fin, etiqueta: etq });
        });
        MAT[mode].vertices = parsed.vertices; MAT[mode].aristas = aristas; MAT[mode].isDirected = isDir;
        resetResult(mode); this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModMatrices = API;

  CC2.registerModule('grafos', 'matrices', {
    renderWorkspace(branch, category, subtopic) {
      const mode = subtopic.id === 'mia' ? 'mia' : 'mdc';
      const st = MAT[mode], isMdc = mode === 'mdc', modKey = CC2.App.getModuleKey();
      const opts = isMdc
        ? [['distancias','Matriz de distancias entre vértices'],['circuitos','Matriz de circuitos'],['circuitosFundamentales','Matriz de circuitos fundamentales'],['cortes','Matriz de conjuntos de corte'],['cortesFundamentales','Matriz de conjuntos de corte fundamentales']]
        : [['incidencia','Matriz de incidencia'],['adyacencia','Matriz de adyacencia (vértices y aristas)']];

      const controls = `
        <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
          <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">${subtopic.title}</h3><p class="text-[11px] text-slate-400">${isMdc ? 'Grafo ponderado (dirigido o no dirigido)' : 'Grafo sin peso (dirigido o no dirigido)'}</p></div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <select onchange="CC2.ModMatrices.setMode('${mode}', this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
              ${opts.map(([k,t]) => `<option value="${k}" ${st.matrixMode===k?'selected':''}>${t}</option>`).join('')}
            </select>
            <div class="text-[11px] text-slate-500 leading-relaxed">${(isMdc ? DESC_MDC : DESC_MIA)[st.matrixMode]}</div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Vértices</div>
            <input id="matVInput" type="text" placeholder="Nombre del vértice" onkeydown="if(event.key==='Enter') CC2.ModMatrices.addVertex('${mode}')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModMatrices.addVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
              <button onclick="CC2.ModMatrices.delVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="flex gap-1 p-1 rounded-xl bg-slate-200/70">
              <button onclick="CC2.ModMatrices.setDir('${mode}', true)" class="flex-1 py-1 rounded-lg text-[11px] font-display font-bold ${st.isDirected?'bg-navy-900 text-white':'text-slate-600'}">Dirigidas</button>
              <button onclick="CC2.ModMatrices.setDir('${mode}', false)" class="flex-1 py-1 rounded-lg text-[11px] font-display font-bold ${!st.isDirected?'bg-navy-900 text-white':'text-slate-600'}">No dirigidas</button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input id="matAIni" type="text" placeholder="Inicio" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <input id="matAFin" type="text" placeholder="Fin" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            </div>
            ${st.isDirected ? '<select id="matADir" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"><option value="ab">Inicio → Fin</option><option value="ba">Fin → Inicio</option></select>' : ''}
            <div class="grid ${isMdc ? 'grid-cols-2' : 'grid-cols-1'} gap-2">
              ${isMdc ? `<input id="matAPeso" type="number" step="any" placeholder="Peso" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>` : ''}
              <input id="matANom" type="text" placeholder="Etiqueta (auto: a,b..)" onkeydown="if(event.key==='Enter') CC2.ModMatrices.addEdge('${mode}')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModMatrices.addEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
              <button onclick="CC2.ModMatrices.delEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80">
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModMatrices.calculate('${mode}')" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Calcular</button>
              <button onclick="CC2.ModMatrices.clear('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            <button onclick="CC2.ModMatrices.save('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
            <button onclick="CC2.ModMatrices.load('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
          </div>
        </aside>`;

      const viz = `
        <div class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3"><div id="matNotacion" class="md:col-span-5 p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="matResBox" class="md:col-span-7 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div></div>
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Grafo original</div><div id="matCanvasOrig" class="min-h-[295px]"></div></div>
            <div class="rounded-xl border border-emerald-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-emerald-50/60 border-b text-xs font-display font-bold text-emerald-900">Resultado animado</div><div id="matCanvasRes" class="min-h-[295px]"></div></div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3"><div id="matTablaBox"></div></div>
        </div>`;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'matStatusBanner', st.msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      renderAll(subtopicId === 'mia' ? 'mia' : 'mdc');
    }
  });
})(window.CC2);
