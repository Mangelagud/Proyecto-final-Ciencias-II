/**
 * js/grafos/operaciones.js
 * Operaciones con Grafos:
 * - Un Grafo: fusión de vértices, adición/eliminación de vértices y aristas, contracción de arista, complemento.
 * - Dos Grafos: unión, intersección, suma anillo, suma, producto cartesiano, producto tensorial, composición.
 * Soporta aristas paralelas, bucles resultantes, arrastre de nodos, vista compacta (•••) y Biblioteca compartida.
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;
  const G = CC2.GraphCore;

  const OP = {
    un: {
      grafo: { vertices: [], aristas: [] },
      resultado: { vertices: [], aristas: [] },
      op: 'fusion_vertices',
      hlInitN: {}, hlInitE: {}, hlResN: {}, hlResE: {},
      msg: null
    },
    dos: {
      activeEditor: 'g1',
      g1: { vertices: [], aristas: [] },
      g2: { vertices: [], aristas: [] },
      resultado: { vertices: [], aristas: [] },
      op: 'union',
      operacionActual: '',
      hlG1N: {}, hlG1E: {}, hlG2N: {}, hlG2E: {}, hlResN: {}, hlResE: {},
      msg: null
    },
    posMaps: {} // containerId -> Map<vertexId, {x, y}>
  };

  const PALETA_SUMA = ['#1F4E79', '#8E24AA', '#0B8043', '#C62828', '#EF6C00', '#1565C0', '#6A1B9A', '#2E7D32', '#AD1457', '#283593'];

  function getPosMap(cid) {
    if (!OP.posMaps[cid]) OP.posMaps[cid] = new Map();
    return OP.posMaps[cid];
  }
  const cloneG = g => ({ vertices: [...g.vertices], aristas: g.aristas.map(a => ({ ...a })) });
  const keyPair = (u, v) => [u, v].sort().join('||');
  const vProd = (u, v) => `${u}${v}`;

  function uniqueName(base, used, prefix = 'e') {
    const clean = G.norm(base) || prefix;
    if (!used.has(clean)) { used.add(clean); return clean; }
    let i = 2;
    while (used.has(`${clean}_${i}`)) i++;
    const fin = `${clean}_${i}`;
    used.add(fin);
    return fin;
  }

  function edgeMapByPair(g) {
    const m = new Map();
    g.aristas.forEach(a => { const k = keyPair(a.inicio, a.fin); if (!m.has(k)) m.set(k, { ...a }); });
    return m;
  }

  function rebuildEdgesFromKeys(keys, namer) {
    let idx = 1;
    return [...keys].sort().map(k => {
      const [u, v] = k.split('||');
      return { nombre: namer(idx++, u, v), inicio: u, fin: v };
    });
  }

  // ---- Operaciones sobre Un Grafo (fieles a operaciones.js) ----
  function runUnOp(grafo, op, p) {
    const r = cloneG(grafo);
    if (op === 'fusion_vertices') {
      const a = G.norm(p.v1), b = G.norm(p.v2), n = `${a},${b}`;
      if (!a || !b) throw new Error('Complete los dos vértices a fusionar.');
      if (a === b) throw new Error('Los vértices deben ser diferentes.');
      if (!r.vertices.includes(a) || !r.vertices.includes(b)) throw new Error('Ambos vértices deben existir.');
      if (r.vertices.includes(n) && n !== a && n !== b) throw new Error('El nombre resultante ya existe.');
      r.vertices = r.vertices.filter(v => v !== a && v !== b);
      r.vertices.push(n);
      r.aristas = r.aristas.map(ar => ({
        ...ar,
        inicio: (ar.inicio === a || ar.inicio === b) ? n : ar.inicio,
        fin: (ar.fin === a || ar.fin === b) ? n : ar.fin
      }));
      return r;
    }
    if (op === 'adicion_vertices') {
      const v = G.norm(p.vertice);
      if (!v) throw new Error('Ingrese el vértice a agregar.');
      if (r.vertices.includes(v)) throw new Error('El vértice ya existe.');
      r.vertices.push(v);
      return r;
    }
    if (op === 'eliminacion_vertice') {
      const v = G.norm(p.vertice);
      if (!v || !r.vertices.includes(v)) throw new Error('El vértice a eliminar no existe.');
      r.vertices = r.vertices.filter(x => x !== v);
      r.aristas = r.aristas.filter(a => a.inicio !== v && a.fin !== v);
      return r;
    }
    if (op === 'contraccion_arista') {
      const nAr = G.norm(p.nombreArista);
      const ar = r.aristas.find(a => a.nombre === nAr);
      if (!ar) throw new Error('La arista a contraer no existe.');
      const o = ar.inicio, d = ar.fin, n = `${o},${d}`;
      if (o === d) throw new Error('No se puede contraer un lazo.');
      if (r.vertices.includes(n) && n !== o && n !== d) throw new Error('El nombre resultante ya existe.');
      r.aristas = r.aristas.filter(a => a.nombre !== nAr);
      r.vertices = r.vertices.filter(v => v !== o && v !== d);
      r.vertices.push(n);
      r.aristas = r.aristas.map(x => ({
        ...x,
        inicio: (x.inicio === o || x.inicio === d) ? n : x.inicio,
        fin: (x.fin === o || x.fin === d) ? n : x.fin
      }));
      return r;
    }
    if (op === 'adicion_arista') {
      const n = G.norm(p.nombre), u = G.norm(p.inicio), v = G.norm(p.fin);
      if (!n || !u || !v) throw new Error('Complete nombre, inicio y fin.');
      if (!r.vertices.includes(u) || !r.vertices.includes(v)) throw new Error('Ambos vértices deben existir.');
      if (u === v) throw new Error('No se permiten bucles en esta operación.');
      if (r.aristas.some(a => a.nombre === n)) throw new Error('Ya existe una arista con ese nombre.');
      r.aristas.push({ nombre: n, inicio: u, fin: v });
      return r;
    }
    if (op === 'eliminacion_arista') {
      const n = G.norm(p.nombre);
      const before = r.aristas.length;
      r.aristas = r.aristas.filter(a => a.nombre !== n);
      if (r.aristas.length === before) throw new Error('La arista no existe.');
      return r;
    }
    if (op === 'complemento') {
      const out = { vertices: [...r.vertices], aristas: [] };
      const ex = new Set(r.aristas.map(a => keyPair(a.inicio, a.fin)));
      let c = 1;
      for (let i = 0; i < out.vertices.length; i++) {
        for (let j = i + 1; j < out.vertices.length; j++) {
          const u = out.vertices[i], v = out.vertices[j];
          if (!ex.has(keyPair(u, v))) out.aristas.push({ nombre: `c${c++}`, inicio: u, fin: v });
        }
      }
      return out;
    }
    throw new Error('Operación no válida.');
  }

  // ---- Operaciones sobre Dos Grafos (fieles a operaciones.js) ----
  function runDosOp(g1, g2, op) {
    if (!g1.vertices.length && !g2.vertices.length) throw new Error('Agregue vértices en G1 y/o G2 antes de operar.');
    if (op === 'union') {
      const vertices = [...new Set([...g1.vertices, ...g2.vertices])];
      const m1 = edgeMapByPair(g1), m2 = edgeMapByPair(g2), used = new Set(), aristas = [];
      [...new Set([...m1.keys(), ...m2.keys()])].forEach(k => {
        const a = m1.get(k) || m2.get(k);
        aristas.push({ ...a, nombre: uniqueName(a.nombre, used, 'u') });
      });
      return { vertices, aristas };
    }
    if (op === 'interseccion') {
      const v2 = new Set(g2.vertices);
      const vertices = g1.vertices.filter(v => v2.has(v));
      const vr = new Set(vertices), m1 = edgeMapByPair(g1), m2 = edgeMapByPair(g2), used = new Set(), aristas = [];
      m1.forEach((a1, k) => {
        if (!m2.has(k)) return;
        const [u, v] = k.split('||');
        if (vr.has(u) && vr.has(v)) aristas.push({ ...a1, nombre: uniqueName(a1.nombre, used, 'i') });
      });
      return { vertices, aristas };
    }
    if (op === 'suma_anillo') {
      const vertices = [...new Set([...g1.vertices, ...g2.vertices])];
      const m1 = edgeMapByPair(g1), m2 = edgeMapByPair(g2), used = new Set(), aristas = [];
      m1.forEach((a, k) => { if (!m2.has(k)) aristas.push({ ...a, nombre: uniqueName(a.nombre, used, 'sr') }); });
      m2.forEach((a, k) => { if (!m1.has(k)) aristas.push({ ...a, nombre: uniqueName(a.nombre, used, 'sr') }); });
      return { vertices, aristas };
    }
    if (op === 'suma') {
      const repV = new Set(g1.vertices.filter(v => g2.vertices.includes(v)));
      const usedV = new Set(), mV1 = new Map(), mV2 = new Map();
      g1.vertices.forEach(v => mV1.set(v, uniqueName(repV.has(v) ? `${v}_g1` : v, usedV, 'v')));
      g2.vertices.forEach(v => mV2.set(v, uniqueName(repV.has(v) ? `${v}_g2` : v, usedV, 'v')));
      const vertices = [...mV1.values(), ...mV2.values()];
      const usedA = new Set(), aristas = [], pairs = new Set();
      const names1 = new Set(g1.aristas.map(a => G.norm(a.nombre)).filter(Boolean));
      const repA = new Set(g2.aristas.map(a => G.norm(a.nombre)).filter(n => n && names1.has(n)));
      const nameOrig = (base, org) => {
        const b = G.norm(base) || 's';
        if (repA.has(b)) return uniqueName(`${b}_${org}`, usedA, 's');
        if (!usedA.has(b)) { usedA.add(b); return b; }
        return uniqueName(`${b}_${org}`, usedA, 's');
      };
      g1.aristas.forEach(a => {
        const u = mV1.get(a.inicio), v = mV1.get(a.fin);
        if (u && v) { aristas.push({ nombre: nameOrig(a.nombre, 'g1'), inicio: u, fin: v }); pairs.add(keyPair(u, v)); }
      });
      g2.aristas.forEach(a => {
        const u = mV2.get(a.inicio), v = mV2.get(a.fin);
        if (u && v) { aristas.push({ nombre: nameOrig(a.nombre, 'g2'), inicio: u, fin: v }); pairs.add(keyPair(u, v)); }
      });
      let idx = 1;
      mV1.forEach(u => mV2.forEach(v => {
        const k = keyPair(u, v);
        if (!pairs.has(k)) {
          pairs.add(k);
          aristas.push({ nombre: uniqueName(`s${idx++}`, usedA, 's'), inicio: u, fin: v, esConexionSuma: true, grupoSuma: u });
        }
      }));
      return { vertices, aristas };
    }
    const vertices = [];
    for (const u of g1.vertices) for (const v of g2.vertices) vertices.push(vProd(u, v));
    const e1 = new Set(g1.aristas.map(a => keyPair(a.inicio, a.fin)));
    const e2 = new Set(g2.aristas.map(a => keyPair(a.inicio, a.fin)));
    const keys = new Set();

    for (const u1 of g1.vertices) {
      for (const v1 of g2.vertices) {
        for (const u2 of g1.vertices) {
          for (const v2 of g2.vertices) {
            if (op === 'producto_cartesiano') {
              if ((u1 === u2 && e2.has(keyPair(v1, v2))) || (v1 === v2 && e1.has(keyPair(u1, u2)))) {
                keys.add(keyPair(vProd(u1, v1), vProd(u2, v2)));
              }
            } else if (op === 'producto_tensorial') {
              if (e1.has(keyPair(u1, u2)) && e2.has(keyPair(v1, v2))) {
                keys.add(keyPair(vProd(u1, v1), vProd(u2, v2)));
              }
            } else if (op === 'composicion') {
              if (e1.has(keyPair(u1, u2)) || (u1 === u2 && e2.has(keyPair(v1, v2)))) {
                keys.add(keyPair(vProd(u1, v1), vProd(u2, v2)));
              }
            }
          }
        }
      }
    }
    return {
      vertices,
      aristas: rebuildEdgesFromKeys(keys, op === 'composicion' ? (i => String(i)) : ((_, u, v) => `${u}-${v}`))
    };
  }

  function formatNotation(g, name, markFused = false) {
    const vHtml = g.vertices.map(v => {
      const s = E.esc(v);
      return markFused && v.includes(',') ? `<span class="vertice-fusionado font-bold text-indigo-700">${s}</span>` : s;
    });
    const vStr = vHtml.length <= 24 ? vHtml.join(', ') : `${vHtml.slice(0, 12).join(', ')}, <span class="text-slate-400">•••</span>, ${vHtml.slice(-4).join(', ')}`;
    const aStr = G.formatRepeatedCompact(g.aristas.map(e => e.nombre));
    return `
      <div class="flex items-center justify-between mb-1">
        <span class="font-display font-bold text-xs text-navy-900">${name} = (S, A)</span>
        <span class="font-mono text-[10px] text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">|S|=${g.vertices.length} · |A|=${g.aristas.length}</span>
      </div>
      <div class="font-mono text-[11px] text-slate-700 leading-relaxed break-words">
        <div><strong class="text-slate-500">S</strong> = {${vStr}}</div>
        <div><strong class="text-slate-500">A</strong> = {${aStr}}</div>
      </div>`;
  }

  // ---- Renderizador D3 especializado (soporta paralelas, bucles, suma coloreada y •••) ----
  function renderOpD3(cid, grafo, opts = {}) {
    const box = document.getElementById(cid);
    if (!box) return;
    box.innerHTML = '';
    const height = opts.height || 300;
    const hlN = opts.hlNodes || {}, hlE = opts.hlEdges || {};

    if (!grafo.vertices.length) {
      box.innerHTML = `<div class="h-full min-h-[${height}px] flex items-center justify-center text-xs text-slate-400 p-4 text-center">${opts.emptyText || 'Sin vértices para visualizar.'}</div>`;
      return;
    }

    const MAX_V = 36;
    let truncated = false, hidden = 0, visV = grafo.vertices;
    if (grafo.vertices.length > MAX_V) {
      truncated = true;
      const sel = new Set([...grafo.vertices.slice(0, 14), ...Object.keys(hlN), ...grafo.vertices.slice(-4)]);
      visV = grafo.vertices.filter(v => sel.has(v));
      hidden = grafo.vertices.length - visV.length;
    }

    const width = Math.max(260, box.clientWidth || 340);
    const r = visV.length > 18 ? 14 : 17;
    const minX = r + 10, maxX = width - r - 10, minY = r + 10, maxY = height - r - 10;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const svg = d3.select(box).append('svg').attr('class', 'grafo-svg').attr('viewBox', `0 0 ${width} ${height}`).attr('preserveAspectRatio', 'xMidYMid meet');
    const posMap = getPosMap(cid);
    const keep = new Set(grafo.vertices);
    posMap.forEach((_, k) => { if (!keep.has(k)) posMap.delete(k); });

    const totalPos = visV.length + (truncated ? 1 : 0);
    const nodes = visV.map((v, idx) => {
      let pos = posMap.get(v);
      if (!pos) { pos = G.nextPosition(idx, totalPos, width, height); posMap.set(v, pos); }
      return { id: v, x: clamp(pos.x, minX, maxX), y: clamp(pos.y, minY, maxY), isEllipsis: false };
    });
    if (truncated) nodes.push({ id: `••• (+${hidden})`, x: maxX - 30, y: maxY - 10, isEllipsis: true });

    const byId = {};
    nodes.forEach(n => { if (!n.isEllipsis) byId[n.id] = n; });

    const links = grafo.aristas.map(a => ({
      source: byId[a.inicio], target: byId[a.fin], nombre: a.nombre,
      esConexionSuma: !!a.esConexionSuma, grupoSuma: a.grupoSuma || ''
    })).filter(l => l.source && l.target);

    // Agrupar paralelas y bucles
    const parGroups = new Map();
    links.forEach(l => {
      const k = keyPair(l.source.id, l.target.id);
      if (!parGroups.has(k)) parGroups.set(k, []);
      parGroups.get(k).push(l);
    });
    parGroups.forEach(grp => {
      const n = grp.length;
      grp.forEach((l, i) => {
        l.pIdx = n % 2 === 1 ? i - (n - 1) / 2 : (i < n / 2 ? i - n / 2 : i - n / 2 + 1);
        l.pCount = n;
      });
    });

    const sumColorMap = new Map();
    const sumColor = d => {
      if (!opts.colorSum || !d.esConexionSuma) return null;
      const k = d.grupoSuma || 's';
      if (!sumColorMap.has(k)) sumColorMap.set(k, PALETA_SUMA[sumColorMap.size % PALETA_SUMA.length]);
      return sumColorMap.get(k);
    };

    const link = svg.append('g').selectAll('path').data(links).enter().append('path')
      .attr('class', d => `grafo-link${hlE[d.nombre] ? ` g-edge-${hlE[d.nombre]}` : ''}`)
      .style('stroke', d => hlE[d.nombre] ? null : sumColor(d))
      .style('stroke-width', d => (!hlE[d.nombre] && sumColor(d)) ? '2.6px' : null);

    const edgeLabel = svg.append('g').selectAll('text').data(links).enter().append('text')
      .attr('class', 'grafo-edge-label').attr('text-anchor', 'middle')
      .style('fill', d => sumColor(d) || null).text(d => d.nombre);

    const node = svg.append('g').selectAll('circle').data(nodes).enter().append('circle')
      .attr('class', d => d.isEllipsis ? 'grafo-node-ellipsis' : `grafo-node-circle${hlN[d.id] ? ` g-node-${hlN[d.id]}` : ''}`)
      .attr('r', d => d.isEllipsis ? r + 4 : r)
      .call(d3.drag().on('drag', (ev, d) => {
        if (d.isEllipsis) return;
        d.x = clamp(ev.x, minX, maxX); d.y = clamp(ev.y, minY, maxY);
        posMap.set(d.id, { x: d.x, y: d.y });
        update();
      }));

    const nodeLabel = svg.append('g').selectAll('text.n').data(nodes).enter().append('text')
      .attr('class', d => d.isEllipsis ? 'text-[10px] font-mono font-bold fill-slate-600 pointer-events-none' : 'grafo-node-label')
      .attr('text-anchor', 'middle').attr('dy', '0.35em')
      .style('font-size', d => d.id.length > 4 ? '9px' : '11px')
      .text(d => d.id);

    function geom(d) {
      let s = d.source, t = d.target;
      if (String(s.id) > String(t.id)) { const tmp = s; s = t; t = tmp; }
      const x1 = s.x, y1 = s.y, x2 = t.x, y2 = t.y;
      if (s.id === t.id) {
        const idxAbs = Math.abs(d.pIdx), rad = 20 + idxAbs * 9;
        const sg = d.pIdx === 0 ? 1 : Math.sign(d.pIdx), cx = x1 + sg * 12 * Math.max(1, idxAbs), cy = y1 - rad;
        return { path: `M ${x1} ${y1 - 12} C ${cx - rad} ${cy - rad}, ${cx + rad} ${cy - rad}, ${x1} ${y1 - 12}`, lx: cx, ly: cy - rad + 4 };
      }
      const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist, ny = dx / dist, offset = d.pIdx * Math.max(18, Math.min(32, dist * 0.14));
      const cx = (x1 + x2) / 2 + nx * offset, cy = (y1 + y2) / 2 + ny * offset;
      return { path: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`, lx: 0.25 * x1 + 0.5 * cx + 0.25 * x2, ly: 0.25 * y1 + 0.5 * cy + 0.25 * y2 - 5 };
    }

    function update() {
      link.attr('d', d => geom(d).path);
      edgeLabel.attr('x', d => geom(d).lx).attr('y', d => geom(d).ly);
      node.attr('cx', d => d.x).attr('cy', d => d.y);
      nodeLabel.attr('x', d => d.x).attr('y', d => d.y);
    }
    update();

    if (truncated) {
      const b = document.createElement('div');
      b.className = 'px-2 py-1 bg-slate-100 border-t border-slate-200 text-[10px] font-mono text-slate-500 text-center';
      b.textContent = `Vista compacta: ${visV.length}/${grafo.vertices.length} vértices y ${links.length}/${grafo.aristas.length} aristas (••• omitidos)`;
      box.appendChild(b);
    }
  }

  function renderAll(mode) {
    if (mode === 'un') {
      const u = OP.un;
      const n1 = document.getElementById('opUnNotIni'), n2 = document.getElementById('opUnNotRes');
      if (n1) n1.innerHTML = formatNotation(u.grafo, 'G inicial', false);
      if (n2) n2.innerHTML = formatNotation(u.resultado, 'G resultado', true);
      renderOpD3('opUnCanvasIni', u.grafo, { hlNodes: u.hlInitN, hlEdges: u.hlInitE });
      renderOpD3('opUnCanvasRes', u.resultado, { hlNodes: u.hlResN, hlEdges: u.hlResE, emptyText: 'Seleccione una operación y pulse "Operar".' });
    } else {
      const d = OP.dos;
      const n1 = document.getElementById('opDosNot1'), n2 = document.getElementById('opDosNot2'), nR = document.getElementById('opDosNotRes');
      if (n1) n1.innerHTML = formatNotation(d.g1, 'G1', false);
      if (n2) n2.innerHTML = formatNotation(d.g2, 'G2', false);
      if (nR) nR.innerHTML = formatNotation(d.resultado, 'G resultado', false);
      renderOpD3('opDosCanvas1', d.g1, { hlNodes: d.hlG1N, hlEdges: d.hlG1E, height: 270 });
      renderOpD3('opDosCanvas2', d.g2, { hlNodes: d.hlG2N, hlEdges: d.hlG2E, height: 270 });
      renderOpD3('opDosCanvasRes', d.resultado, { hlNodes: d.hlResN, hlEdges: d.hlResE, height: 270, colorSum: d.operacionActual === 'suma', emptyText: 'Pulse "Operar" para ver el grafo resultante.' });
    }
  }

  const API = {
    setMsg(mode, html, type) {
      OP[mode].msg = { html, type };
      const el = document.getElementById('opStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(OP[mode].msg);
    },
    setUnOp(v) { OP.un.op = v; CC2.App.refreshWorkspace(); },
    setDosOp(v) { OP.dos.op = v; },
    setDosEditor(slot) { OP.dos.activeEditor = slot; CC2.App.refreshWorkspace(); },

    addVertex(mode, slot) {
      E.cancelAll();
      const target = mode === 'un' ? OP.un.grafo : OP.dos[slot || OP.dos.activeEditor];
      const inp = document.getElementById('opVInput');
      const v = G.norm(inp?.value);
      if (!v) return this.setMsg(mode, 'Ingrese el nombre del vértice.', 'warning');
      if (target.vertices.includes(v)) return this.setMsg(mode, `El vértice "${E.esc(v)}" ya existe.`, 'warning');
      target.vertices.push(v);
      if (inp) inp.value = '';
      if (mode === 'un') { OP.un.resultado = { vertices: [], aristas: [] }; OP.un.hlInitN = { [v]: 'insert' }; OP.un.hlInitE = {}; }
      else { OP.dos.resultado = { vertices: [], aristas: [] }; OP.dos[slot === 'g1' ? 'hlG1N' : 'hlG2N'] = { [v]: 'insert' }; }
      const m = `Vértice <strong>"${E.esc(v)}"</strong> agregado.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Vértice', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { OP.un.hlInitN = {}; OP.dos.hlG1N = {}; OP.dos.hlG2N = {}; E.animating = false; renderAll(mode); }, E.delay(650));
    },

    delVertex(mode, slot) {
      E.cancelAll();
      const target = mode === 'un' ? OP.un.grafo : OP.dos[slot || OP.dos.activeEditor];
      const inp = document.getElementById('opVInput');
      const v = G.norm(inp?.value);
      if (!v || !target.vertices.includes(v)) return this.setMsg(mode, `El vértice "${E.esc(v)}" no existe.`, 'warning');
      const inc = {}; target.aristas.forEach(a => { if (a.inicio === v || a.fin === v) inc[a.nombre] = 'delete'; });
      if (mode === 'un') { OP.un.hlInitN = { [v]: 'delete' }; OP.un.hlInitE = inc; }
      else { OP.dos[slot === 'g1' ? 'hlG1N' : 'hlG2N'] = { [v]: 'delete' }; OP.dos[slot === 'g1' ? 'hlG1E' : 'hlG2E'] = inc; }
      E.animating = true; renderAll(mode);
      E.schedule(() => {
        target.vertices = target.vertices.filter(x => x !== v);
        target.aristas = target.aristas.filter(a => a.inicio !== v && a.fin !== v);
        if (inp) inp.value = '';
        OP.un.hlInitN = {}; OP.un.hlInitE = {}; OP.dos.hlG1N = {}; OP.dos.hlG1E = {}; OP.dos.hlG2N = {}; OP.dos.hlG2E = {};
        if (mode === 'un') OP.un.resultado = { vertices: [], aristas: [] }; else OP.dos.resultado = { vertices: [], aristas: [] };
        const m = `Vértice <strong>"${E.esc(v)}"</strong> eliminado.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Vértice', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(480));
    },

    addEdge(mode, slot) {
      E.cancelAll();
      const target = mode === 'un' ? OP.un.grafo : OP.dos[slot || OP.dos.activeEditor];
      const nEl = document.getElementById('opANom'), uEl = document.getElementById('opAIni'), vEl = document.getElementById('opAFin');
      const n = G.norm(nEl?.value), u = G.norm(uEl?.value), v = G.norm(vEl?.value);
      if (!n || !u || !v) return this.setMsg(mode, 'Complete nombre, inicio y fin de la arista.', 'warning');
      if (!target.vertices.includes(u) || !target.vertices.includes(v)) return this.setMsg(mode, 'Ambos vértices deben existir.', 'warning');
      if (u === v) return this.setMsg(mode, 'No se permiten bucles en el grafo base.', 'warning');
      if (target.aristas.some(a => a.nombre === n)) return this.setMsg(mode, `La arista "${E.esc(n)}" ya existe.`, 'warning');
      target.aristas.push({ nombre: n, inicio: u, fin: v });
      if (nEl) nEl.value = ''; if (uEl) uEl.value = ''; if (vEl) vEl.value = '';
      if (mode === 'un') { OP.un.resultado = { vertices: [], aristas: [] }; OP.un.hlInitN = { [u]: 'eval', [v]: 'eval' }; OP.un.hlInitE = { [n]: 'insert' }; }
      else { OP.dos.resultado = { vertices: [], aristas: [] }; OP.dos[slot === 'g1' ? 'hlG1N' : 'hlG2N'] = { [u]: 'eval', [v]: 'eval' }; OP.dos[slot === 'g1' ? 'hlG1E' : 'hlG2E'] = { [n]: 'insert' }; }
      const m = `Arista <strong>${E.esc(n)}</strong> (${E.esc(u)}—${E.esc(v)}) agregada.`;
      this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Agregar Arista', m, 'success');
      E.animating = true; renderAll(mode);
      E.schedule(() => { OP.un.hlInitN = {}; OP.un.hlInitE = {}; OP.dos.hlG1N = {}; OP.dos.hlG1E = {}; OP.dos.hlG2N = {}; OP.dos.hlG2E = {}; E.animating = false; renderAll(mode); }, E.delay(650));
    },

    delEdge(mode, slot) {
      E.cancelAll();
      const target = mode === 'un' ? OP.un.grafo : OP.dos[slot || OP.dos.activeEditor];
      const nEl = document.getElementById('opANom');
      const n = G.norm(nEl?.value);
      if (!n || !target.aristas.some(a => a.nombre === n)) return this.setMsg(mode, `La arista "${E.esc(n)}" no existe.`, 'warning');
      if (mode === 'un') OP.un.hlInitE = { [n]: 'delete' }; else OP.dos[slot === 'g1' ? 'hlG1E' : 'hlG2E'] = { [n]: 'delete' };
      E.animating = true; renderAll(mode);
      E.schedule(() => {
        target.aristas = target.aristas.filter(a => a.nombre !== n);
        if (nEl) nEl.value = '';
        OP.un.hlInitE = {}; OP.dos.hlG1E = {}; OP.dos.hlG2E = {};
        if (mode === 'un') OP.un.resultado = { vertices: [], aristas: [] }; else OP.dos.resultado = { vertices: [], aristas: [] };
        const m = `Arista <strong>${E.esc(n)}</strong> eliminada.`;
        this.setMsg(mode, m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Eliminar Arista', m, 'success');
        E.animating = false; renderAll(mode);
      }, E.delay(480));
    },

    executeUn() {
      E.cancelAll();
      const op = OP.un.op;
      const val = id => G.norm(document.getElementById(id)?.value);
      const params = { v1: val('opP1'), v2: val('opP2'), vertice: val('opP1'), nombreArista: val('opP1'), nombre: val('opP1'), inicio: val('opP2'), fin: val('opP3') };
      try {
        const res = runUnOp(OP.un.grafo, op, params);
        // Fase 1: resaltar elementos afectados en G inicial
        OP.un.hlInitN = {}; OP.un.hlInitE = {};
        if (op === 'fusion_vertices') OP.un.hlInitN = { [params.v1]: 'eval', [params.v2]: 'eval' };
        else if (op === 'eliminacion_vertice') OP.un.hlInitN = { [params.vertice]: 'delete' };
        else if (op === 'contraccion_arista' || op === 'eliminacion_arista') OP.un.hlInitE = { [params.nombreArista]: 'eval' };
        else if (op === 'complemento') OP.un.grafo.vertices.forEach(v => { OP.un.hlInitN[v] = 'eval'; });
        E.animating = true; renderAll('un');
        E.addLog(CC2.App.getModuleKey(), 'Operar (Un Grafo)', `Aplicando <strong>${op}</strong> sobre G.`, 'info');

        E.schedule(() => {
          OP.un.resultado = res;
          OP.un.hlInitN = {}; OP.un.hlInitE = {};
          OP.un.hlResN = {}; OP.un.hlResE = {};
          if (op === 'fusion_vertices') OP.un.hlResN[`${params.v1},${params.v2}`] = 'insert';
          else if (op === 'adicion_vertices') OP.un.hlResN[params.vertice] = 'insert';
          else if (op === 'adicion_arista') OP.un.hlResE[params.nombre] = 'insert';
          else if (op === 'complemento') res.aristas.forEach(a => { OP.un.hlResE[a.nombre] = 'insert'; });
          const m = `Operación <strong>${op}</strong> aplicada → |S|=${res.vertices.length}, |A|=${res.aristas.length}.`;
          this.setMsg('un', m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Resultado', m, 'success');
          renderAll('un');
          E.schedule(() => { OP.un.hlResN = {}; OP.un.hlResE = {}; E.animating = false; renderAll('un'); }, E.delay(900));
        }, E.delay(460));
      } catch (err) {
        this.setMsg('un', err.message, 'warning');
      }
    },

    promoteUnResult() {
      if (!OP.un.resultado.vertices.length) return this.setMsg('un', 'No hay grafo resultante para promover.', 'warning');
      OP.un.grafo = cloneG(OP.un.resultado);
      OP.un.resultado = { vertices: [], aristas: [] };
      this.setMsg('un', 'Grafo resultante promovido como nuevo <strong>G inicial</strong>.', 'info');
      renderAll('un');
    },

    executeDos() {
      E.cancelAll();
      const op = OP.dos.op;
      try {
        const res = runDosOp(OP.dos.g1, OP.dos.g2, op);
        E.animating = true;
        OP.dos.hlG1N = {}; OP.dos.g1.vertices.forEach(v => { OP.dos.hlG1N[v] = 'eval'; });
        renderAll('dos');
        E.addLog(CC2.App.getModuleKey(), 'Operar (Dos Grafos)', `Iniciando <strong>${op}</strong> entre G1 y G2.`, 'info');

        E.schedule(() => {
          OP.dos.hlG1N = {}; OP.dos.hlG2N = {}; OP.dos.g2.vertices.forEach(v => { OP.dos.hlG2N[v] = 'pivot'; });
          renderAll('dos');
        }, E.delay(380));

        E.schedule(() => {
          OP.dos.hlG2N = {};
          OP.dos.operacionActual = op;
          OP.dos.resultado = res;
          OP.dos.hlResN = {}; res.vertices.slice(0, 30).forEach(v => { OP.dos.hlResN[v] = 'insert'; });
          const m = `Operación <strong>${op}</strong> completada → |S|=${res.vertices.length}, |A|=${res.aristas.length}.`;
          this.setMsg('dos', m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Resultado', m, 'success');
          renderAll('dos');
          E.schedule(() => { OP.dos.hlResN = {}; E.animating = false; renderAll('dos'); }, E.delay(900));
        }, E.delay(780));
      } catch (err) {
        this.setMsg('dos', err.message, 'warning');
      }
    },

    clear(mode) {
      L.confirm('Limpiar grafos', `¿Desea limpiar todos los grafos de ${mode === 'un' ? 'Un Grafo' : 'Dos Grafos'}?`, 'Limpiar', true, () => {
        E.cancelAll();
        if (mode === 'un') { OP.un.grafo = { vertices: [], aristas: [] }; OP.un.resultado = { vertices: [], aristas: [] }; }
        else { OP.dos.g1 = { vertices: [], aristas: [] }; OP.dos.g2 = { vertices: [], aristas: [] }; OP.dos.resultado = { vertices: [], aristas: [] }; OP.dos.operacionActual = ''; }
        this.setMsg(mode, 'Grafos limpiados.', 'info'); renderAll(mode);
      });
    },

    save(mode, onlyResult = false) {
      if (onlyResult) {
        const res = mode === 'un' ? OP.un.resultado : OP.dos.resultado;
        if (!res.vertices.length) return this.setMsg(mode, 'No hay resultado para guardar.', 'warning');
        const payload = { tipo: 'grafo_generico', vertices: res.vertices, aristas: res.aristas };
        L.downloadJson(payload, 'grafo_resultado.json');
        L.save({ compatGroup: 'grafo_generico', name: `Resultado Op (|S|=${res.vertices.length}, |A|=${res.aristas.length})`, summary: 'Reutilizable en Grafos', payload });
        return this.setMsg(mode, 'Grafo resultante guardado en JSON y Biblioteca.', 'success');
      }
      if (mode === 'un') {
        const payload = { tipo_archivo: 'operaciones_un_grafo', data: { grafo: OP.un.grafo, resultado: OP.un.resultado } };
        L.downloadJson(payload, 'operaciones_un_grafo.json');
        L.save({ compatGroup: 'grafo_generico', name: `Un Grafo (|S|=${OP.un.grafo.vertices.length}, |A|=${OP.un.grafo.aristas.length})`, summary: 'Operaciones Un Grafo', payload });
      } else {
        const payload = { tipo_archivo: 'operaciones_dos_grafos', data: { g1: OP.dos.g1, g2: OP.dos.g2, resultado: OP.dos.resultado, operacionActual: OP.dos.operacionActual } };
        L.downloadJson(payload, 'operaciones_dos_grafos.json');
        L.save({ compatGroup: 'operaciones_dos_grafos', name: `Par G1(${OP.dos.g1.vertices.length}) & G2(${OP.dos.g2.vertices.length})`, summary: 'Operaciones Dos Grafos', payload });
      }
      this.setMsg(mode, 'Guardado en JSON y Biblioteca compartida.', 'success');
    },

    load(mode, targetSlot = null) {
      L.openLoaderModal(['grafo_generico', 'operaciones_un_grafo', 'operaciones_dos_grafos', 'distancia_arboles'], (data, src, err) => {
        if (err || !data) return this.setMsg(mode, 'Error al leer JSON.', 'danger');
        E.cancelAll();
        if (mode === 'dos' && !targetSlot && data.tipo_archivo === 'operaciones_dos_grafos' && data.data) {
          OP.dos.g1 = cloneG(data.data.g1 || { vertices: [], aristas: [] });
          OP.dos.g2 = cloneG(data.data.g2 || { vertices: [], aristas: [] });
          OP.dos.resultado = cloneG(data.data.resultado || { vertices: [], aristas: [] });
          OP.dos.operacionActual = data.data.operacionActual || '';
          this.setMsg('dos', `Cargado desde <strong>${E.esc(src)}</strong>.`, 'success');
          return CC2.App.refreshWorkspace();
        }
        const parsed = G.parseUniversalGraph(data, { directed: false });
        const simple = { vertices: parsed.vertices.map(v => v.id), aristas: parsed.aristas.map(a => ({ nombre: a.nombre, inicio: a.inicio, fin: a.fin })) };
        if (mode === 'un') { OP.un.grafo = simple; OP.un.resultado = { vertices: [], aristas: [] }; }
        else { const slot = targetSlot || OP.dos.activeEditor; OP.dos[slot] = simple; OP.dos.resultado = { vertices: [], aristas: [] }; }
        this.setMsg(mode, `Cargado desde <strong>${E.esc(src)}</strong> (|S|=${simple.vertices.length}, |A|=${simple.aristas.length}).`, 'success');
        CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModOperaciones = API;

  function unParamFields(op) {
    const f = (id, ph) => `<input id="${id}" type="text" placeholder="${ph}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>`;
    if (op === 'fusion_vertices') return `<div class="grid grid-cols-2 gap-2">${f('opP1', 'Vértice 1')}${f('opP2', 'Vértice 2')}</div>`;
    if (op === 'adicion_vertices') return f('opP1', 'Vértice a agregar');
    if (op === 'eliminacion_vertice') return f('opP1', 'Vértice a eliminar');
    if (op === 'contraccion_arista') return f('opP1', 'Nombre de arista a contraer');
    if (op === 'adicion_arista') return `<div class="space-y-1.5">${f('opP1', 'Nombre arista')}<div class="grid grid-cols-2 gap-2">${f('opP2', 'Inicio')}${f('opP3', 'Fin')}</div></div>`;
    if (op === 'eliminacion_arista') return f('opP1', 'Nombre arista a eliminar');
    return '<div class="text-[11px] text-slate-400">No requiere parámetros adicionales.</div>';
  }

  CC2.registerModule('grafos', 'operaciones', {
    renderWorkspace(branch, category, subtopic) {
      const mode = subtopic.id === 'dosGrafos' ? 'dos' : 'un';
      const modKey = CC2.App.getModuleKey();
      let controls = '', viz = '';

      if (mode === 'un') {
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Operaciones — Un Grafo</h3><p class="text-[11px] text-slate-400">Fusión, contracción, complemento y edición</p></div>
            <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Vértices</div>
              <input id="opVInput" type="text" placeholder="Nombre del vértice" onkeydown="if(event.key==='Enter') CC2.ModOperaciones.addVertex('un')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModOperaciones.addVertex('un')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
                <button onclick="CC2.ModOperaciones.delVertex('un')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
              </div>
            </div>
            <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="text-[11px] font-display font-bold text-navy-900 uppercase">Aristas</div>
              <input id="opANom" type="text" placeholder="Nombre arista (ej: a)" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="grid grid-cols-2 gap-2">
                <input id="opAIni" type="text" placeholder="Inicio" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
                <input id="opAFin" type="text" placeholder="Fin" onkeydown="if(event.key==='Enter') CC2.ModOperaciones.addEdge('un')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              </div>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModOperaciones.addEdge('un')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
                <button onclick="CC2.ModOperaciones.delEdge('un')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
              </div>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80">
              <div class="text-[11px] font-display font-bold text-blue-900 uppercase">Operación</div>
              <select onchange="CC2.ModOperaciones.setUnOp(this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
                ${[['fusion_vertices','Fusión de vértices'],['adicion_vertices','Adición de vértices'],['eliminacion_vertice','Eliminación de vértice'],['contraccion_arista','Contracción de arista'],['adicion_arista','Adición de arista'],['eliminacion_arista','Eliminación de arista'],['complemento','Complemento']].map(([k,t]) => `<option value="${k}" ${OP.un.op===k?'selected':''}>${t}</option>`).join('')}
              </select>
              ${unParamFields(OP.un.op)}
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModOperaciones.executeUn()" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Operar</button>
                <button onclick="CC2.ModOperaciones.clear('un')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModOperaciones.save('un')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModOperaciones.load('un')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
        viz = `
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div class="space-y-2.5">
              <div id="opUnNotIni" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div class="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-display font-bold text-navy-900">Grafo inicial</div>
                <div id="opUnCanvasIni" class="min-h-[300px]"></div>
              </div>
            </div>
            <div class="space-y-2.5">
              <div id="opUnNotRes" class="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div>
              <div class="rounded-xl border border-blue-200 bg-white overflow-hidden">
                <div class="px-3 py-2 bg-blue-50/60 border-b border-blue-200 flex items-center justify-between gap-2">
                  <span class="text-xs font-display font-bold text-blue-900">Grafo resultante</span>
                  <div class="flex gap-1.5">
                    <button onclick="CC2.ModOperaciones.promoteUnResult()" class="px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-blue-700 text-[10px] font-semibold">Usar como G</button>
                    <button onclick="CC2.ModOperaciones.save('un', true)" class="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-[10px] font-semibold">Guardar res.</button>
                  </div>
                </div>
                <div id="opUnCanvasRes" class="min-h-[300px]"></div>
              </div>
            </div>
          </div>`;
      } else {
        const slot = OP.dos.activeEditor, isG1 = slot === 'g1';
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Operaciones — Dos Grafos</h3><p class="text-[11px] text-slate-400">Unión, intersección, sumas, productos y composición</p></div>
            <div class="flex gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button onclick="CC2.ModOperaciones.setDosEditor('g1')" class="flex-1 py-1.5 rounded-lg text-xs font-display font-bold ${isG1 ? 'bg-navy-900 text-white' : 'text-slate-600'}">Grafo 1 (${OP.dos.g1.vertices.length})</button>
              <button onclick="CC2.ModOperaciones.setDosEditor('g2')" class="flex-1 py-1.5 rounded-lg text-xs font-display font-bold ${!isG1 ? 'bg-teal-700 text-white' : 'text-slate-600'}">Grafo 2 (${OP.dos.g2.vertices.length})</button>
            </div>
            <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="flex justify-between items-center">
                <span class="text-[11px] font-display font-bold text-navy-900 uppercase">${slot.toUpperCase()} — Vértices</span>
                <button onclick="CC2.ModOperaciones.load('dos','${slot}')" class="text-[10px] font-semibold text-blue-600 underline">Importar a ${slot.toUpperCase()}</button>
              </div>
              <input id="opVInput" type="text" placeholder="Vértice en ${slot.toUpperCase()}" onkeydown="if(event.key==='Enter') CC2.ModOperaciones.addVertex('dos','${slot}')" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModOperaciones.addVertex('dos','${slot}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar</button>
                <button onclick="CC2.ModOperaciones.delVertex('dos','${slot}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
              </div>
            </div>
            <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="text-[11px] font-display font-bold text-navy-900 uppercase">${slot.toUpperCase()} — Aristas</div>
              <input id="opANom" type="text" placeholder="Nombre arista" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="grid grid-cols-2 gap-2">
                <input id="opAIni" type="text" placeholder="Inicio" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
                <input id="opAFin" type="text" placeholder="Fin" onkeydown="if(event.key==='Enter') CC2.ModOperaciones.addEdge('dos','${slot}')" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              </div>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModOperaciones.addEdge('dos','${slot}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Agregar arista</button>
                <button onclick="CC2.ModOperaciones.delEdge('dos','${slot}')" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar arista</button>
              </div>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80">
              <select onchange="CC2.ModOperaciones.setDosOp(this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
                ${[['union','Unión (G1 ∪ G2)'],['interseccion','Intersección (G1 ∩ G2)'],['suma_anillo','Suma anillo (G1 ⊕ G2)'],['suma','Suma (G1 + G2)'],['producto_cartesiano','Producto cartesiano (G1 × G2)'],['producto_tensorial','Producto tensorial (G1 ⊗ G2)'],['composicion','Composición (G1[G2])']].map(([k,t]) => `<option value="${k}" ${OP.dos.op===k?'selected':''}>${t}</option>`).join('')}
              </select>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModOperaciones.executeDos()" class="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Operar</button>
                <button onclick="CC2.ModOperaciones.clear('dos')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModOperaciones.save('dos')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar par</button>
              <button onclick="CC2.ModOperaciones.load('dos')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
        viz = `
          <div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div id="opDosNot1" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
              <div id="opDosNot2" class="p-3 rounded-xl bg-slate-50 border border-slate-200"></div>
              <div id="opDosNotRes" class="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200"></div>
            </div>
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-display font-bold">Grafo 1</div><div id="opDosCanvas1" class="min-h-[270px]"></div></div>
              <div class="rounded-xl border border-slate-200 bg-white overflow-hidden"><div class="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-display font-bold text-teal-800">Grafo 2</div><div id="opDosCanvas2" class="min-h-[270px]"></div></div>
              <div class="rounded-xl border border-blue-200 bg-white overflow-hidden">
                <div class="px-3 py-2 bg-blue-50/60 border-b border-blue-200 flex items-center justify-between"><span class="text-xs font-display font-bold text-blue-900">Resultado</span><button onclick="CC2.ModOperaciones.save('dos', true)" class="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-[10px] font-semibold">Guardar res.</button></div>
                <div id="opDosCanvasRes" class="min-h-[270px]"></div>
              </div>
            </div>
          </div>`;
      }

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'opStatusBanner', OP[mode].msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      renderAll(subtopicId === 'dosGrafos' ? 'dos' : 'un');
    }
  });
})(window.CC2);
