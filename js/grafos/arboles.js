/**
 * js/grafos/arboles.js
 * Árboles como Grafos:
 * - Centro o Bicentro (poda iterativa animada de hojas grado ≤ 1, restricción sin ciclos)
 * - Árbol de Expansión Mínima (Kruskal animado: ramas T, cuerdas T̄, rango, peso y nulidad)
 * - Distancia entre dos árboles: d(T1, T2) = (Peso(Unión) − Peso(Intersección)) / 2
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;
  const G = CC2.GraphCore;

  const ARB = {
    centro: {
      vertices: [], aristas: [], resV: [], resE: [],
      resText: 'Pulse <strong>Hallar centro o bicentro</strong> para ejecutar la poda animada.',
      hlInitN: {}, hlInitE: {}, hlResN: {}, hlResE: {}, msg: null
    },
    mst: {
      vertices: [], aristas: [], mstE: [], compE: [],
      notMst: 'Pulse <strong>Hallar AEM (T)</strong> para calcular.',
      notComp: '<strong><span class="overline-txt">T</span></strong> pendiente de calcular.',
      hlOrigN: {}, hlOrigE: {}, hlMstE: {}, hlCompE: {}, msg: null
    },
    distancia: {
      activeEditor: 't1',
      t1: { vertices: [], aristas: [] },
      t2: { vertices: [], aristas: [] },
      resHtml: 'Pulse <strong>Hallar distancia</strong> para calcular d(T1, T2).',
      hl1N: {}, hl1E: {}, hl2N: {}, hl2E: {}, msg: null
    }
  };

  function buildAdj(vertices, edges) {
    const adj = {};
    vertices.forEach(v => { adj[v.id] = []; });
    edges.forEach(e => { if (adj[e.inicio] && adj[e.fin]) { adj[e.inicio].push(e.fin); adj[e.fin].push(e.inicio); } });
    return adj;
  }
  function isConnected(vertices, edges) {
    if (!vertices.length) return false;
    const adj = buildAdj(vertices, edges), vis = new Set(), stk = [vertices[0].id];
    while (stk.length) {
      const u = stk.pop(); if (vis.has(u)) continue; vis.add(u);
      (adj[u] || []).forEach(w => { if (!vis.has(w)) stk.push(w); });
    }
    return vis.size === vertices.length;
  }
  function createsCycle(vertices, edges, a, b) {
    if (a === b) return true;
    const adj = buildAdj(vertices, edges), vis = new Set(), stk = [a];
    while (stk.length) {
      const u = stk.pop(); if (u === b) return true; if (vis.has(u)) continue; vis.add(u);
      (adj[u] || []).forEach(w => { if (!vis.has(w)) stk.push(w); });
    }
    return false;
  }
  const isTree = (v, e) => v.length > 0 && e.length === v.length - 1 && isConnected(v, e);
  const sumW = edges => edges.reduce((acc, e) => acc + Number(e.peso || 0), 0);

  function makeNotation(vertices, edges, withWeight, opts = {}) {
    const base = opts.base || 'T', sL = opts.sSub ? `S<sub>${opts.sSub}</sub>` : 'S', aL = opts.aSub ? `A<sub>${opts.aSub}</sub>` : 'A';
    const rawA = edges.map(e => withWeight ? (opts.weightOnly ? String(e.peso) : `${e.inicio}-${e.fin}#${e.peso}`) : `${e.inicio}-${e.fin}`);
    return `
      <div class="flex items-center justify-between mb-1">
        <span class="font-display font-bold text-xs text-navy-900">${base} = {${sL}, ${aL}}</span>
        <span class="font-mono text-[10px] text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">|S|=${vertices.length} · |A|=${edges.length}</span>
      </div>
      <div class="font-mono text-[11px] text-slate-700 leading-relaxed break-words">
        <div><strong class="text-slate-500">${sL}</strong> = {${G.formatVerticesCompact(vertices)}}</div>
        <div><strong class="text-slate-500">${aL}</strong> = {${G.formatRepeatedCompact(rawA)}}</div>
      </div>`;
  }

  function renderAll(mode) {
    if (mode === 'centro') {
      const c = ARB.centro;
      const n1 = document.getElementById('arbCNot1'), n2 = document.getElementById('arbCNot2');
      if (n1) n1.innerHTML = makeNotation(c.vertices, c.aristas, false, { base: 'T', sSub: 'T', aSub: 'T' });
      if (n2) n2.innerHTML = `<div class="font-display font-bold text-xs text-emerald-800 mb-1">Resultado de Poda</div><div class="text-xs text-slate-700">${c.resText}</div>`;
      G.renderD3('arbCCanvasIni', c.vertices, c.aristas, { hlNodes: c.hlInitN, hlEdges: c.hlInitE, height: 295 });
      G.renderD3('arbCCanvasRes', c.resV, c.resE, { hlNodes: c.hlResN, hlEdges: c.hlResE, height: 295, emptyText: 'Pulse "Hallar centro o bicentro".' });
    } else if (mode === 'mst') {
      const m = ARB.mst;
      const nO = document.getElementById('arbMNotO'), nT = document.getElementById('arbMNotT'), nC = document.getElementById('arbMNotC');
      if (nO) nO.innerHTML = makeNotation(m.vertices, m.aristas, true, { base: 'G', weightOnly: true });
      if (nT) nT.innerHTML = m.notMst;
      if (nC) nC.innerHTML = m.notComp;
      G.renderD3('arbMCanvasO', m.vertices, m.aristas, { showWeight: true, hlNodes: m.hlOrigN, hlEdges: m.hlOrigE, height: 270 });
      const hlT = { ...m.hlMstE }; m.mstE.forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); if (!hlT[k]) hlT[k] = 'mst'; });
      const hlC = { ...m.hlCompE }; m.compE.forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); if (!hlC[k]) hlC[k] = 'comp'; });
      G.renderD3('arbMCanvasT', m.mstE.length ? m.vertices : [], m.mstE, { showWeight: true, hlEdges: hlT, height: 270, emptyText: 'AEM (T) pendiente.' });
      G.renderD3('arbMCanvasC', (m.mstE.length || m.compE.length) ? m.vertices : [], m.compE, { showWeight: true, hlEdges: hlC, height: 270, emptyText: 'Complemento (T̄) sin cuerdas.' });
    } else {
      const d = ARB.distancia;
      const n1 = document.getElementById('arbDNot1'), n2 = document.getElementById('arbDNot2'), nR = document.getElementById('arbDNotR');
      if (n1) n1.innerHTML = makeNotation(d.t1.vertices, d.t1.aristas, true, { base: 'T1', sSub: 'T1', aSub: 'T1', weightOnly: true });
      if (n2) n2.innerHTML = makeNotation(d.t2.vertices, d.t2.aristas, true, { base: 'T2', sSub: 'T2', aSub: 'T2', weightOnly: true });
      if (nR) nR.innerHTML = `<div class="font-display font-bold text-xs text-emerald-800 mb-1">Distancia</div><div class="text-xs text-slate-700">${d.resHtml}</div>`;
      G.renderD3('arbDCanvas1', d.t1.vertices, d.t1.aristas, { showWeight: true, hlNodes: d.hl1N, hlEdges: d.hl1E, height: 285 });
      G.renderD3('arbDCanvas2', d.t2.vertices, d.t2.aristas, { showWeight: true, hlNodes: d.hl2N, hlEdges: d.hl2E, height: 285 });
    }
  }

  function getCtx(mode, slot) {
    if (mode === 'centro') return { obj: ARB.centro, tag: 'T', hlN: 'hlInitN', hlE: 'hlInitE', noCycles: true, weighted: false };
    if (mode === 'mst') return { obj: ARB.mst, tag: 'G', hlN: 'hlOrigN', hlE: 'hlOrigE', noCycles: false, weighted: true };
    const s = slot || ARB.distancia.activeEditor;
    return { obj: ARB.distancia[s], tag: s.toUpperCase(), hlN: s === 't1' ? 'hl1N' : 'hl2N', hlE: s === 't1' ? 'hl1E' : 'hl2E', noCycles: true, weighted: true };
  }

  function resetComputed(mode) {
    if (mode === 'centro') { ARB.centro.resV = []; ARB.centro.resE = []; ARB.centro.resText = 'Pulse <strong>Hallar centro o bicentro</strong>.'; }
    else if (mode === 'mst') { ARB.mst.mstE = []; ARB.mst.compE = []; ARB.mst.notMst = 'Pulse <strong>Hallar AEM (T)</strong>.'; ARB.mst.notComp = '<strong><span class="overline-txt">T</span></strong> pendiente.'; }
    else { ARB.distancia.resHtml = 'Pulse <strong>Hallar distancia</strong>.'; }
  }

  const API = {
    setMsg(mode, html, type) {
      ARB[mode].msg = { html, type };
      const el = document.getElementById('arbStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(ARB[mode].msg);
    },
    setDistEditor(s) { ARB.distancia.activeEditor = s; CC2.App.refreshWorkspace(); },

    addVertex(mode, slot) {
      E.cancelAll();
      const ctx = getCtx(mode, slot), inp = document.getElementById('arbVInput'), id = G.norm(inp?.value);
      if (!id) return this.setMsg(mode, 'Ingrese un vértice válido.', 'warning');
      if (ctx.obj.vertices.some(v => v.id === id)) return this.setMsg(mode, `"${E.esc(id)}" ya existe.`, 'warning');
      const p = G.nextPosition(ctx.obj.vertices.length, ctx.obj.vertices.length + 1);
      ctx.obj.vertices.push({ id, x: p.x, y: p.y });
      if (inp) inp.value = '';
      resetComputed(mode);
      ARB[mode][ctx.hlN] = { [id]: 'insert' }; ARB[mode][ctx.hlE] = {};
      const m = `Vértice <strong>"${E.esc(id)}"</strong> agregado a ${ctx.tag}.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Vértice', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { ARB[mode][ctx.hlN] = {}; E.animating = false; renderAll(mode); }, E.delay(600));
    },

    delVertex(mode, slot) {
      E.cancelAll();
      const ctx = getCtx(mode, slot), inp = document.getElementById('arbVInput'), id = G.norm(inp?.value);
      if (!id || !ctx.obj.vertices.some(v => v.id === id)) return this.setMsg(mode, 'El vértice no existe.', 'warning');
      const inc = {}; ctx.obj.aristas.forEach(e => { if (e.inicio === id || e.fin === id) inc[G.edgeKeyUnd(e.inicio, e.fin)] = 'delete'; });
      ARB[mode][ctx.hlN] = { [id]: 'delete' }; ARB[mode][ctx.hlE] = inc;
      E.animating = true; renderAll(mode);
      E.schedule(() => {
        ctx.obj.vertices = ctx.obj.vertices.filter(v => v.id !== id);
        ctx.obj.aristas = ctx.obj.aristas.filter(e => e.inicio !== id && e.fin !== id);
        if (inp) inp.value = '';
        ARB[mode][ctx.hlN] = {}; ARB[mode][ctx.hlE] = {};
        resetComputed(mode);
        const m = `Vértice <strong>"${E.esc(id)}"</strong> eliminado de ${ctx.tag}.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Vértice', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(480));
    },

    addEdge(mode, slot) {
      E.cancelAll();
      const ctx = getCtx(mode, slot);
      const aEl = document.getElementById('arbAIni'), bEl = document.getElementById('arbAFin'), pEl = document.getElementById('arbAPeso');
      const a = G.norm(aEl?.value), b = G.norm(bEl?.value);
      if (!a || !b) return this.setMsg(mode, 'Ingrese vértice inicio y fin.', 'warning');
      if (a === b) return this.setMsg(mode, 'No se permiten lazos.', 'warning');
      if (!ctx.obj.vertices.some(v => v.id === a) || !ctx.obj.vertices.some(v => v.id === b)) return this.setMsg(mode, 'Ambos vértices deben existir.', 'warning');
      const k = G.edgeKeyUnd(a, b);
      if (ctx.obj.aristas.some(e => G.edgeKeyUnd(e.inicio, e.fin) === k)) return this.setMsg(mode, 'La arista ya existe.', 'warning');
      const edge = { inicio: a, fin: b };
      if (ctx.weighted) {
        const raw = (pEl?.value ?? '').trim(), p = Number(raw);
        if (raw === '' || Number.isNaN(p)) return this.setMsg(mode, 'El peso debe ser numérico.', 'warning');
        edge.peso = p;
      }
      if (ctx.noCycles && createsCycle(ctx.obj.vertices, ctx.obj.aristas, a, b)) {
        ARB[mode][ctx.hlN] = { [a]: 'delete', [b]: 'delete' }; E.animating = true; renderAll(mode);
        this.setMsg(mode, `Restricción de árbol: (${E.esc(a)}—${E.esc(b)}) formaría un ciclo.`, 'danger');
        E.schedule(() => { ARB[mode][ctx.hlN] = {}; E.animating = false; renderAll(mode); }, E.delay(650));
        return;
      }
      ctx.obj.aristas.push(edge);
      if (aEl) aEl.value = ''; if (bEl) bEl.value = ''; if (pEl) pEl.value = '';
      resetComputed(mode);
      ARB[mode][ctx.hlN] = { [a]: 'eval', [b]: 'eval' }; ARB[mode][ctx.hlE] = { [k]: 'insert' };
      const m = `Arista <strong>${E.esc(a)}—${E.esc(b)}</strong>${ctx.weighted ? ` (peso ${edge.peso})` : ''} agregada.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Arista', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { ARB[mode][ctx.hlN] = {}; ARB[mode][ctx.hlE] = {}; E.animating = false; renderAll(mode); }, E.delay(620));
    },

    delEdge(mode, slot) {
      E.cancelAll();
      const ctx = getCtx(mode, slot);
      const aEl = document.getElementById('arbAIni'), bEl = document.getElementById('arbAFin');
      const a = G.norm(aEl?.value), b = G.norm(bEl?.value), k = G.edgeKeyUnd(a, b);
      if (!ctx.obj.aristas.some(e => G.edgeKeyUnd(e.inicio, e.fin) === k)) return this.setMsg(mode, 'Arista no encontrada.', 'warning');
      ARB[mode][ctx.hlE] = { [k]: 'delete' }; E.animating = true; renderAll(mode);
      E.schedule(() => {
        ctx.obj.aristas = ctx.obj.aristas.filter(e => G.edgeKeyUnd(e.inicio, e.fin) !== k);
        if (aEl) aEl.value = ''; if (bEl) bEl.value = '';
        ARB[mode][ctx.hlE] = {}; resetComputed(mode);
        const m = `Arista <strong>${E.esc(a)}—${E.esc(b)}</strong> eliminada.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Arista', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(480));
    },

    runCentro() {
      E.cancelAll();
      const c = ARB.centro, modKey = CC2.App.getModuleKey();
      if (!isTree(c.vertices, c.aristas)) return this.setMsg('centro', 'Debe ser un árbol válido (conexo, sin ciclos y |A| = |S| − 1).', 'danger');

      let aliveV = c.vertices.map(v => ({ ...v }));
      let aliveE = c.aristas.map(e => ({ ...e }));
      const steps = [];
      while (aliveV.length > 2) {
        const adj = buildAdj(aliveV, aliveE);
        const leaves = aliveV.filter(v => (adj[v.id] || []).length <= 1).map(v => v.id);
        if (!leaves.length) break;
        const lSet = new Set(leaves);
        const nextV = aliveV.filter(v => !lSet.has(v.id));
        const nextE = aliveE.filter(e => !lSet.has(e.inicio) && !lSet.has(e.fin));
        steps.push({ prevV: aliveV, prevE: aliveE, hojas: leaves, nextV, nextE });
        aliveV = nextV; aliveE = nextE;
      }

      E.animating = true;
      c.resV = c.vertices.map(v => ({ ...v })); c.resE = c.aristas.map(e => ({ ...e }));
      c.hlResN = {}; c.hlResE = {}; c.resText = 'Ejecutando poda de hojas (grado ≤ 1)...';
      renderAll('centro');
      E.addLog(modKey, 'Centro / Bicentro', `Iniciando poda en T (|S|=${c.vertices.length}).`, 'info');

      let t = E.delay(380);
      steps.forEach((st, i) => {
        E.schedule(() => {
          c.resV = st.prevV; c.resE = st.prevE;
          const hlN = {}, hlE = {}, lSet = new Set(st.hojas);
          st.hojas.forEach(h => { hlN[h] = 'hoja'; });
          st.prevE.forEach(e => { if (lSet.has(e.inicio) || lSet.has(e.fin)) hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'delete'; });
          c.hlResN = hlN; c.hlResE = hlE;
          c.resText = `Paso ${i + 1}: podando hojas <strong>{${st.hojas.map(E.esc).join(', ')}}</strong>.`;
          renderAll('centro');
          E.addLog(modKey, `Poda ${i + 1}`, `Hojas eliminadas: <code>{${st.hojas.map(E.esc).join(', ')}}</code>.`, 'step');
        }, t);
        t += E.delay(720);
        E.schedule(() => {
          c.resV = st.nextV; c.resE = st.nextE; c.hlResN = {}; c.hlResE = {};
          renderAll('centro');
        }, t);
        t += E.delay(540);
      });

      E.schedule(() => {
        c.resV = aliveV; c.resE = aliveE;
        const hlC = {}, hlE = {};
        aliveV.forEach(v => { hlC[v.id] = 'centro'; });
        aliveE.forEach(e => { hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'found'; });
        c.hlResN = hlC; c.hlResE = hlE; c.hlInitN = { ...hlC };
        const names = aliveV.map(v => E.esc(v.id));
        const txt = names.length === 1 ? `Centro del árbol: <strong>${names[0]}</strong>` : `Bicentro del árbol: <strong>{${names.join(', ')}}</strong>`;
        c.resText = txt;
        this.setMsg('centro', txt, 'success'); E.addLog(modKey, 'Resultado', txt, 'success');
        renderAll('centro'); E.animating = false;
      }, t);
    },

    runMst() {
      E.cancelAll();
      const m = ARB.mst, modKey = CC2.App.getModuleKey();
      if (!m.vertices.length || !m.aristas.length) return this.setMsg('mst', 'Ingrese vértices y aristas ponderadas.', 'warning');
      if (!isConnected(m.vertices, m.aristas)) return this.setMsg('mst', 'El grafo debe ser conexo para calcular un AEM.', 'danger');

      const parent = {}, rank = {};
      m.vertices.forEach(v => { parent[v.id] = v.id; rank[v.id] = 0; });
      const find = x => parent[x] !== x ? (parent[x] = find(parent[x])) : x;
      const unite = (a, b) => {
        const ra = find(a), rb = find(b); if (ra === rb) return false;
        if (rank[ra] < rank[rb]) parent[ra] = rb;
        else if (rank[ra] > rank[rb]) parent[rb] = ra;
        else { parent[rb] = ra; rank[ra]++; }
        return true;
      };

      const sorted = m.aristas.slice().sort((a, b) => a.peso - b.peso);
      const decs = sorted.map(e => ({ edge: { ...e }, key: G.edgeKeyUnd(e.inicio, e.fin), ok: unite(e.inicio, e.fin) }));
      const mstFinal = decs.filter(d => d.ok).map(d => d.edge);
      const compFinal = decs.filter(d => !d.ok).map(d => d.edge);

      E.animating = true;
      m.mstE = []; m.compE = []; m.hlOrigN = {}; m.hlOrigE = {}; m.hlMstE = {}; m.hlCompE = {};
      renderAll('mst');
      E.addLog(modKey, 'AEM (Kruskal)', `Evaluando ${sorted.length} aristas ordenadas por peso.`, 'info');

      const settled = {};
      let t = E.delay(260);
      decs.forEach((d, i) => {
        E.schedule(() => {
          m.hlOrigE = { ...settled, [d.key]: 'eval' }; m.hlOrigN = { [d.edge.inicio]: 'eval', [d.edge.fin]: 'eval' };
          renderAll('mst');
        }, t);
        t += E.delay(420);
        E.schedule(() => {
          if (d.ok) {
            settled[d.key] = 'mst'; m.mstE.push(d.edge); m.hlMstE = { [d.key]: 'insert' }; m.hlCompE = {};
            E.addLog(modKey, `Rama #${m.mstE.length}`, `Aceptada ${E.esc(d.edge.inicio)}—${E.esc(d.edge.fin)} (peso ${d.edge.peso}) → T.`, 'success');
          } else {
            settled[d.key] = 'comp'; m.compE.push(d.edge); m.hlCompE = { [d.key]: 'delete' }; m.hlMstE = {};
            E.addLog(modKey, `Cuerda #${m.compE.length}`, `Descartada ${E.esc(d.edge.inicio)}—${E.esc(d.edge.fin)} (ciclo) → T̄.`, 'warning');
          }
          m.hlOrigE = { ...settled }; m.hlOrigN = {};
          renderAll('mst');
        }, t);
        t += E.delay(380);
      });

      E.schedule(() => {
        m.mstE = mstFinal; m.compE = compFinal; m.hlMstE = {}; m.hlCompE = {};
        const pesoT = sumW(mstFinal);
        m.notMst = makeNotation(m.vertices, mstFinal, true, { base: 'T', sSub: 'T', aSub: 'T', weightOnly: true }) +
          `<div class="mt-1 pt-1 border-t border-blue-200 font-mono text-[11px] text-blue-900"><strong>Rango:</strong> ${mstFinal.length} · <strong>Peso(T):</strong> ${pesoT}</div>`;
        m.notComp = makeNotation(m.vertices, compFinal, true, { base: '<span class="overline-txt">T</span>', sSub: 'T', aSub: '<span class="overline-txt">T</span>', weightOnly: true }) +
          `<div class="mt-1 pt-1 border-t border-orange-200 font-mono text-[11px] text-orange-900"><strong>Nulidad (# cuerdas):</strong> ${compFinal.length}</div>`;
        const msg = `AEM calculado: <strong>Rango = ${mstFinal.length}</strong>, <strong>Peso(T) = ${pesoT}</strong>, <strong>Nulidad = ${compFinal.length}</strong>.`;
        this.setMsg('mst', msg, 'success'); E.addLog(modKey, 'Resultado', msg, 'success');
        renderAll('mst'); E.animating = false;
      }, t);
    },

    runDistancia() {
      E.cancelAll();
      const d = ARB.distancia, modKey = CC2.App.getModuleKey();
      if (!isTree(d.t1.vertices, d.t1.aristas)) return this.setMsg('distancia', 'T1 debe ser un árbol válido.', 'danger');
      if (!isTree(d.t2.vertices, d.t2.aristas)) return this.setMsg('distancia', 'T2 debe ser un árbol válido.', 'danger');

      const uMap = new Map();
      d.t1.aristas.concat(d.t2.aristas).forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); if (!uMap.has(k)) uMap.set(k, { ...e, peso: Number(e.peso) }); });
      const uni = Array.from(uMap.values());
      const m2 = new Map(d.t2.aristas.map(e => [G.edgeKeyUnd(e.inicio, e.fin), Number(e.peso)]));
      const inter = [], interKeys = new Set();
      d.t1.aristas.forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); if (m2.has(k)) { inter.push({ ...e, peso: Number(e.peso) }); interKeys.add(k); } });
      const wU = sumW(uni), wI = sumW(inter), dist = (wU - wI) / 2;

      E.animating = true;
      d.hl1N = {}; d.t1.vertices.forEach(v => { d.hl1N[v.id] = 'eval'; });
      renderAll('distancia');

      E.schedule(() => {
        d.hl1N = {}; d.hl2N = {}; d.t2.vertices.forEach(v => { d.hl2N[v.id] = 'pivot'; });
        renderAll('distancia');
      }, E.delay(450));

      E.schedule(() => {
        d.hl1N = {}; d.hl2N = {}; d.hl1E = {}; d.hl2E = {};
        d.t1.aristas.forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); d.hl1E[k] = interKeys.has(k) ? 'found' : 'mst'; });
        d.t2.aristas.forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); d.hl2E[k] = interKeys.has(k) ? 'found' : 'mst'; });
        d.resHtml = `<div class="font-mono text-[11px] space-y-0.5">
          <div><strong>Unión:</strong> {${uni.length ? G.formatRepeatedCompact(uni.map(e => e.peso)) : 'vacía'}} · <strong>w(∪) = ${wU}</strong></div>
          <div><strong>Intersección:</strong> {${inter.length ? G.formatRepeatedCompact(inter.map(e => e.peso)) : 'vacía'}} · <strong>w(∩) = ${wI}</strong></div>
          <div class="pt-1 border-t border-emerald-200 text-emerald-900 font-bold">d(T1, T2) = (${wU} − ${wI}) / 2 = ${dist}</div></div>`;
        const msg = `Distancia calculada: <strong>d(T1, T2) = ${dist}</strong>.`;
        this.setMsg('distancia', msg, 'success'); E.addLog(modKey, 'Distancia', msg, 'success');
        renderAll('distancia'); E.animating = false;
      }, E.delay(950));
    },

    clear(mode) {
      L.confirm('Limpiar árboles', '¿Desea limpiar la estructura actual?', 'Limpiar', true, () => {
        E.cancelAll();
        if (mode === 'centro') { ARB.centro.vertices = []; ARB.centro.aristas = []; ARB.centro.hlInitN = {}; ARB.centro.hlInitE = {}; }
        else if (mode === 'mst') { ARB.mst.vertices = []; ARB.mst.aristas = []; ARB.mst.hlOrigN = {}; ARB.mst.hlOrigE = {}; }
        else { ARB.distancia.t1 = { vertices: [], aristas: [] }; ARB.distancia.t2 = { vertices: [], aristas: [] }; ARB.distancia.hl1E = {}; ARB.distancia.hl2E = {}; }
        resetComputed(mode); this.setMsg(mode, 'Estructura limpiada.', 'info'); renderAll(mode);
      });
    },

    save(mode, onlyMstT = false) {
      if (mode === 'centro') {
        const c = ARB.centro; if (!c.vertices.length) return this.setMsg('centro', 'No hay árbol para guardar.', 'warning');
        const payload = { tipo: 'centro_bicentro_arbol', vertices: c.vertices, aristas: c.aristas };
        L.downloadJson(payload, 'centro_bicentro_arbol.json');
        L.save({ compatGroup: 'grafo_generico', name: `Árbol Centro (|S|=${c.vertices.length})`, summary: 'Árbol sin ciclos', payload });
      } else if (mode === 'mst') {
        const m = ARB.mst, edges = onlyMstT ? m.mstE : m.aristas;
        if (!m.vertices.length || (onlyMstT && !edges.length)) return this.setMsg('mst', 'No hay datos para guardar.', 'warning');
        const payload = { tipo: 'aem_grafo', vertices: m.vertices, aristas: edges };
        L.downloadJson(payload, onlyMstT ? 'aem_resultado_T.json' : 'aem_grafo.json');
        L.save({ compatGroup: 'grafo_generico', name: `${onlyMstT ? 'AEM T' : 'Grafo AEM'} (|S|=${m.vertices.length})`, summary: `peso=${sumW(edges)}`, payload });
      } else {
        const d = ARB.distancia;
        const payload = { tipo: 'distancia_arboles', t1: d.t1, t2: d.t2 };
        L.downloadJson(payload, 'distancia_arboles.json');
        L.save({ compatGroup: 'distancia_arboles', name: `T1(${d.t1.vertices.length}) & T2(${d.t2.vertices.length})`, summary: 'Distancia árboles', payload });
      }
      this.setMsg(mode, 'Guardado en JSON y Biblioteca compartida.', 'success');
    },

    load(mode, slot = null) {
      L.openLoaderModal(['grafo_generico', 'distancia_arboles', 'operaciones_un_grafo', 'operaciones_dos_grafos'], (data, src, err) => {
        if (err || !data) return this.setMsg(mode, 'Error al cargar JSON.', 'danger');
        E.cancelAll();
        if (mode === 'distancia' && !slot && data.tipo === 'distancia_arboles' && data.t1 && data.t2) {
          ARB.distancia.t1 = G.parseUniversalGraph(data.t1); ARB.distancia.t2 = G.parseUniversalGraph(data.t2);
          resetComputed('distancia'); this.setMsg('distancia', `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
          return CC2.App.refreshWorkspace();
        }
        const parsed = G.parseUniversalGraph(data);
        if (mode === 'centro') { ARB.centro.vertices = parsed.vertices; ARB.centro.aristas = parsed.aristas; }
        else if (mode === 'mst') { ARB.mst.vertices = parsed.vertices; ARB.mst.aristas = parsed.aristas; }
        else { ARB.distancia[slot || ARB.distancia.activeEditor] = parsed; }
        resetComputed(mode); this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModArboles = API;

  CC2.registerModule('grafos', 'arboles', {
    renderWorkspace(branch, category, subtopic) {
      const mode = subtopic.id === 'centro' ? 'centro' : (subtopic.id === 'distancia' ? 'distancia' : 'mst');
      const modKey = CC2.App.getModuleKey();
      const slot = mode === 'distancia' ? ARB.distancia.activeEditor : null;
      const weighted = mode !== 'centro';

      const controls = `
        <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
          <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">${subtopic.title}</h3><p class="text-[11px] text-slate-400">${mode === 'centro' ? 'Poda de hojas · sin ciclos' : mode === 'mst' ? 'Kruskal paso a paso · T y T̄' : 'd(T1, T2) = (w(∪) − w(∩)) / 2'}</p></div>
          ${mode === 'distancia' ? `
            <div class="flex gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button onclick="CC2.ModArboles.setDistEditor('t1')" class="flex-1 py-1.5 rounded-lg text-xs font-display font-bold ${slot==='t1'?'bg-navy-900 text-white':'text-slate-600'}">Árbol T1 (${ARB.distancia.t1.vertices.length})</button>
              <button onclick="CC2.ModArboles.setDistEditor('t2')" class="flex-1 py-1.5 rounded-lg text-xs font-display font-bold ${slot==='t2'?'bg-teal-700 text-white':'text-slate-600'}">Árbol T2 (${ARB.distancia.t2.vertices.length})</button>
            </div>` : ''}
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="flex justify-between items-center">
              <span class="text-[11px] font-display font-bold text-navy-900 uppercase">Vértices</span>
              ${mode === 'distancia' ? `<button onclick="CC2.ModArboles.load('distancia','${slot}')" class="text-[10px] font-semibold text-blue-600 underline">Importar a ${slot.toUpperCase()}</button>` : ''}
            </div>
            <input id="arbVInput" type="text" placeholder="Nombre del vértice" onkeydown="if(event.key==='Enter') CC2.ModArboles.addVertex('${mode}','${slot||''}')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModArboles.addVertex('${mode}','${slot||''}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
              <button onclick="CC2.ModArboles.delVertex('${mode}','${slot||''}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Aristas${weighted ? ' ponderadas' : ''}</div>
            <div class="grid ${weighted ? 'grid-cols-3' : 'grid-cols-2'} gap-2">
              <input id="arbAIni" type="text" placeholder="Inicio" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <input id="arbAFin" type="text" placeholder="Fin" ${!weighted ? `onkeydown="if(event.key==='Enter') CC2.ModArboles.addEdge('${mode}')"` : ''} class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              ${weighted ? `<input id="arbAPeso" type="number" step="any" placeholder="Peso" onkeydown="if(event.key==='Enter') CC2.ModArboles.addEdge('${mode}','${slot||''}')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>` : ''}
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModArboles.addEdge('${mode}','${slot||''}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
              <button onclick="CC2.ModArboles.delEdge('${mode}','${slot||''}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80">
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModArboles.${mode==='centro'?'runCentro()':mode==='mst'?'runMst()':'runDistancia()'}" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">${mode==='centro'?'Hallar centro/bicentro':mode==='mst'?'Hallar AEM (T)':'Hallar distancia'}</button>
              <button onclick="CC2.ModArboles.clear('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            <button onclick="CC2.ModArboles.save('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
            <button onclick="CC2.ModArboles.load('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
          </div>
        </aside>`;

      const viz = mode === 'centro'
        ? `<div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div class="space-y-2.5"><div id="arbCNot1" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Árbol inicial (T)</div><div id="arbCCanvasIni" class="min-h-[295px]"></div></div></div>
            <div class="space-y-2.5"><div id="arbCNot2" class="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div><div class="rounded-xl border border-emerald-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-emerald-50/60 border-b text-xs font-display font-bold text-emerald-900">Animación de poda</div><div id="arbCCanvasRes" class="min-h-[295px]"></div></div></div>
          </div>`
        : mode === 'mst'
        ? `<div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3"><div id="arbMNotO" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="arbMNotT" class="p-3 rounded-xl bg-blue-50/60 border border-blue-200"></div><div id="arbMNotC" class="p-3 rounded-xl bg-orange-50/60 border border-orange-200"></div></div>
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Grafo original (G)</div><div id="arbMCanvasO" class="min-h-[270px]"></div></div>
              <div class="rounded-xl border border-blue-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-blue-50/60 border-b flex justify-between items-center"><span class="text-xs font-display font-bold text-blue-900">AEM (T)</span><button onclick="CC2.ModArboles.save('mst', true)" class="px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-blue-700 text-[10px] font-semibold">Guardar T</button></div><div id="arbMCanvasT" class="min-h-[270px]"></div></div>
              <div class="rounded-xl border border-orange-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-orange-50/60 border-b text-xs font-display font-bold text-orange-900">Complemento (<span class="overline-txt">T</span>)</div><div id="arbMCanvasC" class="min-h-[270px]"></div></div>
            </div>
          </div>`
        : `<div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3"><div id="arbDNot1" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="arbDNot2" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="arbDNotR" class="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div></div>
            <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Árbol T1</div><div id="arbDCanvas1" class="min-h-[285px]"></div></div>
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold text-teal-800">Árbol T2</div><div id="arbDCanvas2" class="min-h-[285px]"></div></div>
            </div>
          </div>`;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'arbStatusBanner', ARB[mode].msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      renderAll(subtopicId === 'centro' ? 'centro' : (subtopicId === 'distancia' ? 'distancia' : 'mst'));
    }
  });
})(window.CC2);
