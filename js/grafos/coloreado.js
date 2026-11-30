/**
 * js/grafos/coloreado.js
 * Coloreado de Grafos (estado de grafo compartido entre Vértices y Aristas):
 * - Vértices: Número cromático X(G), Polinomio cromático (eliminación-contracción BigInt)
 *   y particiones cromáticas con paleta de 12 colores.
 * - Aristas: Índice cromático X'(G) aplicando Teorema de Vizing (Δ o Δ + 1) sobre el grafo de línea.
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;
  const G = CC2.GraphCore;

  const PALETTE = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#f032e6', '#bfef45', '#fabed4', '#469990', '#9a6324', '#800000'];
  const INITIALS = ['R', 'V', 'A', 'Az', 'N', 'P', 'M', 'O', 'Rs', 'T', 'Mr', 'C'];
  const classLabel = idx => INITIALS[idx] || `C${idx + 1}`;

  const COL = {
    vertices: [], aristas: [],
    hlOrigN: {}, hlOrigE: {},
    res: {
      vertices: { hasResult: false, html: 'Pulse <strong>Calcular</strong> para colorear vértices.', nodeColors: {}, edgeColors: {}, hlN: {}, hlE: {}, msg: null },
      aristas:  { hasResult: false, html: 'Pulse <strong>Calcular</strong> para colorear aristas.',  nodeColors: {}, edgeColors: {}, hlN: {}, hlE: {}, msg: null }
    }
  };

  function shuffled(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  function resetResults() {
    ['vertices', 'aristas'].forEach(m => {
      COL.res[m].hasResult = false; COL.res[m].nodeColors = {}; COL.res[m].edgeColors = {};
      COL.res[m].hlN = {}; COL.res[m].hlE = {};
      COL.res[m].html = `Pulse <strong>Calcular</strong> para colorear ${m}.`;
    });
  }

  function buildAdj() {
    const adj = {}; COL.vertices.forEach(v => { adj[v.id] = new Set(); });
    COL.aristas.forEach(e => { if (adj[e.inicio] && adj[e.fin]) { adj[e.inicio].add(e.fin); adj[e.fin].add(e.inicio); } });
    return adj;
  }

  function dsatur(ids, adj) {
    const assign = {}, rem = new Set(ids);
    while (rem.size) {
      let best = null, bSat = -1, bDeg = -1;
      rem.forEach(v => {
        const used = new Set(); adj[v].forEach(nb => { if (assign[nb] !== undefined) used.add(assign[nb]); });
        if (used.size > bSat || (used.size === bSat && adj[v].size > bDeg)) { best = v; bSat = used.size; bDeg = adj[v].size; }
      });
      const forb = new Set(); adj[best].forEach(nb => { if (assign[nb] !== undefined) forb.add(assign[nb]); });
      let c = 0; while (forb.has(c)) c++;
      assign[best] = c; rem.delete(best);
    }
    return assign;
  }

  function solveVertexColoring(ids, adj) {
    if (!ids.length) return { chi: 0, assign: {}, exact: true };
    if (ids.length > 24) { const a = dsatur(ids, adj); return { chi: new Set(Object.values(a)).size, assign: a, exact: false }; }
    const orderBase = ids.slice().sort((a, b) => adj[b].size - adj[a].size || a.localeCompare(b));
    let chi = ids.length, fallback = null;
    for (let k = 1; k <= ids.length; k++) {
      const assign = {}; let steps = 0, aborted = false;
      const bt = idx => {
        if (++steps > 50000) { aborted = true; return false; }
        if (idx >= orderBase.length) return true;
        const v = orderBase[idx];
        for (let c = 0; c < k; c++) {
          let ok = true; adj[v].forEach(nb => { if (assign[nb] === c) ok = false; });
          if (!ok) continue;
          assign[v] = c; if (bt(idx + 1)) return true; delete assign[v];
          if (aborted) return false;
        }
        return false;
      };
      if (bt(0)) { chi = k; fallback = assign; break; }
      if (aborted) { const a = dsatur(ids, adj); return { chi: new Set(Object.values(a)).size, assign: a, exact: false }; }
    }
    for (let att = 0; att < 50; att++) {
      const ord = shuffled(orderBase), assign = {}; let steps = 0;
      const bt = idx => {
        if (++steps > 10000) return false;
        if (idx >= ord.length) return true;
        const v = ord[idx], cols = shuffled(Array.from({ length: chi }, (_, i) => i));
        for (const c of cols) {
          let ok = true; adj[v].forEach(nb => { if (assign[nb] === c) ok = false; });
          if (!ok) continue;
          assign[v] = c; if (bt(idx + 1)) return true; delete assign[v];
        }
        return false;
      };
      if (bt(0)) return { chi, assign, exact: true };
    }
    return { chi, assign: fallback || dsatur(ids, adj), exact: true };
  }

  function chromaticPoly(vList, eList) {
    if (eList.length > 20) return null;
    const memo = new Map(); let ops = 0;
    const polySub = (a, b) => {
      const o = {};
      Object.keys(a).forEach(k => { o[k] = (o[k] || 0n) + a[k]; });
      Object.keys(b).forEach(k => { o[k] = (o[k] || 0n) - b[k]; });
      Object.keys(o).forEach(k => { if (o[k] === 0n) delete o[k]; });
      return o;
    };
    const contract = (v, e, ed) => {
      const keep = ed.u, rem = ed.v, nV = v.filter(x => x !== rem), nS = new Set(nV), set = new Set();
      e.forEach(it => {
        if ((it.u === ed.u && it.v === ed.v) || (it.u === ed.v && it.v === ed.u)) return;
        const a = it.u === rem ? keep : it.u, b = it.v === rem ? keep : it.v;
        if (a !== b && nS.has(a) && nS.has(b)) set.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      });
      return { v: nV, e: Array.from(set).sort().map(k => ({ u: k.split('|')[0], v: k.split('|')[1] })) };
    };
    const solve = (v, e) => {
      if (++ops > 25000) return null;
      const key = `${v.slice().sort().join(',')}::${e.map(x => x.u < x.v ? `${x.u}|${x.v}` : `${x.v}|${x.u}`).sort().join(',')}`;
      if (memo.has(key)) return memo.get(key);
      if (!e.length) { const m = { [v.length]: 1n }; memo.set(key, m); return m; }
      const d = solve(v, e.slice(1)); if (!d) return null;
      const cg = contract(v, e, e[0]), c = solve(cg.v, cg.e); if (!c) return null;
      const out = polySub(d, c); memo.set(key, out); return out;
    };
    return solve(vList, eList);
  }

  function evalPoly(poly, xBig) {
    const maxD = Math.max(-1, ...Object.keys(poly).map(Number));
    if (maxD < 0) return 0n;
    let acc = 0n;
    for (let d = maxD; d >= 0; d--) acc = acc * xBig + (poly[d] || 0n);
    return acc;
  }

  function solveEdgeColoring(ids, edges) {
    if (!edges.length) return { chiPrime: 0, delta: 0, assign: {} };
    const deg = {}; ids.forEach(id => { deg[id] = 0; });
    edges.forEach(e => { deg[e.inicio]++; deg[e.fin]++; });
    const delta = Math.max(0, ...Object.values(deg));
    const eAdj = edges.map(() => new Set());
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
      const a = edges[i], b = edges[j];
      if (a.inicio === b.inicio || a.inicio === b.fin || a.fin === b.inicio || a.fin === b.fin) { eAdj[i].add(j); eAdj[j].add(i); }
    }
    const tryK = k => {
      const idxs = edges.map((_, i) => i);
      for (let att = 0; att < (edges.length > 22 ? 20 : 70); att++) {
        const ord = shuffled(idxs), col = {}; let steps = 0;
        const bt = idx => {
          if (++steps > 16000) return false;
          if (idx >= ord.length) return true;
          const ei = ord[idx], cs = shuffled(Array.from({ length: k }, (_, i) => i));
          for (const c of cs) {
            let ok = true; eAdj[ei].forEach(nb => { if (col[nb] === c) ok = false; });
            if (!ok) continue;
            col[ei] = c; if (bt(idx + 1)) return true; delete col[ei];
          }
          return false;
        };
        if (bt(0)) return col;
      }
      return null;
    };
    let a = tryK(delta); if (a) return { chiPrime: delta, delta, assign: a };
    a = tryK(delta + 1); if (a) return { chiPrime: delta + 1, delta, assign: a };
    // Greedy fallback
    const g = {};
    for (let i = 0; i < edges.length; i++) {
      const u = new Set(); eAdj[i].forEach(nb => { if (g[nb] !== undefined) u.add(g[nb]); });
      let c = 0; while (u.has(c)) c++; g[i] = c;
    }
    return { chiPrime: new Set(Object.values(g)).size, delta, assign: g };
  }

  function renderAll(mode) {
    const r = COL.res[mode];
    const notEl = document.getElementById('colNotacion'), resEl = document.getElementById('colResBox');
    if (notEl) {
      notEl.innerHTML = `<div class="font-display font-bold text-xs text-navy-900 mb-1">G = {S, A} (|S|=${COL.vertices.length}, |A|=${COL.aristas.length})</div>
        <div class="font-mono text-[11px] text-slate-700"><strong>S</strong>={${G.formatVerticesCompact(COL.vertices)}}<br><strong>A</strong>={${G.formatRepeatedCompact(COL.aristas.map(e => `${e.inicio}-${e.fin}`))}}</div>`;
    }
    if (resEl) resEl.innerHTML = `<div class="font-display font-bold text-xs text-emerald-800 mb-1">Resultado — ${mode === 'vertices' ? 'Vértices' : 'Aristas'}</div><div class="text-xs text-slate-700 max-h-44 overflow-y-auto">${r.html}</div>`;

    G.renderD3('colCanvasOrig', COL.vertices, COL.aristas, { hlNodes: COL.hlOrigN, hlEdges: COL.hlOrigE, labelFn: () => '', height: 305 });
    G.renderD3('colCanvasRes', r.hasResult ? COL.vertices : [], r.hasResult ? COL.aristas : [], {
      nodeColorMap: r.nodeColors, edgeColorMap: r.edgeColors, hlNodes: r.hlN, hlEdges: r.hlE,
      labelFn: () => '', height: 305, emptyText: 'Pulse "Calcular" para animar el coloreado.'
    });
  }

  const API = {
    setMsg(mode, html, type) {
      COL.res[mode].msg = { html, type };
      const el = document.getElementById('colStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(COL.res[mode].msg);
    },

    addVertex(mode) {
      E.cancelAll();
      const inp = document.getElementById('colVInput'), id = G.norm(inp?.value);
      if (!id) return this.setMsg(mode, 'Ingrese un vértice válido.', 'warning');
      if (COL.vertices.some(v => v.id === id)) return this.setMsg(mode, `"${E.esc(id)}" ya existe.`, 'warning');
      const p = G.nextPosition(COL.vertices.length, COL.vertices.length + 1);
      COL.vertices.push({ id, x: p.x, y: p.y });
      if (inp) inp.value = '';
      resetResults(); COL.hlOrigN = { [id]: 'insert' }; COL.hlOrigE = {};
      const m = `Vértice <strong>"${E.esc(id)}"</strong> agregado.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Vértice', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { COL.hlOrigN = {}; E.animating = false; renderAll(mode); }, E.delay(580));
    },

    delVertex(mode) {
      E.cancelAll();
      const inp = document.getElementById('colVInput'), id = G.norm(inp?.value);
      if (!id || !COL.vertices.some(v => v.id === id)) return this.setMsg(mode, 'El vértice no existe.', 'warning');
      const inc = {}; COL.aristas.forEach(e => { if (e.inicio === id || e.fin === id) inc[G.edgeKeyUnd(e.inicio, e.fin)] = 'delete'; });
      COL.hlOrigN = { [id]: 'delete' }; COL.hlOrigE = inc; E.animating = true; renderAll(mode);
      E.schedule(() => {
        COL.vertices = COL.vertices.filter(v => v.id !== id);
        COL.aristas = COL.aristas.filter(e => e.inicio !== id && e.fin !== id);
        if (inp) inp.value = '';
        COL.hlOrigN = {}; COL.hlOrigE = {}; resetResults();
        const m = `Vértice <strong>"${E.esc(id)}"</strong> eliminado.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Vértice', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(460));
    },

    addEdge(mode) {
      E.cancelAll();
      const uEl = document.getElementById('colAIni'), vEl = document.getElementById('colAFin');
      const u = G.norm(uEl?.value), v = G.norm(vEl?.value);
      if (!u || !v) return this.setMsg(mode, 'Ingrese inicio y fin.', 'warning');
      if (u === v) return this.setMsg(mode, 'No se permiten lazos.', 'warning');
      if (!COL.vertices.some(x => x.id === u) || !COL.vertices.some(x => x.id === v)) return this.setMsg(mode, 'Ambos vértices deben existir.', 'warning');
      const k = G.edgeKeyUnd(u, v);
      if (COL.aristas.some(e => G.edgeKeyUnd(e.inicio, e.fin) === k)) return this.setMsg(mode, 'La arista ya existe.', 'warning');
      COL.aristas.push({ inicio: u, fin: v });
      if (uEl) uEl.value = ''; if (vEl) vEl.value = '';
      resetResults(); COL.hlOrigN = { [u]: 'eval', [v]: 'eval' }; COL.hlOrigE = { [k]: 'insert' };
      const m = `Arista <strong>${E.esc(u)} — ${E.esc(v)}</strong> agregada.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Arista', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { COL.hlOrigN = {}; COL.hlOrigE = {}; E.animating = false; renderAll(mode); }, E.delay(580));
    },

    delEdge(mode) {
      E.cancelAll();
      const uEl = document.getElementById('colAIni'), vEl = document.getElementById('colAFin');
      const u = G.norm(uEl?.value), v = G.norm(vEl?.value), k = G.edgeKeyUnd(u, v);
      if (!COL.aristas.some(e => G.edgeKeyUnd(e.inicio, e.fin) === k)) return this.setMsg(mode, 'Arista no encontrada.', 'warning');
      COL.hlOrigE = { [k]: 'delete' }; E.animating = true; renderAll(mode);
      E.schedule(() => {
        COL.aristas = COL.aristas.filter(e => G.edgeKeyUnd(e.inicio, e.fin) !== k);
        if (uEl) uEl.value = ''; if (vEl) vEl.value = '';
        COL.hlOrigE = {}; resetResults();
        const m = `Arista <strong>${E.esc(u)} — ${E.esc(v)}</strong> eliminada.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Arista', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(460));
    },

    calculate(mode) {
      E.cancelAll();
      const modKey = CC2.App.getModuleKey();
      if (!COL.vertices.length) return this.setMsg(mode, 'Ingrese al menos un vértice.', 'warning');
      const r = COL.res[mode], ids = COL.vertices.map(v => v.id);

      if (mode === 'vertices') {
        const adj = buildAdj();
        const { chi, assign, exact } = solveVertexColoring(ids, adj);
        // Componentes conexas para polinomio cromático
        const vis = new Set(), comps = [];
        ids.forEach(s => {
          if (vis.has(s)) return;
          const comp = [], stk = [s];
          while (stk.length) { const u = stk.pop(); if (vis.has(u)) continue; vis.add(u); comp.push(u); adj[u].forEach(w => { if (!vis.has(w)) stk.push(w); }); }
          comps.push(comp.sort());
        });
        let combos = 1n, polyOk = exact;
        if (polyOk) {
          for (const c of comps) {
            const cS = new Set(c), cE = COL.aristas.filter(e => cS.has(e.inicio) && cS.has(e.fin)).map(e => ({ u: e.inicio, v: e.fin }));
            const p = chromaticPoly(c, cE); if (!p) { polyOk = false; break; }
            combos *= evalPoly(p, BigInt(chi));
          }
        }

        const byC = {}; Object.keys(assign).forEach(id => { const c = assign[id]; (byC[c] = byC[c] || []).push(id); });
        const cKeys = Object.keys(byC).map(Number).sort((a, b) => a - b);
        const ordAnim = ids.slice().sort((a, b) => adj[b].size - adj[a].size || a.localeCompare(b));

        E.animating = true; r.hasResult = true; r.nodeColors = {}; r.edgeColors = {}; r.hlN = {}; r.hlE = {};
        let t = E.delay(200);
        ordAnim.slice(0, 20).forEach(vid => {
          const hex = PALETTE[assign[vid] % PALETTE.length];
          E.schedule(() => { r.hlN = { [vid]: 'eval' }; renderAll('vertices'); }, t);
          t += E.delay(240);
          E.schedule(() => {
            r.hlN = {}; r.nodeColors[vid] = hex;
            E.addLog(modKey, `Vértice ${E.esc(vid)}`, `Pintado con <span class="col-swatch" style="background:${hex}"></span><strong>${classLabel(cKeys.indexOf(assign[vid]))}</strong>.`, 'step');
            renderAll('vertices');
          }, t);
          t += E.delay(260);
        });
        E.schedule(() => {
          ids.forEach(id => { r.nodeColors[id] = PALETTE[assign[id] % PALETTE.length]; });
          r.hlN = {};
          const clases = cKeys.map((k, i) => `<div><span class="col-swatch" style="background:${PALETTE[k % PALETTE.length]}"></span><strong>${classLabel(i)}</strong> = {${G.formatVerticesCompact(byC[k].sort())}}</div>`).join('');
          r.html = `<div class="font-mono text-[11px] space-y-1">
            <div><strong>Polinomio cromático P(G, ${chi}):</strong> ${polyOk ? `${combos} combinación(es)` : 'Omitido (grafo grande/denso)'}</div>
            <div><strong>Número cromático X(G):</strong> <span class="text-emerald-700 font-bold">${chi}</span> · Colores: ${cKeys.length}</div>
            <div class="pt-1 border-t border-emerald-200">${clases}</div></div>`;
          const m = `Coloreado de vértices aplicado: <strong>X(G) = ${chi}</strong>.`;
          this.setMsg('vertices', m, 'success'); E.addLog(modKey, 'Resultado', m, 'success');
          renderAll('vertices'); E.animating = false;
        }, t);
        return;
      }

      // Modo Aristas (Vizing)
      const { chiPrime, delta, assign } = solveEdgeColoring(ids, COL.aristas);
      const byC = {}; Object.keys(assign).forEach(ei => { const c = assign[ei], ed = COL.aristas[ei]; (byC[c] = byC[c] || []).push(`(${ed.inicio}-${ed.fin})`); });
      const cKeys = Object.keys(byC).map(Number).sort((a, b) => a - b);

      E.animating = true; r.hasResult = true; r.nodeColors = {}; r.edgeColors = {}; r.hlN = {}; r.hlE = {};
      let t = E.delay(200);
      COL.aristas.slice(0, 20).forEach((ed, ei) => {
        const hex = PALETTE[assign[ei] % PALETTE.length], ek = G.edgeKeyUnd(ed.inicio, ed.fin);
        E.schedule(() => { r.hlE = { [ek]: 'eval' }; renderAll('aristas'); }, t);
        t += E.delay(240);
        E.schedule(() => {
          r.hlE = {}; r.edgeColors[ei] = hex;
          E.addLog(modKey, `Arista (${E.esc(ed.inicio)}-${E.esc(ed.fin)})`, `Pintada con <span class="col-swatch" style="background:${hex}"></span><strong>${classLabel(cKeys.indexOf(assign[ei]))}</strong>.`, 'step');
          renderAll('aristas');
        }, t);
        t += E.delay(260);
      });
      E.schedule(() => {
        Object.keys(assign).forEach(ei => { r.edgeColors[ei] = PALETTE[assign[ei] % PALETTE.length]; });
        r.hlE = {};
        const clases = cKeys.map((k, i) => `<div><span class="col-swatch" style="background:${PALETTE[k % PALETTE.length]}"></span><strong>${classLabel(i)}</strong> = {${G.formatRepeatedCompact(byC[k])}}</div>`).join('');
        r.html = `<div class="font-mono text-[11px] space-y-1">
          <div><strong>Grado máximo (Δ):</strong> ${delta} · <strong>Índice cromático X'(G):</strong> <span class="text-emerald-700 font-bold">${chiPrime}</span></div>
          <div class="pt-1 border-t border-emerald-200">${clases || '<span class="text-slate-400">Sin aristas</span>'}</div></div>`;
        const m = `Coloreado de aristas aplicado: <strong>X'(G) = ${chiPrime}</strong> (Δ = ${delta}).`;
        this.setMsg('aristas', m, 'success'); E.addLog(modKey, 'Resultado', m, 'success');
        renderAll('aristas'); E.animating = false;
      }, t);
    },

    clear(mode) {
      L.confirm('Limpiar coloreado', '¿Desea limpiar el grafo compartido de coloreado?', 'Limpiar', true, () => {
        E.cancelAll(); COL.vertices = []; COL.aristas = []; resetResults();
        this.setMsg(mode, 'Grafo limpiado.', 'info'); renderAll(mode);
      });
    },

    save(mode) {
      if (!COL.vertices.length) return this.setMsg(mode, 'No hay grafo para guardar.', 'warning');
      const payload = { tipo: 'coloreado_grafo', vertices: COL.vertices, aristas: COL.aristas };
      L.downloadJson(payload, 'coloreado_grafo.json');
      L.save({ compatGroup: 'grafo_generico', name: `Coloreado (|S|=${COL.vertices.length}, |A|=${COL.aristas.length})`, summary: 'Grafo no dirigido', payload });
      this.setMsg(mode, 'Guardado en JSON y Biblioteca compartida.', 'success');
    },

    load(mode) {
      L.openLoaderModal(['grafo_generico', 'operaciones_un_grafo', 'operaciones_dos_grafos', 'distancia_arboles'], (data, src, err) => {
        if (err || !data) return this.setMsg(mode, 'Error al cargar JSON.', 'danger');
        E.cancelAll();
        const parsed = G.parseUniversalGraph(data, { directed: false });
        COL.vertices = parsed.vertices; COL.aristas = parsed.aristas.map(e => ({ inicio: e.inicio, fin: e.fin }));
        resetResults(); this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModColoreado = API;

  CC2.registerModule('grafos', 'coloreado', {
    renderWorkspace(branch, category, subtopic) {
      const mode = subtopic.id === 'aristas' ? 'aristas' : 'vertices';
      const modKey = CC2.App.getModuleKey(), r = COL.res[mode];
      const controls = `
        <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
          <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Coloreado — ${subtopic.title}</h3><p class="text-[11px] text-slate-400">${mode === 'vertices' ? 'Número cromático X(G) y polinomio cromático' : 'Índice cromático X\'(G) por Teorema de Vizing'}</p></div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Vértices</div>
            <input id="colVInput" type="text" placeholder="Nombre del vértice" onkeydown="if(event.key==='Enter') CC2.ModColoreado.addVertex('${mode}')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModColoreado.addVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
              <button onclick="CC2.ModColoreado.delVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Aristas</div>
            <div class="grid grid-cols-2 gap-2">
              <input id="colAIni" type="text" placeholder="Inicio" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <input id="colAFin" type="text" placeholder="Fin" onkeydown="if(event.key==='Enter') CC2.ModColoreado.addEdge('${mode}')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModColoreado.addEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
              <button onclick="CC2.ModColoreado.delEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-violet-50/50 border border-violet-200/80">
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModColoreado.calculate('${mode}')" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Calcular</button>
              <button onclick="CC2.ModColoreado.clear('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            <button onclick="CC2.ModColoreado.save('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
            <button onclick="CC2.ModColoreado.load('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
          </div>
        </aside>`;

      const viz = `
        <div class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3"><div id="colNotacion" class="md:col-span-5 p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="colResBox" class="md:col-span-7 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div></div>
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Grafo original (compartido)</div><div id="colCanvasOrig" class="min-h-[305px]"></div></div>
            <div class="rounded-xl border border-violet-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-violet-50/60 border-b text-xs font-display font-bold text-violet-900">Resultado coloreado</div><div id="colCanvasRes" class="min-h-[305px]"></div></div>
          </div>
        </div>`;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'colStatusBanner', r.msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      renderAll(subtopicId === 'aristas' ? 'aristas' : 'vertices');
    }
  });
})(window.CC2);
