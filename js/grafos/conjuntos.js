/**
 * js/grafos/conjuntos.js
 * Conjuntos en Grafos no dirigidos:
 * - Independencia: conjuntos independientes de vértices (α) y aristas (α'), máximos y maximales.
 * - Dominancia: conjuntos dominantes, número de dominación (γ), mínimos, independientes, conexos y máximo.
 * - Pareamiento: pareamientos posibles, máximos, maximales, perfectos, vértices saturados y bloqueo.
 * Todos con cálculo animado, selección interactiva clicable, vista compacta (•••) y Biblioteca compartida.
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;
  const G = CC2.GraphCore;

  const mkConj = hint => ({
    vertices: [], aristas: [], lastRes: null, selKey: null,
    resHtml: hint, hlN: {}, hlE: {}, msg: null
  });

  const CONJ = {
    independencia: mkConj('Pulse <strong>Calcular</strong> para hallar conjuntos independientes.'),
    dominancia:    mkConj('Pulse <strong>Calcular</strong> para hallar conjuntos dominantes.'),
    pareamiento:   mkConj('Pulse <strong>Calcular</strong> para hallar pareamientos.')
  };

  const sharesV = (a, b) => a.inicio === b.inicio || a.inicio === b.fin || a.fin === b.inicio || a.fin === b.fin;

  function buildAdj(st) {
    const adj = {}; st.vertices.forEach(v => { adj[v.id] = new Set(); });
    st.aristas.forEach(e => { if (adj[e.inicio] && adj[e.fin]) { adj[e.inicio].add(e.fin); adj[e.fin].add(e.inicio); } });
    return adj;
  }

  function resetResult(mode) {
    const st = CONJ[mode];
    st.lastRes = null; st.selKey = null; st.hlN = {}; st.hlE = {};
    st.resHtml = `Pulse <strong>Calcular</strong> para analizar ${mode}.`;
  }

  // ---- Algoritmos combinatorios con respaldo optimizado para grafos grandes ----
  function enumIndepV(vertices, adj, limit = 2500) {
    const ids = vertices.map(v => v.id).sort(), out = []; let trunc = false;
    if (ids.length <= 16) {
      const cur = [];
      const bt = i => {
        if (trunc) return;
        if (i >= ids.length) { if (cur.length) { out.push(cur.slice()); if (out.length >= limit) trunc = true; } return; }
        bt(i + 1);
        if (!trunc && cur.every(v => !adj[ids[i]].has(v))) { cur.push(ids[i]); bt(i + 1); cur.pop(); }
      };
      bt(0);
    } else {
      trunc = true;
      const rem = new Set(ids), g = [];
      while (rem.size) {
        let best = null, bd = Infinity;
        rem.forEach(v => { let d = 0; adj[v].forEach(n => { if (rem.has(n)) d++; }); if (d < bd) { bd = d; best = v; } });
        g.push(best); rem.delete(best); adj[best].forEach(n => rem.delete(n));
      }
      if (g.length) out.push(g.sort());
    }
    return { sets: out, trunc };
  }

  function enumIndepE(edges, limit = 2500) {
    const out = []; let trunc = false;
    if (edges.length <= 16) {
      const cur = [];
      const bt = i => {
        if (trunc) return;
        if (i >= edges.length) { if (cur.length) { out.push(cur.slice()); if (out.length >= limit) trunc = true; } return; }
        bt(i + 1);
        if (!trunc && cur.every(e => !sharesV(e, edges[i]))) { cur.push(edges[i]); bt(i + 1); cur.pop(); }
      };
      bt(0);
    } else {
      trunc = true;
      const used = new Set(), g = [];
      edges.forEach(e => { if (!used.has(e.inicio) && !used.has(e.fin)) { g.push(e); used.add(e.inicio); used.add(e.fin); } });
      if (g.length) out.push(g);
    }
    return { sets: out, trunc };
  }

  const isMaximalV = (s, verts, adj) => { const m = new Set(s); return !verts.some(v => !m.has(v.id) && s.every(u => !adj[v.id].has(u))); };
  const isMaximalE = (s, edges) => { const m = new Set(s.map(e => G.edgeKeyUnd(e.inicio, e.fin))); return !edges.some(e => !m.has(G.edgeKeyUnd(e.inicio, e.fin)) && s.every(x => !sharesV(x, e))); };
  const isIndep = (s, adj) => s.every((u, i) => s.slice(i + 1).every(v => !adj[u].has(v)));
  const isDom = (s, verts, adj) => { const m = new Set(s); return verts.every(v => m.has(v.id) || s.some(u => adj[v.id].has(u))); };
  const isConn = (s, adj) => {
    if (!s.length) return false; if (s.length === 1) return true;
    const m = new Set(s), vis = new Set(), stk = [s[0]];
    while (stk.length) { const u = stk.pop(); if (vis.has(u)) continue; vis.add(u); adj[u].forEach(w => { if (m.has(w) && !vis.has(w)) stk.push(w); }); }
    return vis.size === s.length;
  };

  function enumDom(vertices, adj, limit = 2500) {
    const ids = vertices.map(v => v.id).sort(), out = []; let trunc = false;
    if (ids.length <= 15) {
      const cur = [];
      const bt = i => {
        if (trunc) return;
        if (i >= ids.length) { if (cur.length && isDom(cur, vertices, adj)) { out.push(cur.slice()); if (out.length >= limit) trunc = true; } return; }
        bt(i + 1);
        if (!trunc) { cur.push(ids[i]); bt(i + 1); cur.pop(); }
      };
      bt(0);
    } else {
      trunc = true;
      const unc = new Set(ids), g = [];
      while (unc.size) {
        let best = null, bc = -1;
        ids.forEach(v => {
          if (g.includes(v)) return;
          let c = unc.has(v) ? 1 : 0; adj[v].forEach(n => { if (unc.has(n)) c++; });
          if (c > bc) { bc = c; best = v; }
        });
        if (!best) break; g.push(best); unc.delete(best); adj[best].forEach(n => unc.delete(n));
      }
      out.push(g.sort());
    }
    return { sets: out, trunc };
  }

  function saturatedV(matching) {
    const s = new Set(); matching.forEach(e => { s.add(e.inicio); s.add(e.fin); }); return s;
  }

  function blockedE(allEdges, matching) {
    const sel = new Set(matching.map(e => G.edgeKeyUnd(e.inicio, e.fin))), blk = new Set();
    allEdges.forEach(e => { const k = G.edgeKeyUnd(e.inicio, e.fin); if (!sel.has(k) && matching.some(m => sharesV(e, m))) blk.add(k); });
    return blk;
  }

  function formatChips(mode, prefixHtml, type, sets, fmt, subIdx = false) {
    if (!sets.length) return '<span class="text-slate-400 italic">Sin conjuntos.</span>';
    const st = CONJ[mode];
    const mk = (s, i) => {
      const k = `${type}::${i}`, sel = st.selKey === k ? ' conj-set-selected' : '';
      const lbl = subIdx ? `${prefixHtml}<sub>${i + 1}</sub>` : `${prefixHtml}${i + 1}`;
      return `<span class="conj-set-chip${sel}" data-ck="${k}" onclick="CC2.ModConjuntos.selectSet('${mode}','${type}',${i})">${lbl} = {${fmt(s)}}</span>`;
    };
    if (sets.length <= 14) return sets.map(mk).join('<br>');
    const head = sets.slice(0, 10).map(mk).join('<br>');
    const tailS = sets.length - 3, tail = sets.slice(tailS).map((s, ri) => mk(s, tailS + ri)).join('<br>');
    return `${head}<br><span class="text-slate-400 font-mono text-[10px]">••• (+${sets.length - 13} omitidos)</span><br>${tail}`;
  }

  function renderAll(mode) {
    const st = CONJ[mode];
    const notEl = document.getElementById('conjNotacion'), resEl = document.getElementById('conjResBox');
    if (notEl) {
      notEl.innerHTML = `<div class="font-display font-bold text-xs text-navy-900 mb-1">G = {S, A} (|S|=${st.vertices.length}, |A|=${st.aristas.length})</div>
        <div class="font-mono text-[11px] text-slate-700"><strong>S</strong>={${G.formatVerticesCompact(st.vertices)}}<br><strong>A</strong>={${G.formatRepeatedCompact(st.aristas.map(e => e.nombre))}}</div>`;
    }
    if (resEl) {
      const hint = st.lastRes ? '<div class="text-[10.5px] text-slate-400 italic mb-2">↓ Clic en cualquier conjunto para resaltarlo animadamente</div>' : '';
      resEl.innerHTML = `${hint}<div class="text-xs text-slate-700 font-mono leading-relaxed">${st.resHtml}</div>`;
    }
    G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
  }

  const API = {
    setMsg(mode, html, type) {
      CONJ[mode].msg = { html, type };
      const el = document.getElementById('conjStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(CONJ[mode].msg);
    },

    addVertex(mode) {
      E.cancelAll();
      const st = CONJ[mode], inp = document.getElementById('conjVInput'), id = G.norm(inp?.value);
      if (!id) return this.setMsg(mode, 'Ingrese un vértice válido.', 'warning');
      if (st.vertices.some(v => v.id === id)) return this.setMsg(mode, `"${E.esc(id)}" ya existe.`, 'warning');
      const p = G.nextPosition(st.vertices.length, st.vertices.length + 1);
      st.vertices.push({ id, x: p.x, y: p.y });
      if (inp) inp.value = '';
      resetResult(mode); st.hlN = { [id]: 'insert' };
      const m = `Vértice <strong>"${E.esc(id)}"</strong> agregado.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Vértice', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { st.hlN = {}; E.animating = false; renderAll(mode); }, E.delay(580));
    },

    delVertex(mode) {
      E.cancelAll();
      const st = CONJ[mode], inp = document.getElementById('conjVInput'), id = G.norm(inp?.value);
      if (!id || !st.vertices.some(v => v.id === id)) return this.setMsg(mode, 'El vértice no existe.', 'warning');
      const inc = {}; st.aristas.forEach(e => { if (e.inicio === id || e.fin === id) inc[G.edgeKeyUnd(e.inicio, e.fin)] = 'delete'; });
      st.hlN = { [id]: 'delete' }; st.hlE = inc; E.animating = true; renderAll(mode);
      E.schedule(() => {
        st.vertices = st.vertices.filter(v => v.id !== id);
        st.aristas = st.aristas.filter(e => e.inicio !== id && e.fin !== id);
        if (inp) inp.value = '';
        resetResult(mode);
        const m = `Vértice <strong>"${E.esc(id)}"</strong> eliminado.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Vértice', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(460));
    },

    addEdge(mode) {
      E.cancelAll();
      const st = CONJ[mode];
      const nEl = document.getElementById('conjANom'), uEl = document.getElementById('conjAIni'), vEl = document.getElementById('conjAFin');
      const nombre = G.norm(nEl?.value), u = G.norm(uEl?.value), v = G.norm(vEl?.value);
      if (!nombre || !u || !v) return this.setMsg(mode, 'Complete nombre, vértice 1 y vértice 2.', 'warning');
      if (u === v) return this.setMsg(mode, 'No se permiten lazos.', 'warning');
      if (!st.vertices.some(x => x.id === u) || !st.vertices.some(x => x.id === v)) return this.setMsg(mode, 'Ambos vértices deben existir.', 'warning');
      if (st.aristas.some(e => e.nombre === nombre)) return this.setMsg(mode, `La arista "${E.esc(nombre)}" ya existe.`, 'warning');
      const k = G.edgeKeyUnd(u, v);
      if (st.aristas.some(e => G.edgeKeyUnd(e.inicio, e.fin) === k)) return this.setMsg(mode, 'Ya existe una arista entre esos vértices.', 'warning');
      st.aristas.push({ nombre, inicio: u, fin: v });
      if (nEl) nEl.value = ''; if (uEl) uEl.value = ''; if (vEl) vEl.value = '';
      resetResult(mode); st.hlN = { [u]: 'eval', [v]: 'eval' }; st.hlE = { [k]: 'insert' };
      const m = `Arista <strong>${E.esc(nombre)}</strong> (${E.esc(u)}—${E.esc(v)}) agregada.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Arista', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { st.hlN = {}; st.hlE = {}; E.animating = false; renderAll(mode); }, E.delay(580));
    },

    delEdge(mode) {
      E.cancelAll();
      const st = CONJ[mode];
      const nEl = document.getElementById('conjANom'), uEl = document.getElementById('conjAIni'), vEl = document.getElementById('conjAFin');
      const nombre = G.norm(nEl?.value), u = G.norm(uEl?.value), v = G.norm(vEl?.value);
      const target = nombre ? st.aristas.find(e => e.nombre === nombre) : st.aristas.find(e => G.edgeKeyUnd(e.inicio, e.fin) === G.edgeKeyUnd(u, v));
      if (!target) return this.setMsg(mode, 'Arista no encontrada.', 'warning');
      st.hlE = { [G.edgeKeyUnd(target.inicio, target.fin)]: 'delete' }; E.animating = true; renderAll(mode);
      E.schedule(() => {
        st.aristas = st.aristas.filter(e => e.nombre !== target.nombre);
        if (nEl) nEl.value = ''; if (uEl) uEl.value = ''; if (vEl) vEl.value = '';
        resetResult(mode);
        const m = `Arista <strong>${E.esc(target.nombre)}</strong> eliminada.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Arista', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(460));
    },

    selectSet(mode, type, idx) {
      const st = CONJ[mode]; if (!st.lastRes || !st.lastRes[type]) return;
      E.cancelAll(); st.selKey = `${type}::${idx}`;
      document.querySelectorAll('#conjResBox .conj-set-chip').forEach(el => el.classList.toggle('conj-set-selected', el.getAttribute('data-ck') === st.selKey));

      if (mode === 'independencia') {
        const set = st.lastRes[type][idx]; if (!set) return;
        const isE = type.startsWith('edges');
        st.hlN = {}; st.hlE = {};
        if (isE) set.forEach(e => { st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'conj-active'; });
        else set.forEach(v => { st.hlN[v] = 'active'; });
        G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
        return;
      }
      if (mode === 'dominancia') {
        const set = type === 'nodes_maxset' ? st.lastRes[type] : st.lastRes[type][idx]; if (!set) return;
        const mSet = new Set(set); st.hlN = {}; st.hlE = {};
        set.forEach(v => { st.hlN[v] = 'active'; });
        st.aristas.forEach(e => { if (mSet.has(e.inicio) !== mSet.has(e.fin)) st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'eval'; });
        G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
        E.schedule(() => { st.hlE = {}; G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: {}, height: 335 }); }, E.delay(380));
        return;
      }
      const mch = st.lastRes[type][idx]; if (!mch) return;
      const sat = saturatedV(mch), blk = blockedE(st.aristas, mch);
      st.hlN = {}; sat.forEach(v => { st.hlN[v] = 'active'; });
      st.hlE = {}; blk.forEach(k => { st.hlE[k] = 'conj-blocked'; });
      mch.forEach(e => { st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'conj-active'; });
      G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
      E.schedule(() => {
        st.hlE = {}; mch.forEach(e => { st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'conj-active'; });
        G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
      }, E.delay(450));
    },

    calculate(mode) {
      E.cancelAll();
      const st = CONJ[mode], modKey = CC2.App.getModuleKey();
      if (!st.vertices.length) return this.setMsg(mode, 'Ingrese al menos un vértice.', 'warning');
      const adj = buildAdj(st);

      if (mode === 'independencia') {
        const vR = enumIndepV(st.vertices, adj), eR = enumIndepE(st.aristas);
        const maxV = vR.sets.reduce((a, s) => Math.max(a, s.length), 0), maxVS = vR.sets.filter(s => s.length === maxV), maxiVS = vR.sets.filter(s => isMaximalV(s, st.vertices, adj));
        const maxE = eR.sets.reduce((a, s) => Math.max(a, s.length), 0), maxES = eR.sets.filter(s => s.length === maxE), maxiES = eR.sets.filter(s => isMaximalE(s, st.aristas));
        st.lastRes = { nodes_ind: vR.sets, nodes_max: maxVS, nodes_maxi: maxiVS, edges_ind: eR.sets, edges_max: maxES, edges_maxi: maxiES };
        st.selKey = maxVS.length ? 'nodes_max::0' : null;
        const bestV = maxVS[0] || [];
        E.animating = true; let t = E.delay(180); const built = {};
        bestV.slice(0, 10).forEach(v => {
          E.schedule(() => { built[v] = 'active'; st.hlN = { ...built, [v]: 'eval' }; st.hlE = {}; G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, height: 335 }); }, t);
          t += E.delay(280);
        });
        E.schedule(() => {
          st.hlN = {}; bestV.forEach(v => { st.hlN[v] = 'active'; }); st.hlE = {};
          const vF = s => s.map(E.esc).join(', '), eF = s => s.map(e => `(${E.esc(e.inicio)},${E.esc(e.fin)})`).join(', ');
          st.resHtml = `<div class="space-y-2">
            <div><strong>Independientes (vértices):</strong><br>${formatChips('independencia', 'Cind', 'nodes_ind', vR.sets, vF)}</div>
            <div><strong>Número de independencia α(G):</strong> <span class="text-emerald-700 font-bold">${maxV}</span></div>
            <div><strong>Mayor tamaño:</strong><br>${formatChips('independencia', 'CindMax', 'nodes_max', maxVS, vF)}</div>
            <div><strong>Maximales:</strong><br>${formatChips('independencia', 'Cmaxi', 'nodes_maxi', maxiVS, vF)}</div>
            <hr class="border-slate-200">
            <div><strong>Independientes (aristas):</strong><br>${formatChips('independencia', 'Mind', 'edges_ind', eR.sets, eF)}</div>
            <div><strong>Número de pareamiento α'(G):</strong> <span class="text-rose-700 font-bold">${maxE}</span></div>
            <div><strong>Pareamientos máximos:</strong><br>${formatChips('independencia', 'Mmax', 'edges_max', maxES, eF)}</div>
            <div><strong>Pareamientos maximales:</strong><br>${formatChips('independencia', 'Mmaxi', 'edges_maxi', maxiES, eF)}</div></div>`;
          const m = `Independencia calculada: <strong>α(G) = ${maxV}</strong> · <strong>α'(G) = ${maxE}</strong>.`;
          this.setMsg('independencia', m, 'success'); E.addLog(modKey, 'Independencia', m, 'success');
          renderAll('independencia'); E.animating = false;
        }, t);
        return;
      }

      if (mode === 'dominancia') {
        const dR = enumDom(st.vertices, adj);
        const minS = dR.sets.reduce((a, s) => Math.min(a, s.length), Infinity);
        const minSets = dR.sets.filter(s => s.length === minS);
        const indDom = dR.sets.filter(s => isIndep(s, adj)), conDom = dR.sets.filter(s => isConn(s, adj));
        const maxSet = st.vertices.map(v => v.id).sort();
        st.lastRes = { nodes_dom: dR.sets, nodes_minsets: minSets, nodes_inddom: indDom, nodes_condom: conDom, nodes_maxset: maxSet };
        st.selKey = minSets.length ? 'nodes_minsets::0' : null;
        const best = minSets[0] || maxSet;
        E.animating = true; let t = E.delay(180); const built = {};
        best.slice(0, 10).forEach(v => {
          E.schedule(() => {
            built[v] = 'active'; st.hlN = { ...built }; st.hlE = {};
            st.aristas.forEach(e => { if (e.inicio === v || e.fin === v) st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'eval'; });
            G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
          }, t);
          t += E.delay(340);
        });
        E.schedule(() => {
          st.hlN = {}; best.forEach(v => { st.hlN[v] = 'active'; }); st.hlE = {};
          const vF = s => s.map(E.esc).join(', ');
          st.resHtml = `<div class="space-y-2">
            <div><strong>Conjuntos dominantes:</strong><br>${formatChips('dominancia', 'C<sub>d</sub>', 'nodes_dom', dR.sets, vF)}</div>
            <div><strong>Número de dominación γ(G):</strong> <span class="text-emerald-700 font-bold">${Number.isFinite(minS) ? minS : 0}</span></div>
            <div><strong>Dominantes mínimos:</strong><br>${formatChips('dominancia', 'C<sub>dmin</sub>', 'nodes_minsets', minSets, vF)}</div>
            <div><strong>Dominantes independientes:</strong><br>${formatChips('dominancia', 'C<sub>dind</sub>', 'nodes_inddom', indDom, vF)}</div>
            <div><strong>Dominantes conexos:</strong><br>${formatChips('dominancia', 'C<sub>dcon</sub>', 'nodes_condom', conDom, vF)}</div>
            <div><strong>Dominante máximo:</strong><br><span class="conj-set-chip" data-ck="nodes_maxset::0" onclick="CC2.ModConjuntos.selectSet('dominancia','nodes_maxset',0)">C<sub>dmax</sub> = {${G.formatVerticesCompact(maxSet)}}</span></div></div>`;
          const m = `Dominancia calculada: <strong>γ(G) = ${Number.isFinite(minS) ? minS : 0}</strong>.`;
          this.setMsg('dominancia', m, 'success'); E.addLog(modKey, 'Dominancia', m, 'success');
          renderAll('dominancia'); E.animating = false;
        }, t);
        return;
      }

      // Pareamiento
      const pR = enumIndepE(st.aristas);
      const maxS = pR.sets.reduce((a, s) => Math.max(a, s.length), 0);
      const maxM = pR.sets.filter(s => s.length === maxS), maxiM = pR.sets.filter(s => isMaximalE(s, st.aristas));
      const perfM = maxM.filter(s => s.length * 2 === st.vertices.length), opt = maxM[0] || [];
      st.lastRes = { edges_all: pR.sets, edges_max: maxM, edges_maxi: maxiM, edges_perf: perfM };
      st.selKey = maxM.length ? 'edges_max::0' : null;

      E.animating = true; let t = E.delay(180); const picked = [];
      opt.slice(0, 12).forEach((ed, idx) => {
        E.schedule(() => {
          picked.push(ed);
          const blk = blockedE(st.aristas, picked), sat = saturatedV(picked);
          st.hlN = {}; sat.forEach(v => { st.hlN[v] = 'active'; });
          st.hlE = {}; blk.forEach(k => { st.hlE[k] = 'conj-blocked'; });
          picked.forEach(e => { st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'conj-active'; });
          G.renderD3('conjCanvas', st.vertices, st.aristas, { hlNodes: st.hlN, hlEdges: st.hlE, height: 335 });
          E.addLog(modKey, `Pareamiento #${idx + 1}`, `Arista <strong>${E.esc(ed.nombre)}</strong> satura {${E.esc(ed.inicio)}, ${E.esc(ed.fin)}} y bloquea ${blk.size} adyacente(s).`, 'step');
        }, t);
        t += E.delay(400);
      });
      E.schedule(() => {
        const sat = saturatedV(opt);
        st.hlN = {}; sat.forEach(v => { st.hlN[v] = 'active'; });
        st.hlE = {}; opt.forEach(e => { st.hlE[G.edgeKeyUnd(e.inicio, e.fin)] = 'conj-active'; });
        const fmt = s => s.map(e => E.esc(e.nombre)).join(', ');
        st.resHtml = `<div class="space-y-2">
          <div><strong>Pareamientos posibles:</strong><br>${formatChips('pareamiento', 'M', 'edges_all', pR.sets, fmt, true)}</div>
          <div><strong>Tamaño máximo:</strong> <span class="text-rose-700 font-bold">${maxS}</span> · Saturados: ${sat.size}/${st.vertices.length}</div>
          <div><strong>Máximos:</strong><br>${formatChips('pareamiento', 'M<sub>max</sub>', 'edges_max', maxM, fmt, true)}</div>
          <div><strong>Maximales:</strong><br>${formatChips('pareamiento', 'M<sub>maxi</sub>', 'edges_maxi', maxiM, fmt, true)}</div>
          <div><strong>Perfectos:</strong><br>${formatChips('pareamiento', 'M<sub>perf</sub>', 'edges_perf', perfM, fmt, true)}</div></div>`;
        const m = `Pareamiento calculado: <strong>máximo = ${maxS}</strong> · <strong>perfectos = ${perfM.length}</strong>.`;
        this.setMsg('pareamiento', m, 'success'); E.addLog(modKey, 'Pareamiento', m, 'success');
        renderAll('pareamiento'); E.animating = false;
      }, t);
    },

    clear(mode) {
      L.confirm('Limpiar conjuntos', '¿Desea limpiar el grafo y los resultados?', 'Limpiar', true, () => {
        E.cancelAll(); CONJ[mode].vertices = []; CONJ[mode].aristas = []; resetResult(mode);
        this.setMsg(mode, 'Estructura limpiada.', 'info'); renderAll(mode);
      });
    },

    save(mode) {
      const st = CONJ[mode]; if (!st.vertices.length) return this.setMsg(mode, 'No hay grafo para guardar.', 'warning');
      const payload = { tipo: 'conjuntos_grafo', vertices: st.vertices, aristas: st.aristas };
      L.downloadJson(payload, 'conjuntos_grafo.json');
      L.save({ compatGroup: 'grafo_generico', name: `Conjuntos ${mode} (|S|=${st.vertices.length})`, summary: 'Grafo no dirigido', payload });
      this.setMsg(mode, 'Guardado en JSON y Biblioteca compartida.', 'success');
    },

    load(mode) {
      L.openLoaderModal(['grafo_generico', 'operaciones_un_grafo', 'operaciones_dos_grafos', 'distancia_arboles'], (data, src, err) => {
        if (err || !data) return this.setMsg(mode, 'Error al cargar JSON.', 'danger');
        E.cancelAll();
        const parsed = G.parseUniversalGraph(data, { directed: false });
        CONJ[mode].vertices = parsed.vertices;
        CONJ[mode].aristas = parsed.aristas.map(e => ({ nombre: e.nombre, inicio: e.inicio, fin: e.fin }));
        resetResult(mode); this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModConjuntos = API;

  CC2.registerModule('grafos', 'conjuntos', {
    renderWorkspace(branch, category, subtopic) {
      const mode = ['independencia', 'dominancia', 'pareamiento'].includes(subtopic.id) ? subtopic.id : 'independencia';
      const st = CONJ[mode], modKey = CC2.App.getModuleKey();
      const extraLegend = mode === 'pareamiento'
        ? '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-red-600 inline-block"></span>Pareamiento</span><span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 border-t-2 border-dashed border-red-400 inline-block"></span>Bloqueada</span>'
        : '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-red-600 inline-block"></span>Arista en conjunto</span>';

      const controls = `
        <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
          <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">${subtopic.title}</h3><p class="text-[11px] text-slate-400">Grafo no dirigido · Selección interactiva</p></div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Vértices</div>
            <input id="conjVInput" type="text" placeholder="Nombre del vértice" onkeydown="if(event.key==='Enter') CC2.ModConjuntos.addVertex('${mode}')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModConjuntos.addVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
              <button onclick="CC2.ModConjuntos.delVertex('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Aristas</div>
            <input id="conjANom" type="text" placeholder="Nombre arista (ej: a, e1)" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            <div class="grid grid-cols-2 gap-2">
              <input id="conjAIni" type="text" placeholder="Vértice 1" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <input id="conjAFin" type="text" placeholder="Vértice 2" onkeydown="if(event.key==='Enter') CC2.ModConjuntos.addEdge('${mode}')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModConjuntos.addEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
              <button onclick="CC2.ModConjuntos.delEdge('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
            </div>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80">
            <div class="flex flex-wrap gap-2">
              <button onclick="CC2.ModConjuntos.calculate('${mode}')" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Calcular</button>
              <button onclick="CC2.ModConjuntos.clear('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            <button onclick="CC2.ModConjuntos.save('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
            <button onclick="CC2.ModConjuntos.load('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
          </div>
        </aside>`;

      const viz = `
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div class="xl:col-span-7 space-y-3">
            <div id="conjNotacion" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
            <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b text-xs font-display font-bold">Grafo interactivo</div><div id="conjCanvas" class="min-h-[335px]"></div></div>
          </div>
          <div class="xl:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div class="px-3 py-2 bg-emerald-50/70 border-b border-emerald-200 text-xs font-display font-bold text-emerald-900">Conjuntos calculados</div>
            <div id="conjResBox" class="p-3.5 max-h-[420px] overflow-y-auto bg-slate-50/50"></div>
          </div>
        </div>`;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'conjStatusBanner', st.msg, extraLegend)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      renderAll(['independencia', 'dominancia', 'pareamiento'].includes(subtopicId) ? subtopicId : 'independencia');
    }
  });
})(window.CC2);
