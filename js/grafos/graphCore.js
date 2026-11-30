/**
 * js/grafos/graphCore.js
 * Motor compartido de grafos para todos los módulos de Grafos:
 * - Normalización de vértices/aristas e interoperabilidad entre módulos
 * - Renderizado D3 arrastrable adaptado a temas Grafito y Acero
 * - Vista compacta automática con puntos suspensivos (•••) para grafos grandes
 */
window.CC2 = window.CC2 || {};

(function (CC2) {
  const GraphCore = {
    norm(v) {
      return (v ?? '').toString().trim();
    },

    edgeKeyUnd(a, b) {
      const x = this.norm(a), y = this.norm(b);
      return x < y ? `${x}::${y}` : `${y}::${x}`;
    },

    edgeKeyDir(a, b) {
      return `${this.norm(a)}->${this.norm(b)}`;
    },

    nextPosition(idx, total = 10, width = 420, height = 350) {
      const cols = Math.min(5, Math.max(3, Math.ceil(Math.sqrt(Math.max(1, total)))));
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const stepX = Math.max(72, Math.min(104, (width - 100) / Math.max(1, cols - 1)));
      return { x: 60 + col * stepX, y: 64 + row * 82 };
    },

    formatVerticesCompact(vertices) {
      const safe = vertices.map(v => CC2.Engine.esc(typeof v === 'object' ? v.id : v));
      if (safe.length <= 24) return safe.join(', ');
      return `${safe.slice(0, 12).join(', ')}, <span class="text-slate-400 font-bold">•••</span>, ${safe.slice(-4).join(', ')}`;
    },

    formatRepeatedCompact(items) {
      const seen = {};
      const out = items.map(it => {
        const key = String(it);
        seen[key] = (seen[key] || 0) + 1;
        return seen[key] === 1 ? CC2.Engine.esc(key) : `${CC2.Engine.esc(key)}<sup>(${seen[key]})</sup>`;
      });
      if (out.length <= 24) return out.join(', ');
      return `${out.slice(0, 12).join(', ')}, <span class="text-slate-400 font-bold">•••</span>, ${out.slice(-4).join(', ')}`;
    },

    parseUniversalGraph(data, opts = {}) {
      let src = data || {};
      if (src.data && typeof src.data === 'object') src = src.data;
      if (src.grafo && typeof src.grafo === 'object') src = src.grafo;
      if (src.g1 && Array.isArray(src.g1.vertices)) src = src.g1;
      if (src.t1 && Array.isArray(src.t1.vertices)) src = src.t1;

      const rawV = Array.isArray(src.vertices) ? src.vertices : (Array.isArray(src.nodos) ? src.nodos : []);
      const vertices = [];
      rawV.forEach(raw => {
        const id = typeof raw === 'string'
          ? this.norm(raw)
          : this.norm(raw && (raw.id || raw.nombre || raw.name || raw.vertice));
        if (!id || vertices.some(v => v.id === id)) return;
        const p = this.nextPosition(vertices.length, rawV.length);
        const x = typeof raw === 'object' && Number.isFinite(Number(raw.x)) ? Number(raw.x) : p.x;
        const y = typeof raw === 'object' && Number.isFinite(Number(raw.y)) ? Number(raw.y) : p.y;
        vertices.push({ id, x, y });
      });

      const idSet = new Set(vertices.map(v => v.id));
      const rawE = Array.isArray(src.aristas) ? src.aristas : (Array.isArray(src.edges) ? src.edges : []);
      const aristas = [];
      rawE.forEach((raw, idx) => {
        if (!raw) return;
        let inicio = '', fin = '', peso = 1, nombre = '';
        if (Array.isArray(raw)) {
          inicio = this.norm(raw[0]); fin = this.norm(raw[1]);
          peso = Number.isFinite(Number(raw[2])) ? Number(raw[2]) : 1;
          nombre = this.norm(raw[3]) || `e${idx + 1}`;
        } else if (typeof raw === 'object') {
          inicio = this.norm(raw.inicio || raw.origen || raw.source || raw.from || raw.v1);
          fin = this.norm(raw.fin || raw.destino || raw.target || raw.to || raw.v2);
          peso = Number.isFinite(Number(raw.peso ?? raw.weight)) ? Number(raw.peso ?? raw.weight) : 1;
          nombre = this.norm(raw.nombre || raw.etiqueta || raw.label) || `e${idx + 1}`;
        }
        if (!inicio || !fin || inicio === fin || !idSet.has(inicio) || !idSet.has(fin)) return;
        const key = opts.directed ? this.edgeKeyDir(inicio, fin) : this.edgeKeyUnd(inicio, fin);
        if (aristas.some(e => (opts.directed ? this.edgeKeyDir(e.inicio, e.fin) : this.edgeKeyUnd(e.inicio, e.fin)) === key)) return;
        aristas.push({ nombre, etiqueta: nombre, inicio, fin, peso });
      });

      return { vertices, aristas };
    },

    renderD3(containerId, vertices, edges, opts = {}) {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.innerHTML = '';

      const height = Math.max(350, opts.height || 360);
      const directed = !!opts.directed;
      const hlNodes = opts.hlNodes || {};
      const hlEdges = opts.hlEdges || {};
      const nodeColorMap = opts.nodeColorMap || {};
      const edgeColorMap = opts.edgeColorMap || {};
      const nodeTextMap = opts.nodeTextMap || {};
      const nodeSubTextMap = opts.nodeSubTextMap || {};

      if (!vertices.length) {
        container.innerHTML = `<div class="h-full min-h-[${height}px] flex items-center justify-center text-sm text-slate-400 p-4 text-center">${opts.emptyText || 'Agregue vértices y aristas para visualizar.'}</div>`;
        return;
      }

      const MAX_VISIBLE = 36;
      let isTruncated = false;
      let hiddenCount = 0;
      let renderVertices = vertices.map(v => (typeof v === 'string' ? { id: v } : v));

      if (renderVertices.length > MAX_VISIBLE) {
        isTruncated = true;
        const sel = new Set();
        renderVertices.slice(0, 14).forEach(v => sel.add(v.id));
        Object.keys(hlNodes).forEach(id => sel.add(id));
        renderVertices.slice(-4).forEach(v => sel.add(v.id));
        renderVertices = renderVertices.filter(v => sel.has(v.id));
        hiddenCount = vertices.length - renderVertices.length;
      }

      const width = Math.max(320, container.clientWidth || 400);
      const r = renderVertices.length > 18 ? 17 : 21;
      const minX = r + 12, maxX = width - r - 12, minY = r + 12, maxY = height - r - 26;
      const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val));

      const svg = d3.select(container).append('svg')
        .attr('class', 'grafo-svg')
        .attr('viewBox', `0 0 ${width} ${height}`)
        .attr('preserveAspectRatio', 'xMidYMid meet');

      const safeId = containerId.replace(/[^a-zA-Z0-9_-]/g, '_');
      if (directed) {
        const defs = svg.append('defs');
        [['base', '#94A3B8'], ['result', '#38BDF8'], ['eval', '#F59E0B'], ['insert', '#14B8A6'], ['delete', '#F43F5E']].forEach(([s, c]) => {
          defs.append('marker')
            .attr('id', `arr-${safeId}-${s}`)
            .attr('viewBox', '0 0 10 10').attr('refX', 9).attr('refY', 5)
            .attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto')
            .append('path').attr('d', 'M 0 0 L 10 5 L 0 10 z').attr('fill', c);
        });
      }

      const nodes = renderVertices.map((v, idx) => {
        const fallback = this.nextPosition(idx, renderVertices.length, width, height);
        v.x = clamp(Number.isFinite(v.x) ? v.x : fallback.x, minX, maxX);
        v.y = clamp(Number.isFinite(v.y) ? v.y : fallback.y, minY, maxY);
        return { ref: v, id: v.id, x: v.x, y: v.y, isEllipsis: false };
      });

      if (isTruncated) {
        nodes.push({ ref: null, id: `••• (+${hiddenCount})`, x: maxX - 36, y: maxY - 10, isEllipsis: true });
      }

      const byId = {};
      nodes.forEach(n => { if (!n.isEllipsis) byId[n.id] = n; });

      const links = edges.map((e, i) => ({
        raw: e,
        idx: i,
        key: directed ? this.edgeKeyDir(e.inicio, e.fin) : this.edgeKeyUnd(e.inicio, e.fin),
        label: opts.labelFn ? opts.labelFn(e) : (e.peso !== undefined && opts.showWeight ? String(e.peso) : (e.nombre || e.etiqueta || '')),
        source: byId[e.inicio],
        target: byId[e.fin]
      })).filter(l => l.source && l.target);

      const link = svg.append('g').selectAll('line').data(links).enter().append('line')
        .attr('class', d => {
          const h = hlEdges[d.key] || hlEdges[d.raw.etiqueta];
          if (h) return `grafo-link g-edge-${h}`;
          if (edgeColorMap[d.idx]) return 'grafo-link g-edge-col-painted';
          return 'grafo-link';
        })
        .style('stroke', d => (hlEdges[d.key] ? null : (edgeColorMap[d.idx] || null)))
        .attr('marker-end', d => {
          if (!directed) return null;
          const h = hlEdges[d.key];
          return `url(#arr-${safeId}-${['result', 'eval', 'insert', 'delete'].includes(h) ? h : 'base'})`;
        });

      const edgeLabel = svg.append('g').selectAll('text').data(links).enter().append('text')
        .attr('class', 'grafo-edge-label').attr('text-anchor', 'middle').text(d => d.label);

      const node = svg.append('g').selectAll('circle').data(nodes).enter().append('circle')
        .attr('class', d => d.isEllipsis ? 'grafo-node-ellipsis' : `grafo-node-circle${hlNodes[d.id] ? ` g-node-${hlNodes[d.id]}` : ''}`)
        .style('fill', d => (!d.isEllipsis && !hlNodes[d.id] && nodeColorMap[d.id]) ? nodeColorMap[d.id] : null)
        .attr('r', d => d.isEllipsis ? r + 5 : r)
        .call(d3.drag().on('drag', (ev, d) => {
          if (d.isEllipsis) return;
          d.x = clamp(ev.x, minX, maxX);
          d.y = clamp(ev.y, minY, maxY);
          if (d.ref) { d.ref.x = d.x; d.ref.y = d.y; }
          update();
        }));

      const nodeLabel = svg.append('g').selectAll('text.n').data(nodes).enter().append('text')
        .attr('class', d => d.isEllipsis ? 'text-xs font-mono font-bold fill-slate-300 pointer-events-none' : 'grafo-node-label')
        .attr('text-anchor', 'middle').attr('dy', '0.35em')
        .text(d => d.isEllipsis ? d.id : (nodeTextMap[d.id] || d.id));

      const nodeSub = svg.append('g').selectAll('text.s').data(nodes.filter(n => !n.isEllipsis)).enter().append('text')
        .attr('class', 'grafo-node-subtext').attr('text-anchor', 'middle');

      function update() {
        link
          .attr('x1', d => {
            const dx = d.target.x - d.source.x, dy = d.target.y - d.source.y, len = Math.hypot(dx, dy) || 1;
            return d.source.x + (dx / len) * (r + 1);
          })
          .attr('y1', d => {
            const dx = d.target.x - d.source.x, dy = d.target.y - d.source.y, len = Math.hypot(dx, dy) || 1;
            return d.source.y + (dy / len) * (r + 1);
          })
          .attr('x2', d => {
            const dx = d.target.x - d.source.x, dy = d.target.y - d.source.y, len = Math.hypot(dx, dy) || 1;
            return d.target.x - (dx / len) * (r + (directed ? 4 : 1));
          })
          .attr('y2', d => {
            const dx = d.target.x - d.source.x, dy = d.target.y - d.source.y, len = Math.hypot(dx, dy) || 1;
            return d.target.y - (dy / len) * (r + (directed ? 4 : 1));
          });
        edgeLabel
          .attr('x', d => (d.source.x + d.target.x) / 2)
          .attr('y', d => (d.source.y + d.target.y) / 2 - 8);
        node.attr('cx', d => d.x).attr('cy', d => d.y);
        nodeLabel.attr('x', d => d.x).attr('y', d => d.y);
        nodeSub.each(function (d) {
          const raw = nodeSubTextMap[d.id];
          const lines = Array.isArray(raw) ? raw : (raw ? [String(raw)] : []);
          const txt = d3.select(this);
          txt.selectAll('tspan').remove();
          lines.forEach((ln, idx) => {
            txt.append('tspan').attr('x', d.x).attr('y', d.y + r + 15 + idx * 13).text(ln);
          });
        });
      }
      update();

      if (isTruncated) {
        const badge = document.createElement('div');
        badge.className = 'px-3 py-1.5 bg-slate-100 border-t border-slate-200 text-xs font-mono text-slate-500 text-center';
        badge.textContent = `Vista compacta: mostrando ${renderVertices.length}/${vertices.length} vértices (••• omitidos)`;
        container.appendChild(badge);
      }
    }
  };

  CC2.GraphCore = GraphCore;
})(window.CC2);
