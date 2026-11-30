/**
 * js/busquedas/indices.js
 * Búsquedas por Índices:
 * - Un Nivel (Primario no denso / Secundario denso; Accesos = ⌈log₂(bi)⌉ + 1)
 * - Multinivel (Construcción iterativa por fanout fo = bfri hasta 1 bloque; Accesos = t + 1)
 * Incluye diagramas compactos con puntos suspensivos (•••), conectores curvos D3
 * y simulación animada de búsqueda de cualquier registro (1..r).
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;

  const IND = {
    unNivel:    { params: null, form: { tipo: 'primario', r: 80000, B: 1024, R: 120, Ri: 15 }, hl: {}, searchReg: null, msg: null },
    multinivel: { params: null, form: { tipo: 'primario', r: 80000, B: 1024, R: 120, Ri: 15 }, hl: {}, searchReg: null, msg: null }
  };

  function calcUnNivel(tipo, r, B, R, Ri) {
    const bfr = Math.floor(B / R), b = Math.ceil(r / bfr);
    const bfri = Math.floor(B / Ri), ri = tipo === 'primario' ? b : r, bi = Math.ceil(ri / bfri);
    return { tipo, r, B, R, Ri, bfr, b, bfri, ri, bi, accSin: Math.ceil(Math.log2(Math.max(1, b))), accCon: Math.ceil(Math.log2(Math.max(1, bi))) + 1 };
  }

  function calcMultinivel(tipo, r, B, R, Ri) {
    const bfr = Math.floor(B / R), b = Math.ceil(r / bfr);
    const bfri = Math.floor(B / Ri), fo = bfri, riBase = tipo === 'primario' ? b : r;
    const niveles = [];
    let cur = riBase;
    while (true) {
      const bloques = Math.ceil(cur / fo);
      niveles.push({ riEntradas: cur, bloques });
      if (bloques <= 1 || niveles.length > 12) break;
      cur = bloques;
    }
    const t = niveles.length;
    const tLog = fo > 1 ? Math.log(riBase) / Math.log(fo) : t;
    return { tipo, r, B, R, Ri, bfr, b, bfri, fo, riBase, niveles, t, tLog, accCon: t + 1, accSin: Math.ceil(Math.log2(Math.max(1, b))) };
  }

  function blockRange(bIdx, cap, total) {
    const ini = bIdx * cap + 1, finPot = (bIdx + 1) * cap;
    const used = Math.max(0, Math.min(cap, total - ini + 1));
    return { ini, finReal: used > 0 ? ini + used - 1 : null, finPot, used, sobrantes: Math.max(0, cap - used) };
  }

  function buildColumnHtml(title, totalBlocks, cap, totalRegs, colId, badgeCls, focusBlocks, focusKeys, hlMap) {
    const vis = Array.from(new Set([0, 1, totalBlocks - 1, ...(focusBlocks || [])].filter(i => i >= 0 && i < totalBlocks))).sort((a, b) => a - b);
    let html = `<div class="flex flex-col items-center shrink-0">
      <div class="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-display font-bold text-navy-900 mb-1 whitespace-nowrap">${title}</div>
      <div class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold text-white mb-2 ${badgeCls}">${totalBlocks.toLocaleString()} blq.</div>
      <div class="rounded-xl border-2 border-slate-200 bg-white overflow-hidden min-w-[134px] shadow-xs">`;

    vis.forEach((bIdx, pos) => {
      const rg = blockRange(bIdx, cap, totalRegs);
      const bKey = `${colId}-b-${bIdx}`;
      const rows = [];
      if (rg.used > 0) {
        const keySet = new Set([rg.ini, Math.min(rg.ini + 1, rg.finReal), rg.finReal]);
        (focusKeys || []).forEach(k => { if (k >= rg.ini && k <= rg.finReal) keySet.add(k); });
        const ordered = Array.from(keySet).sort((a, b) => a - b);
        ordered.forEach((k, idx) => {
          if (idx > 0 && k - ordered[idx - 1] > 1) rows.push({ ellipsis: true });
          rows.push({ key: k });
        });
        if (rg.sobrantes > 0) rows.push({ overflow: true, label: `${rg.finReal + 1}-${rg.finPot}` });
      }
      html += `<div class="border-b last:border-b-0 border-slate-200">
        <div class="px-2.5 py-1 text-center font-mono text-[10px] font-bold ${hlMap[bKey] ? `sim-${hlMap[bKey]}` : 'bg-navy-900 text-white'}">B${bIdx + 1}</div>
        <div class="divide-y divide-slate-100">
          ${rows.map(rw => {
            if (rw.ellipsis) return '<div class="px-2 py-0.5 text-center text-slate-400 font-mono text-xs">⋮</div>';
            if (rw.overflow) return `<div class="px-2 py-1 text-[10px] font-mono bg-slate-100 text-slate-400 italic">${rw.label} sin uso</div>`;
            const cKey = `${colId}-k-${rw.key}`;
            return `<div data-ind-col="${colId}" data-ind-key="${rw.key}" class="px-2 py-1 flex items-center gap-1.5 text-[11px] font-mono ${hlMap[cKey] ? `sim-${hlMap[cKey]}` : 'text-navy-900'}">
              <span class="px-1 rounded bg-blue-50 text-blue-800 text-[10px] font-bold">${rw.key.toLocaleString()}</span>
              <span class="truncate">Reg ${rw.key.toLocaleString()}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;
      const next = vis[pos + 1];
      if (next !== undefined && next - bIdx > 1) {
        html += '<div class="py-2 bg-slate-50 border-b border-slate-200 text-center font-mono text-slate-400 text-xs">• • •</div>';
      }
    });

    return `${html}</div></div>`;
  }

  function drawConnectorsD3(mode) {
    const wrap = document.getElementById('indDiagramWrap');
    const diag = document.getElementById('indDiagramInner');
    const st = IND[mode];
    if (!wrap || !diag || !st.params) return;

    d3.select(wrap).selectAll('svg.ind-conn-svg').remove();
    const w = diag.scrollWidth, h = diag.scrollHeight;
    const svg = d3.select(wrap).append('svg').attr('class', 'ind-conn-svg').attr('width', w).attr('height', h)
      .style('position', 'absolute').style('inset', '0').style('pointer-events', 'none').style('overflow', 'visible');

    const p = st.params;
    const conns = [];
    if (mode === 'unNivel') {
      const ks = Array.from(new Set([1, Math.min(p.bfri, p.ri), p.ri]));
      if (st.searchReg) ks.push(p.tipo === 'primario' ? Math.ceil(st.searchReg / p.bfr) : st.searchReg);
      ks.forEach((k, i) => {
        const bDato = p.tipo === 'primario' ? k : Math.ceil(k / p.bfr);
        const kDato = p.tipo === 'secundario' ? k : ((bDato - 1) * p.bfr + 1);
        const active = st.searchReg && ((p.tipo === 'primario' && bDato === Math.ceil(st.searchReg / p.bfr)) || (p.tipo === 'secundario' && k === st.searchReg));
        conns.push({ src: `[data-ind-col="idx"][data-ind-key="${k}"]`, dst: `[data-ind-col="datos"][data-ind-key="${kDato}"]`, active, alt: i === 1 });
      });
    } else {
      for (let lv = p.t; lv >= 2; lv--) {
        const niv = p.niveles[lv - 1];
        [1, niv.riEntradas].forEach(k => {
          const dstK = (k - 1) * p.fo + 1;
          conns.push({ src: `[data-ind-col="idx-${lv}"][data-ind-key="${k}"]`, dst: `[data-ind-col="idx-${lv - 1}"][data-ind-key="${dstK}"]`, active: false });
        });
      }
      const n1 = p.niveles[0];
      [1, n1.riEntradas].forEach(k => {
        const bDato = p.tipo === 'primario' ? k : Math.ceil(k / p.bfr);
        const kDato = p.tipo === 'secundario' ? k : ((bDato - 1) * p.bfr + 1);
        conns.push({ src: `[data-ind-col="idx-1"][data-ind-key="${k}"]`, dst: `[data-ind-col="datos"][data-ind-key="${kDato}"]`, active: false });
      });
    }

    const wr = wrap.getBoundingClientRect();
    conns.forEach(c => {
      const sEl = diag.querySelector(c.src), tEl = diag.querySelector(c.dst);
      if (!sEl || !tEl) return;
      const s = sEl.getBoundingClientRect(), t = tEl.getBoundingClientRect();
      const x1 = s.right - wr.left + diag.scrollLeft, y1 = s.top - wr.top + s.height / 2 + diag.scrollTop;
      const x2 = t.left - wr.left + diag.scrollLeft, y2 = t.top - wr.top + t.height / 2 + diag.scrollTop;
      const cv = Math.max(26, (x2 - x1) * 0.35);
      svg.append('path')
        .attr('d', `M ${x1} ${y1} C ${x1 + cv} ${y1}, ${x2 - cv} ${y2}, ${x2} ${y2}`)
        .attr('fill', 'none')
        .attr('stroke', c.active ? '#16A34A' : (c.alt ? '#7C3AED' : '#3B82F6'))
        .attr('stroke-width', c.active ? 3 : 1.8);
    });
  }

  const API = {
    setMsg(mode, html, type) {
      IND[mode].msg = { html, type };
      const el = document.getElementById('indStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(IND[mode].msg);
    },
    create(mode) {
      E.cancelAll();
      const tipo = document.getElementById('indTipo')?.value || 'primario';
      const r = parseInt(document.getElementById('indR')?.value, 10);
      const B = parseInt(document.getElementById('indB')?.value, 10);
      const R = parseInt(document.getElementById('indReg')?.value, 10);
      const Ri = parseInt(document.getElementById('indRi')?.value, 10);
      if (!r || !B || !R || !Ri || r < 1 || B < 1 || R < 1 || Ri < 1) return this.setMsg(mode, 'Complete todos los campos con enteros positivos.', 'warning');
      if (R > B) return this.setMsg(mode, 'R no puede ser mayor que B.', 'warning');
      if (Ri > B) return this.setMsg(mode, 'Ri no puede ser mayor que B.', 'warning');

      const st = IND[mode];
      st.form = { tipo, r, B, R, Ri };
      st.params = mode === 'unNivel' ? calcUnNivel(tipo, r, B, R, Ri) : calcMultinivel(tipo, r, B, R, Ri);
      st.hl = {}; st.searchReg = null;
      const p = st.params;
      const m = mode === 'unNivel'
        ? `Índice de Un Nivel (${tipo}) creado: <strong>${p.bi.toLocaleString()}</strong> blq. índice → <strong>${p.b.toLocaleString()}</strong> blq. datos · Accesos = <strong>${p.accCon}</strong>.`
        : `Índice Multinivel (${tipo}) creado: <strong>${p.t}</strong> niveles (fo=${p.fo}) → <strong>${p.b.toLocaleString()}</strong> blq. datos · Accesos = <strong>${p.accCon}</strong>.`;
      this.setMsg(mode, m, 'success');
      E.addLog(CC2.App.getModuleKey(), 'Crear Índice', m, 'success');
      CC2.App.refreshWorkspace();
    },
    simulateSearch(mode) {
      E.cancelAll();
      const st = IND[mode];
      if (!st.params) return this.setMsg(mode, 'Primero cree la estructura de índice.', 'warning');
      const p = st.params;
      const reg = parseInt(document.getElementById('indSearchReg')?.value, 10);
      if (!reg || reg < 1 || reg > p.r) return this.setMsg(mode, `Ingrese un registro entre 1 y ${p.r.toLocaleString()}.`, 'warning');

      const modKey = CC2.App.getModuleKey();
      st.searchReg = reg; st.hl = {};
      const bDato = Math.ceil(reg / p.bfr);
      E.animating = true;

      if (mode === 'unNivel') {
        const targetIdxEntry = p.tipo === 'primario' ? bDato : reg;
        const targetIdxBlock = Math.ceil(targetIdxEntry / p.bfri) - 1;
        // Simulación de búsqueda binaria sobre bloques del índice
        let lo = 0, hi = p.bi - 1;
        const steps = [];
        while (lo <= hi && steps.length < 10) {
          const mid = Math.floor((lo + hi) / 2);
          steps.push(mid);
          if (mid === targetIdxBlock) break;
          if (mid < targetIdxBlock) lo = mid + 1; else hi = mid - 1;
        }
        let t = 0;
        steps.forEach((b, i) => {
          E.schedule(() => {
            st.hl = { [`idx-b-${b}`]: 'eval' };
            E.addLog(modKey, `Acceso ${i + 1}`, `Búsqueda binaria en índice → evaluando bloque <strong>B${b + 1}</strong>.`, 'step');
            CC2.App.refreshWorkspace();
          }, t);
          t += E.delay(420);
        });
        E.schedule(() => {
          st.hl = {
            [`idx-b-${targetIdxBlock}`]: 'found', [`idx-k-${targetIdxEntry}`]: 'found',
            [`datos-b-${bDato - 1}`]: 'found', [`datos-k-${reg}`]: 'found'
          };
          const msg = `Registro <strong>#${reg.toLocaleString()}</strong> hallado en <strong>Est. Datos B${bDato}</strong> (Índice B${targetIdxBlock + 1} → ${steps.length + 1} accesos).`;
          this.setMsg(mode, msg, 'success'); E.addLog(modKey, 'Encontrado', msg, 'success');
          E.animating = false; CC2.App.refreshWorkspace();
        }, t);
      } else {
        // Descenso multinivel: Raíz (Nivel t) -> ... -> Nivel 1 -> Est. Datos
        const path = [];
        let targetEntry = p.tipo === 'primario' ? bDato : reg;
        for (let lv = 1; lv <= p.t; lv++) {
          const b = Math.ceil(targetEntry / p.fo) - 1;
          path.unshift({ lv, block: b, entry: targetEntry });
          targetEntry = b + 1;
        }
        let t = 0;
        path.forEach((step, i) => {
          E.schedule(() => {
            st.hl = { [`idx-${step.lv}-b-${step.block}`]: 'eval', [`idx-${step.lv}-k-${step.entry}`]: 'eval' };
            E.addLog(modKey, `Acceso ${i + 1}`, `Nivel ${step.lv} → Bloque <strong>B${step.block + 1}</strong> (entrada ${step.entry.toLocaleString()}).`, 'step');
            CC2.App.refreshWorkspace();
          }, t);
          t += E.delay(460);
        });
        E.schedule(() => {
          const finalHl = {};
          path.forEach(s => { finalHl[`idx-${s.lv}-b-${s.block}`] = 'found'; finalHl[`idx-${s.lv}-k-${s.entry}`] = 'found'; });
          finalHl[`datos-b-${bDato - 1}`] = 'found'; finalHl[`datos-k-${reg}`] = 'found';
          st.hl = finalHl;
          const msg = `Registro <strong>#${reg.toLocaleString()}</strong> hallado en <strong>Est. Datos B${bDato}</strong> en exactamente <strong>${p.t + 1} accesos</strong> (${p.t} niveles + 1 dato).`;
          this.setMsg(mode, msg, 'success'); E.addLog(modKey, 'Encontrado', msg, 'success');
          E.animating = false; CC2.App.refreshWorkspace();
        }, t);
      }
    },
    save(mode) {
      const p = IND[mode].params;
      if (!p) return this.setMsg(mode, 'Primero cree la estructura.', 'warning');
      const payload = { tipo_archivo: mode === 'unNivel' ? 'indice_un_nivel' : 'indice_multinivel', params: p };
      L.downloadJson(payload, `${payload.tipo_archivo}_${p.tipo}.json`);
      L.save({ compatGroup: 'indices_cc2', name: `Índice ${mode} (${p.tipo})`, summary: `r=${p.r}, B=${p.B}, R=${p.R}, Ri=${p.Ri}`, payload });
      this.setMsg(mode, 'Guardado en JSON y Biblioteca (reutilizable en Un Nivel y Multinivel).', 'success');
    },
    load(mode) {
      L.openLoaderModal(['indices_cc2'], (d, src, err) => {
        if (err || !d || !d.params) return this.setMsg(mode, 'Archivo no compatible.', 'danger');
        const p = d.params;
        IND[mode].form = { tipo: p.tipo || 'primario', r: p.r, B: p.B, R: p.R, Ri: p.Ri };
        IND[mode].params = mode === 'unNivel' ? calcUnNivel(p.tipo, p.r, p.B, p.R, p.Ri) : calcMultinivel(p.tipo, p.r, p.B, p.R, p.Ri);
        IND[mode].hl = {}; IND[mode].searchReg = null;
        this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModIndices = API;

  function renderIndicesViz(mode) {
    const st = IND[mode];
    if (!st.params) return '<div class="py-12 text-center text-xs text-slate-400">Configure r, B, R y Ri y presione <strong>Crear estructura</strong>.</div>';
    const p = st.params;

    const tableRows = mode === 'unNivel'
      ? `
        <tr><td>bfr</td><td>⌊B / R⌋</td><td>⌊${p.B}/${p.R}⌋</td><td class="font-bold">${p.bfr}</td></tr>
        <tr><td>b (bloques datos)</td><td>⌈r / bfr⌉</td><td>⌈${p.r}/${p.bfr}⌉</td><td class="font-bold">${p.b.toLocaleString()}</td></tr>
        <tr><td>bfri</td><td>⌊B / Ri⌋</td><td>⌊${p.B}/${p.Ri}⌋</td><td class="font-bold">${p.bfri}</td></tr>
        <tr><td>ri</td><td>${p.tipo === 'primario' ? 'b' : 'r'}</td><td>${p.ri.toLocaleString()}</td><td class="font-bold">${p.ri.toLocaleString()}</td></tr>
        <tr><td>bi (bloques índice)</td><td>⌈ri / bfri⌉</td><td>⌈${p.ri}/${p.bfri}⌉</td><td class="font-bold">${p.bi.toLocaleString()}</td></tr>
        <tr class="bg-slate-50 font-semibold"><td>Accesos sin índice</td><td>⌈log₂(b)⌉</td><td>⌈log₂(${p.b})⌉</td><td>${p.accSin}</td></tr>
        <tr class="bg-emerald-50 font-bold text-emerald-900"><td>Accesos con índice</td><td>⌈log₂(bi)⌉ + 1</td><td>⌈log₂(${p.bi})⌉ + 1</td><td>${p.accCon}</td></tr>`
      : `
        <tr><td>bfr</td><td>⌊B / R⌋</td><td>⌊${p.B}/${p.R}⌋</td><td class="font-bold">${p.bfr}</td></tr>
        <tr><td>b (bloques datos)</td><td>⌈r / bfr⌉</td><td>⌈${p.r}/${p.bfr}⌉</td><td class="font-bold">${p.b.toLocaleString()}</td></tr>
        <tr><td>fo = bfri</td><td>⌊B / Ri⌋</td><td>⌊${p.B}/${p.Ri}⌋</td><td class="font-bold">${p.fo}</td></tr>
        ${p.niveles.map((n, i) => `<tr><td>Nivel ${i + 1}</td><td>⌈${n.riEntradas}/${p.fo}⌉</td><td>${n.riEntradas.toLocaleString()} entradas</td><td class="font-bold">${n.bloques.toLocaleString()} blq.</td></tr>`).join('')}
        <tr class="bg-slate-50 font-semibold"><td>t (niveles)</td><td>⌈log_fo(ri)⌉</td><td>⌈${p.tLog.toFixed(3)}⌉</td><td>${p.t}</td></tr>
        <tr class="bg-slate-50 font-semibold"><td>Accesos sin índice</td><td>⌈log₂(b)⌉</td><td>⌈log₂(${p.b})⌉</td><td>${p.accSin}</td></tr>
        <tr class="bg-emerald-50 font-bold text-emerald-900"><td>Accesos Multinivel</td><td>t + 1</td><td>${p.t} + 1</td><td>${p.accCon}</td></tr>`;

    const focusDatoB = st.searchReg ? [Math.ceil(st.searchReg / p.bfr) - 1] : [];
    const focusDatoK = st.searchReg ? [st.searchReg] : [];
    let colsHtml = '';

    if (mode === 'unNivel') {
      const fIdxK = st.searchReg ? [p.tipo === 'primario' ? Math.ceil(st.searchReg / p.bfr) : st.searchReg] : [];
      const fIdxB = fIdxK.map(k => Math.ceil(k / p.bfri) - 1);
      colsHtml =
        buildColumnHtml(`Índice (${p.tipo})`, p.bi, p.bfri, p.ri, 'idx', 'bg-blue-600', fIdxB, fIdxK, st.hl) +
        '<div class="self-center px-3 text-blue-500 font-bold text-lg">→</div>' +
        buildColumnHtml('Est. Datos', p.b, p.bfr, p.r, 'datos', 'bg-emerald-600', focusDatoB, focusDatoK, st.hl);
    } else {
      const rev = [...p.niveles].reverse();
      colsHtml = rev.map((niv, i) => {
        const lv = p.t - i;
        const badge = lv === p.t ? 'bg-rose-600' : (lv === p.t - 1 ? 'bg-amber-600' : 'bg-blue-600');
        return buildColumnHtml(lv === p.t ? `Nivel ${lv} (Raíz)` : `Nivel ${lv}`, niv.bloques, p.fo, niv.riEntradas, `idx-${lv}`, badge, [], [], st.hl) +
          '<div class="self-center px-2 text-blue-500 font-bold">→</div>';
      }).join('') + buildColumnHtml('Est. Datos', p.b, p.bfr, p.r, 'datos', 'bg-emerald-600', focusDatoB, focusDatoK, st.hl);
    }

    return `
      <div class="bg-white rounded-xl border border-slate-200 p-2 overflow-x-auto mb-4">
        <table class="cc2-matrix-table"><thead><tr><th>Parámetro</th><th>Fórmula</th><th>Sustitución</th><th>Resultado</th></tr></thead><tbody>${tableRows}</tbody></table>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-4 overflow-x-auto">
        <div id="indDiagramWrap" class="relative inline-block min-w-full">
          <div id="indDiagramInner" class="flex items-start gap-2 pb-2">${colsHtml}</div>
        </div>
      </div>`;
  }

  CC2.registerModule('busquedas', 'indices', {
    renderWorkspace(branch, category, subtopic) {
      const mode = subtopic.id === 'multinivel' ? 'multinivel' : 'unNivel';
      const st = IND[mode], f = st.form;
      const controls = `
        <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
          <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Índice ${subtopic.title}</h3><p class="text-[11px] text-slate-400">Cálculo de bloques, accesos y búsqueda animada</p></div>
          <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div class="grid grid-cols-2 gap-2">
              <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">r (registros)</label><input id="indR" type="number" min="1" value="${f.r}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">B (bytes/bloque)</label><input id="indB" type="number" min="1" value="${f.B}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">R (bytes/dato)</label><input id="indReg" type="number" min="1" value="${f.R}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">Ri (bytes/índice)</label><input id="indRi" type="number" min="1" value="${f.Ri}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
            </div>
            <select id="indTipo" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
              <option value="primario" ${f.tipo==='primario'?'selected':''}>Primario (no denso)</option>
              <option value="secundario" ${f.tipo==='secundario'?'selected':''}>Secundario (denso)</option>
            </select>
            <button onclick="CC2.ModIndices.create('${mode}')" class="px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear estructura</button>
          </div>
          <div class="space-y-2 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80">
            <label class="text-[11px] font-display font-bold text-blue-900 block">Simular búsqueda de registro</label>
            <div class="flex items-center gap-2">
              <input id="indSearchReg" type="number" min="1" placeholder="Ej: 15420" onkeydown="if(event.key==='Enter') CC2.ModIndices.simulateSearch('${mode}')" class="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <button onclick="CC2.ModIndices.simulateSearch('${mode}')" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            <button onclick="CC2.ModIndices.save('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
            <button onclick="CC2.ModIndices.load('${mode}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
          </div>
        </aside>`;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(CC2.App.getModuleKey(), category.title, subtopic.title, renderIndicesViz(mode), 'indStatusBanner', st.msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      drawConnectorsD3(subtopicId === 'multinivel' ? 'multinivel' : 'unNivel');
    }
  });
})(window.CC2);
