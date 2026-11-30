/**
 * js/grafos/algoritmos.js
 * Algoritmos sobre Grafos Dirigidos Conexos:
 * - Función Ordinal (etiquetado topológico base 1 o aleatorio determinista si hay circuitos)
 * - Bellman: λ(j) = min(λ(i) + V_ij)
 * - Dijkstra: etiquetas temporales [d, i] y definitivas [d, i]*
 * - Floyd: Matriz Inicial + J = 1..n (D_ij + D_jk < D_ik) con vista compacta (•••)
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;
  const G = CC2.GraphCore;

  const mkState = weighted => ({
    weighted, vertices: [], aristas: [], hasResult: false,
    resHtml: 'Pulse <strong>Aplicar algoritmo</strong>.',
    nodeText: {}, nodeSub: {}, hlOrigN: {}, hlOrigE: {}, hlResN: {}, hlResE: {},
    matrices: [], msg: null
  });

  const ALG = {
    ordinal: mkState(false),
    bellman: mkState(true),
    dijkstra: mkState(true),
    floyd: mkState(true)
  };

  function isWeaklyConnected(vertices, edges) {
    if (!vertices.length) return false;
    const adj = {}; vertices.forEach(v => { adj[v.id] = []; });
    edges.forEach(e => { if (adj[e.inicio] && adj[e.fin]) { adj[e.inicio].push(e.fin); adj[e.fin].push(e.inicio); } });
    const vis = new Set(), stk = [vertices[0].id];
    while (stk.length) {
      const u = stk.pop(); if (vis.has(u)) continue; vis.add(u);
      (adj[u] || []).forEach(w => { if (!vis.has(w)) stk.push(w); });
    }
    return vis.size === vertices.length;
  }

  // Algoritmo exacto de FuncionOrdinal.js (incluye desempate por y, x, id y PRNG en circuitos)
  function computeOrdinal(vertices, edges) {
    const byId = {}, inDeg = {}, adj = {};
    vertices.forEach(v => { byId[v.id] = v; inDeg[v.id] = 0; adj[v.id] = []; });
    edges.forEach(e => { if (byId[e.inicio] && byId[e.fin]) { inDeg[e.fin]++; adj[e.inicio].push(e.fin); } });

    const pending = Object.keys(inDeg).filter(id => inDeg[id] === 0);
    const unassigned = new Set(vertices.map(v => v.id));
    let order = [], hasCycle = false;

    while (unassigned.size) {
      if (!pending.length) { hasCycle = true; break; }
      pending.sort((a, b) => byId[a].y !== byId[b].y ? byId[a].y - byId[b].y : (byId[a].x !== byId[b].x ? byId[a].x - byId[b].x : a.localeCompare(b)));
      const u = pending.shift();
      if (!unassigned.has(u)) continue;
      unassigned.delete(u); order.push(u);
      adj[u].forEach(v => { if (unassigned.has(v) && --inDeg[v] === 0 && !pending.includes(v)) pending.push(v); });
    }

    if (hasCycle) {
      order = vertices.map(v => v.id).sort((a, b) => a.localeCompare(b));
      const seedStr = order.join(',') + '|' + edges.map(e => `${e.inicio}->${e.fin}`).sort().join(',');
      let hash = 0;
      for (let i = 0; i < seedStr.length; i++) { hash = ((hash << 5) - hash) + seedStr.charCodeAt(i); hash |= 0; }
      hash = Math.abs(hash);
      const prng = () => { hash = (hash * 9301 + 49297) % 233280; return hash / 233280; };
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(prng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    }

    const map = {};
    const detailed = order.map((id, i) => { map[id] = i + 1; return { id, ordinal: i + 1 }; });
    return { hasCycle, order: detailed, map };
  }

  function renderMatrixHtml(mObj, isLast) {
    const { name, values, labels, pivotIdx, updatedKeys } = mObj;
    const vis = E.compactIndices(labels.length, 10, pivotIdx >= 0 ? [pivotIdx] : []);
    return `
      <div class="rounded-xl border ${isLast ? 'border-blue-300 ring-2 ring-blue-500/15' : 'border-slate-200'} bg-white overflow-hidden">
        <div class="px-3 py-1.5 ${isLast ? 'bg-blue-50 text-blue-900' : 'bg-slate-50 text-navy-900'} border-b border-slate-200 flex justify-between text-xs font-display font-bold">
          <span>${E.esc(name)}</span><span class="font-mono text-[10px] opacity-65">${labels.length}×${labels.length}</span>
        </div>
        <div class="p-2 overflow-x-auto">
          <table class="cc2-matrix-table">
            <thead><tr><th></th>${vis.map(c => c === -1 ? '<th>•••</th>' : `<th class="${c === pivotIdx ? 'mat-pivot' : ''}">${E.esc(labels[c])}</th>`).join('')}</tr></thead>
            <tbody>${vis.map(r => r === -1
              ? `<tr><th>•••</th>${vis.map(() => '<td class="text-slate-300">⋮</td>').join('')}</tr>`
              : `<tr><th class="${r === pivotIdx ? 'mat-pivot' : ''}">${E.esc(labels[r])}</th>${vis.map(c => {
                if (c === -1) return '<td class="text-slate-300">•••</td>';
                const v = values[r][c], upd = updatedKeys && updatedKeys.has(`${r},${c}`);
                return `<td class="${upd ? 'mat-updated' : (r === pivotIdx || c === pivotIdx ? 'bg-amber-50/40' : '')}">${Number.isFinite(v) ? v : '&infin;'}</td>`;
              }).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  function renderAll(mode) {
    const st = ALG[mode];
    const notEl = document.getElementById('algNotacion'), resEl = document.getElementById('algResBox');
    if (notEl) {
      const rawA = st.aristas.map(e => st.weighted ? String(e.peso) : `${e.inicio}->${e.fin}`);
      notEl.innerHTML = `<div class="font-display font-bold text-xs text-navy-900 mb-1">G = {S, A} (|S|=${st.vertices.length}, |A|=${st.aristas.length})</div>
        <div class="font-mono text-[11px] text-slate-700"><strong>S</strong>={${G.formatVerticesCompact(st.vertices)}}<br><strong>A</strong>={${G.formatRepeatedCompact(rawA)}}</div>`;
    }
    if (resEl) resEl.innerHTML = `<div class="font-display font-bold text-xs text-emerald-800 mb-1">Resultado</div><div class="text-xs text-slate-700 leading-relaxed">${st.resHtml}</div>`;

    const h = mode === 'floyd' ? 265 : 315;
    G.renderD3('algCanvasOrig', st.vertices, st.aristas, { directed: true, showWeight: st.weighted, hlNodes: st.hlOrigN, hlEdges: st.hlOrigE, height: h });
    G.renderD3('algCanvasRes', st.hasResult ? st.vertices : [], st.hasResult ? st.aristas : [], {
      directed: true, showWeight: st.weighted, hlNodes: st.hlResN, hlEdges: st.hlResE,
      nodeTextMap: st.nodeText, nodeSubTextMap: st.nodeSub, height: h,
      emptyText: 'Pulse "Aplicar algoritmo" para ver la animación.'
    });

    if (mode === 'floyd') {
      const mEl = document.getElementById('algFloydMatrices');
      if (mEl) mEl.innerHTML = st.matrices.length ? st.matrices.map((m, i) => renderMatrixHtml(m, i === st.matrices.length - 1)).join('') : '<div class="text-xs text-slate-400 text-center py-8">Matrices pendientes de cálculo.</div>';
    }
  }

  function resetResult(mode) {
    const st = ALG[mode];
    st.hasResult = false; st.resHtml = 'Pulse <strong>Aplicar algoritmo</strong>.';
    st.nodeText = {}; st.nodeSub = {}; st.hlResN = {}; st.hlResE = {}; st.matrices = [];
  }

  const API = {
    setMsg(mode, html, type) {
      ALG[mode].msg = { html, type };
      const el = document.getElementById('algStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(ALG[mode].msg);
    },

    addVertex(mode) {
      E.cancelAll();
      const st = ALG[mode], inp = document.getElementById('algVInput'), id = G.norm(inp?.value);
      if (!id) return this.setMsg(mode, 'Ingrese un vértice válido.', 'warning');
      if (st.vertices.some(v => v.id === id)) return this.setMsg(mode, `"${E.esc(id)}" ya existe.`, 'warning');
      const p = G.nextPosition(st.vertices.length, st.vertices.length + 1);
      st.vertices.push({ id, x: p.x, y: p.y });
      if (inp) inp.value = '';
      resetResult(mode); st.hlOrigN = { [id]: 'insert' }; st.hlOrigE = {};
      const m = `Vértice <strong>"${E.esc(id)}"</strong> agregado.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Vértice', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { st.hlOrigN = {}; E.animating = false; renderAll(mode); }, E.delay(600));
    },

    delVertex(mode) {
      E.cancelAll();
      const st = ALG[mode], inp = document.getElementById('algVInput'), id = G.norm(inp?.value);
      if (!id || !st.vertices.some(v => v.id === id)) return this.setMsg(mode, 'El vértice no existe.', 'warning');
      const inc = {}; st.aristas.forEach(e => { if (e.inicio === id || e.fin === id) inc[G.edgeKeyDir(e.inicio, e.fin)] = 'delete'; });
      st.hlOrigN = { [id]: 'delete' }; st.hlOrigE = inc; E.animating = true; renderAll(mode);
      E.schedule(() => {
        st.vertices = st.vertices.filter(v => v.id !== id);
        st.aristas = st.aristas.filter(e => e.inicio !== id && e.fin !== id);
        if (inp) inp.value = '';
        st.hlOrigN = {}; st.hlOrigE = {}; resetResult(mode);
        const m = `Vértice <strong>"${E.esc(id)}"</strong> eliminado.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Vértice', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(480));
    },

    addEdge(mode) {
      E.cancelAll();
      const st = ALG[mode];
      const uEl = document.getElementById('algAIni'), vEl = document.getElementById('algAFin'), dEl = document.getElementById('algADir'), pEl = document.getElementById('algAPeso');
      let inicio = G.norm(uEl?.value), fin = G.norm(vEl?.value);
      if ((dEl?.value || 'forward') === 'reverse') [inicio, fin] = [fin, inicio];
      if (!inicio || !fin) return this.setMsg(mode, 'Ingrese inicio y fin.', 'warning');
      if (inicio === fin) return this.setMsg(mode, 'No se permiten lazos.', 'warning');
      if (!st.vertices.some(v => v.id === inicio) || !st.vertices.some(v => v.id === fin)) return this.setMsg(mode, 'Ambos vértices deben existir.', 'warning');
      const k = G.edgeKeyDir(inicio, fin);
      if (st.aristas.some(e => G.edgeKeyDir(e.inicio, e.fin) === k)) return this.setMsg(mode, 'La arista dirigida ya existe.', 'warning');
      const edge = { inicio, fin };
      if (st.weighted) {
        const raw = (pEl?.value ?? '').trim(), p = Number(raw);
        if (raw === '' || Number.isNaN(p) || p <= 0) return this.setMsg(mode, 'El peso debe ser numérico y positivo (> 0).', 'warning');
        edge.peso = p;
      }
      st.aristas.push(edge);
      if (uEl) uEl.value = ''; if (vEl) vEl.value = ''; if (pEl) pEl.value = '';
      resetResult(mode); st.hlOrigN = { [inicio]: 'eval', [fin]: 'eval' }; st.hlOrigE = { [k]: 'insert' };
      const m = `Arista dirigida <strong>${E.esc(inicio)} → ${E.esc(fin)}</strong>${st.weighted ? ` (peso ${edge.peso})` : ''} agregada.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Arista', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { st.hlOrigN = {}; st.hlOrigE = {}; E.animating = false; renderAll(mode); }, E.delay(600));
    },

    delEdge(mode) {
      E.cancelAll();
      const st = ALG[mode];
      const uEl = document.getElementById('algAIni'), vEl = document.getElementById('algAFin'), dEl = document.getElementById('algADir');
      let inicio = G.norm(uEl?.value), fin = G.norm(vEl?.value);
      if ((dEl?.value || 'forward') === 'reverse') [inicio, fin] = [fin, inicio];
      const k = G.edgeKeyDir(inicio, fin);
      if (!st.aristas.some(e => G.edgeKeyDir(e.inicio, e.fin) === k)) return this.setMsg(mode, 'No se encontró la arista dirigida.', 'warning');
      st.hlOrigE = { [k]: 'delete' }; E.animating = true; renderAll(mode);
      E.schedule(() => {
        st.aristas = st.aristas.filter(e => G.edgeKeyDir(e.inicio, e.fin) !== k);
        if (uEl) uEl.value = ''; if (vEl) vEl.value = '';
        st.hlOrigE = {}; resetResult(mode);
        const m = `Arista <strong>${E.esc(inicio)} → ${E.esc(fin)}</strong> eliminada.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Arista', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(480));
    },

    run(mode) {
      E.cancelAll();
      const st = ALG[mode], modKey = CC2.App.getModuleKey();
      if (!st.vertices.length || !st.aristas.length) return this.setMsg(mode, 'Ingrese vértices y aristas dirigidas.', 'warning');
      if (!isWeaklyConnected(st.vertices, st.aristas)) return this.setMsg(mode, 'El grafo dirigido debe ser conexo.', 'danger');

      const ord = computeOrdinal(st.vertices, st.aristas);
      const fuente = ord.order[0].id, destino = ord.order[ord.order.length - 1].id, ordMap = ord.map;

      E.animating = true; st.hasResult = true; st.nodeText = {}; st.nodeSub = {}; st.hlResN = {}; st.hlResE = {}; st.matrices = [];

      if (mode === 'ordinal') {
        const done = {};
        let t = E.delay(220);
        ord.order.forEach(item => {
          E.schedule(() => {
            st.nodeText[item.id] = String(item.ordinal); st.nodeSub[item.id] = `(${item.id})`;
            st.hlResN = { ...done, [item.id]: 'eval' };
            st.resHtml = `Etiquetando <strong>${E.esc(item.id)}</strong> → ordinal <strong>${item.ordinal}</strong>.`;
            renderAll('ordinal');
            E.addLog(modKey, `Ordinal ${item.ordinal}`, `${E.esc(item.id)} → <code>${item.ordinal}</code>`, 'step');
            done[item.id] = 'active';
          }, t);
          t += E.delay(440);
        });
        E.schedule(() => {
          st.hlResN = done;
          st.resHtml = `<strong>Función Ordinal completada${ord.hasCycle ? ' (con circuitos)' : ''}.</strong>`;
          this.setMsg('ordinal', ord.hasCycle ? 'Etiquetado aleatorio determinista por presencia de circuitos.' : 'Función Ordinal aplicada correctamente.', ord.hasCycle ? 'warning' : 'success');
          renderAll('ordinal'); E.animating = false;
        }, t);
        return;
      }

      ord.order.forEach(o => { st.nodeText[o.id] = String(o.ordinal); });

      if (mode === 'bellman') {
        const dist = {}, pred = {};
        st.vertices.forEach(v => { dist[v.id] = Infinity; pred[v.id] = null; });
        dist[fuente] = 0;
        const pasos = [];
        ord.order.forEach(item => {
          const v = item.id;
          if (v !== fuente) {
            const cands = st.aristas.filter(e => e.fin === v && Number.isFinite(dist[e.inicio]))
              .map(e => ({ from: e.inicio, val: dist[e.inicio] + Number(e.peso) }))
              .sort((a, b) => a.val !== b.val ? a.val - b.val : a.from.localeCompare(b.from));
            if (cands.length) { dist[v] = cands[0].val; pred[v] = cands[0].from; }
          }
          pasos.push({ id: v, ord: item.ordinal, lambda: dist[v], from: pred[v] });
        });

        let t = E.delay(220);
        pasos.forEach(p => {
          E.schedule(() => {
            st.hlResN = { [p.id]: 'eval' };
            st.hlResE = p.from ? { [G.edgeKeyDir(p.from, p.id)]: 'insert' } : {};
            st.nodeSub[p.id] = `λ=${Number.isFinite(p.lambda) ? p.lambda : 'inf'}`;
            st.resHtml = `Procesando <strong>${E.esc(p.id)} (${p.ord})</strong> → <code>${st.nodeSub[p.id]}</code>.`;
            renderAll('bellman');
            E.addLog(modKey, `λ(${p.ord})`, `${E.esc(p.id)}: <code>${st.nodeSub[p.id]}</code>`, 'step');
          }, t);
          t += E.delay(500);
        });

        E.schedule(() => {
          const pNodes = {}, pEdges = {}, path = [];
          if (Number.isFinite(dist[destino])) {
            let cur = destino; path.unshift(cur); pNodes[cur] = 'active';
            while (cur !== fuente && pred[cur]) { pEdges[G.edgeKeyDir(pred[cur], cur)] = 'result'; cur = pred[cur]; path.unshift(cur); pNodes[cur] = 'active'; }
          }
          st.hlResN = pNodes; st.hlResE = pEdges;
          const m = Number.isFinite(dist[destino]) ? `Camino mínimo: <strong>${path.join(' → ')}</strong> (Costo = ${dist[destino]}).` : 'No existe camino al destino.';
          st.resHtml = m; this.setMsg('bellman', m, ord.hasCycle ? 'warning' : 'success'); E.addLog(modKey, 'Resultado', m, 'success');
          renderAll('bellman'); E.animating = false;
        }, t);
        return;
      }

      if (mode === 'dijkstra') {
        const dist = {}, pred = {}, fixed = {}, temps = {};
        st.vertices.forEach(v => { dist[v.id] = Infinity; pred[v.id] = null; fixed[v.id] = false; temps[v.id] = []; });
        dist[fuente] = 0; fixed[fuente] = true;
        const fmt = (d, p, fx) => !Number.isFinite(d) ? '-' : `[${d}, ${p ? ordMap[p] : '-'}]${fx ? '*' : ''}`;
        const snaps = [];
        let active = fuente;
        while (active) {
          const evalE = [];
          st.aristas.filter(e => e.inicio === active && !fixed[e.fin]).forEach(e => {
            const c = dist[active] + Number(e.peso);
            temps[e.fin].push(`[${c}, ${ordMap[active]}]`);
            evalE.push({ key: G.edgeKeyDir(e.inicio, e.fin), imp: c < dist[e.fin] });
            if (c < dist[e.fin]) { dist[e.fin] = c; pred[e.fin] = active; }
          });
          let next = null;
          st.vertices.forEach(v => { if (!fixed[v.id] && Number.isFinite(dist[v.id]) && (!next || dist[v.id] < dist[next])) next = v.id; });
          if (next) fixed[next] = true;
          const sub = {};
          Object.keys(dist).forEach(id => {
            const perm = fmt(dist[id], pred[id], fixed[id]), base = perm.endsWith('*') ? perm.slice(0, -1) : perm;
            const lns = temps[id].filter(x => x !== base); if (perm !== '-') lns.push(perm); sub[id] = lns;
          });
          snaps.push({ active, next, evalE, fixed: Object.keys(fixed).filter(k => fixed[k]), sub });
          if (!next) break;
          active = next;
        }

        let t = E.delay(220);
        snaps.forEach((s, i) => {
          E.schedule(() => {
            const hlN = {}, hlE = {};
            s.fixed.forEach(id => { hlN[id] = 'active'; }); hlN[s.active] = 'eval';
            s.evalE.forEach(e => { hlE[e.key] = e.imp ? 'insert' : 'eval'; });
            st.hlResN = hlN; st.hlResE = hlE; st.nodeSub = s.sub;
            st.resHtml = `Iteración ${i + 1}: evaluando salidas de <strong>${E.esc(s.active)} (${ordMap[s.active]})</strong>${s.next ? ` → fija <strong>${E.esc(s.next)}</strong>` : ''}.`;
            renderAll('dijkstra'); E.addLog(modKey, `Paso ${i + 1}`, st.resHtml, 'step');
          }, t);
          t += E.delay(520);
        });

        E.schedule(() => {
          const pNodes = {}, pEdges = {}, path = [];
          if (Number.isFinite(dist[destino])) {
            let cur = destino; path.unshift(cur); pNodes[cur] = 'active';
            while (cur !== fuente && pred[cur]) { pEdges[G.edgeKeyDir(pred[cur], cur)] = 'result'; cur = pred[cur]; path.unshift(cur); pNodes[cur] = 'active'; }
          }
          st.hlResN = pNodes; st.hlResE = pEdges;
          const m = Number.isFinite(dist[destino]) ? `Camino mínimo: <strong>${path.join(' → ')}</strong> (Distancia = ${dist[destino]}).` : 'No existe camino al destino.';
          st.resHtml = m; this.setMsg('dijkstra', m, ord.hasCycle ? 'warning' : 'success'); E.addLog(modKey, 'Resultado', m, 'success');
          renderAll('dijkstra'); E.animating = false;
        }, t);
        return;
      }

      // ---- FLOYD ----
      const ids = ord.order.map(o => o.id), labels = ord.order.map(o => String(o.ordinal)), n = ids.length, idxMap = {};
      ids.forEach((id, i) => { idxMap[id] = i; st.nodeSub[id] = `(${id})`; });
      const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, k) => (i === k ? 0 : Infinity)));
      st.aristas.forEach(e => { const i = idxMap[e.inicio], k = idxMap[e.fin]; if (Number(e.peso) < d[i][k]) d[i][k] = Number(e.peso); });
      const cloneM = m => m.map(r => r.slice());
      const mats = [{ name: 'Matriz inicial', values: cloneM(d), labels, pivotIdx: -1, updatedKeys: new Set() }];
      for (let j = 0; j < n; j++) {
        const upd = new Set();
        for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
          if (Number.isFinite(d[i][j]) && Number.isFinite(d[j][k]) && d[i][j] + d[j][k] < d[i][k]) { d[i][k] = d[i][j] + d[j][k]; upd.add(`${i},${k}`); }
        }
        mats.push({ name: `J = ${j + 1} (${ids[j]})`, values: cloneM(d), labels, pivotIdx: j, updatedKeys: upd });
      }

      let t = E.delay(220);
      mats.forEach(mat => {
        E.schedule(() => {
          st.matrices.push(mat);
          st.hlResN = mat.pivotIdx >= 0 ? { [ids[mat.pivotIdx]]: 'eval' } : {};
          st.resHtml = mat.pivotIdx >= 0 ? `Iteración <strong>J = ${mat.pivotIdx + 1}</strong> · ${mat.updatedKeys.size} celda(s) mejorada(s).` : 'Matriz inicial construida.';
          renderAll('floyd');
          E.addLog(modKey, mat.name, st.resHtml, mat.updatedKeys.size ? 'success' : 'step');
        }, t);
        t += E.delay(520);
      });
      E.schedule(() => {
        ids.forEach(id => { st.hlResN[id] = 'active'; });
        this.setMsg('floyd', 'Floyd aplicado correctamente.', ord.hasCycle ? 'warning' : 'success');
        renderAll('floyd'); E.animating = false;
      }, t);
    },

    clear(mode) {
      L.confirm('Limpiar algoritmo', '¿Desea limpiar el grafo y resultados?', 'Limpiar', true, () => {
        E.cancelAll(); ALG[mode].vertices = []; ALG[mode].aristas = []; resetResult(mode);
        this.setMsg(mode, 'Estructura limpiada.', 'info'); renderAll(mode);
      });
    },

    save(mode) {
      const st = ALG[mode]; if (!st.vertices.length) return this.setMsg(mode, 'No hay grafo para guardar.', 'warning');
      const payload = { tipo: `${mode}_grafo`, vertices: st.vertices, aristas: st.aristas };
      L.downloadJson(payload, `${mode}_grafo.json`);
      L.save({ compatGroup: 'grafo_generico', name: `Algoritmo ${mode} (|S|=${st.vertices.length})`, summary: 'Grafo dirigido', payload });
      this.setMsg(mode, 'Guardado en JSON y Biblioteca compartida.', 'success');
    },

    load(mode) {
      L.openLoaderModal(['grafo_generico', 'operaciones_un_grafo', 'operaciones_dos_grafos', 'distancia_arboles'], (data, src, err) => {
        if (err || !data) return this.setMsg(mode, 'Error al cargar JSON.', 'danger');
        E.cancelAll();
        const parsed = G.parseUniversalGraph(data, { directed: true });
        ALG[mode].vertices = parsed.vertices;
        ALG[mode].aristas = parsed.aristas.map(e => ALG[mode].weighted ? { inicio: e.inicio, fin: e.fin, peso: Math.max(1, e.peso) } : { inicio: e.inicio, fin: e.fin });
        resetResult(mode); this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModAlgoritmos = API;

  CC2.registerModule('grafos', 'algoritmos', {
    renderWorkspace(branch, category, subtopic) {
      const mode = ['ordinal', 'bellman', 'dijkstra', 'floyd'].includes(subtopic.id) ? subtopic.id : 'dijkstra';
      const st = ALG[mode], modKey = CC2.App.getModuleKey();

      const controls = `
        <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
          <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">${subtopic.title}</h3><p class="text-[11px] text-slate-400">Grafo dirigido conexo${st.weighted ? ' ponderado (>0)' : ''}</p></div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Vértices</div>
            <input id="algVInput" type="text" placeholder="Nombre del vértice" onkeydown="if(event.key==='Enter') CC2.ModAlgoritmos.addVertex('${mode}')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModAlgoritmos.addVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
              <button onclick="CC2.ModAlgoritmos.delVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Aristas dirigidas</div>
            <div class="grid grid-cols-2 gap-2">
              <input id="algAIni" type="text" placeholder="Inicio" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <input id="algAFin" type="text" placeholder="Fin" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            </div>
            <div class="grid ${st.weighted ? 'grid-cols-2' : 'grid-cols-1'} gap-2">
              <select id="algADir" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"><option value="forward">Inicio → Fin</option><option value="reverse">Fin → Inicio</option></select>
              ${st.weighted ? `<input id="algAPeso" type="number" step="any" min="0.01" placeholder="Peso (>0)" onkeydown="if(event.key==='Enter') CC2.ModAlgoritmos.addEdge('${mode}')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>` : ''}
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModAlgoritmos.addEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
              <button onclick="CC2.ModAlgoritmos.delEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80">
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModAlgoritmos.run('${mode}')" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Aplicar algoritmo</button>
              <button onclick="CC2.ModAlgoritmos.clear('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            <button onclick="CC2.ModAlgoritmos.save('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
            <button onclick="CC2.ModAlgoritmos.load('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
          </div>
        </aside>`;

      const viz = mode === 'floyd'
        ? `<div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3"><div id="algNotacion" class="md:col-span-5 p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="algResBox" class="md:col-span-7 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div></div>
            <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div class="xl:col-span-6 space-y-4">
                <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Grafo dirigido</div><div id="algCanvasOrig" class="min-h-[265px]"></div></div>
                <div class="rounded-xl border border-indigo-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-indigo-50/60 border-b text-xs font-display font-bold text-indigo-900">Grafo con Función Ordinal</div><div id="algCanvasRes" class="min-h-[265px]"></div></div>
              </div>
              <div class="xl:col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"><div class="px-3 py-2 bg-white border-b text-xs font-display font-bold">Matrices: Inicial, J = 1..n</div><div id="algFloydMatrices" class="p-3 space-y-3 max-h-[580px] overflow-y-auto"></div></div>
            </div>
          </div>`
        : `<div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3"><div id="algNotacion" class="md:col-span-5 p-3 rounded-xl bg-slate-50 border border-slate-200"></div><div id="algResBox" class="md:col-span-7 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div></div>
            <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Grafo dirigido</div><div id="algCanvasOrig" class="min-h-[315px]"></div></div>
              <div class="rounded-xl border border-blue-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-blue-50/60 border-b text-xs font-display font-bold text-blue-900">Resultado animado</div><div id="algCanvasRes" class="min-h-[315px]"></div></div>
            </div>
          </div>`;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'algStatusBanner', st.msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      renderAll(['ordinal', 'bellman', 'dijkstra', 'floyd'].includes(subtopicId) ? subtopicId : 'dijkstra');
    }
  });
})(window.CC2);
