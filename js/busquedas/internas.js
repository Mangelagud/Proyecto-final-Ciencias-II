/**
 * js/busquedas/internas.js
 * Búsquedas Internas:
 * - Secuencial y Binaria (compartidas, ordenadas, índices base 1)
 * - Hash Interna (Módulo, Cuadrado, Truncamiento, Plegamiento; base 1; 5 colisiones)
 * - Residuos (Árbol Digital, Tries, Árbol Múltiple y Huffman con D3.js)
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;

  const cmpAlpha = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

  function validateNumKey(val, exactDigits) {
    const s = String(val || '').trim();
    if (!s) return { ok: false, msg: 'La clave no puede estar vacía.' };
    if (!/^[0-9]+$/.test(s)) return { ok: false, msg: 'La clave solo puede contener dígitos numéricos.' };
    if (s.length !== exactDigits) return { ok: false, msg: `La clave debe tener exactamente ${exactDigits} dígito(s).` };
    return { ok: true, key: s };
  }

  // Genera una clave numérica aleatoria de exactamente `digits` dígitos
  // (primer dígito 1-9 para longitudes > 1, así siempre tiene la longitud pedida).
  function randKey(digits) {
    const d = Math.max(1, digits);
    let s = d > 1 ? String(1 + Math.floor(Math.random() * 9)) : String(Math.floor(Math.random() * 10));
    for (let i = 1; i < d; i++) s += String(Math.floor(Math.random() * 10));
    return s;
  }
  // Cantidad objetivo para el relleno automático: ~60% de la capacidad,
  // acotada a un máximo razonable para no saturar la visualización.
  function randFillCount(capacidad) {
    return Math.max(1, Math.min(Math.ceil(capacidad * 0.6), 50));
  }

  function keyToNumber(key) {
    let out = '';
    for (let i = 0; i < key.length; i++) {
      const ch = key[i].toUpperCase();
      if (/\d/.test(ch)) out += ch;
      else if (/[A-Z]/.test(ch)) out += String(ch.charCodeAt(0) - 64);
    }
    return parseInt(out, 10) || 0;
  }

  // =========================================================================
  // 1. SECUENCIAL Y BINARIA (Estado compartido, base 1)
  // =========================================================================
  const SB = { initialized: false, size: 10, digits: 2, data: [], hl: {}, focus: [], msg: null };

  // =========================================================================
  // 2. HASH INTERNA (Almacenamiento disperso en Map, base 1)
  // =========================================================================
  const HASH_DESC = {
    modulo: '<strong>Módulo:</strong> <code>H(k) = (k mod n) + 1</code>.',
    cuadrado: '<strong>Cuadrado:</strong> Eleva <code>k²</code> (BigInt) y extrae dígitos centrales + 1.',
    truncamiento: '<strong>Truncamiento:</strong> Toma dígitos en posiciones impares (1°, 3°, 5°…) + 1.',
    plegamiento: '<strong>Plegamiento:</strong> Divide en grupos de <code>len(n)-1</code>, suma y aplica <code>mod n + 1</code>.'
  };
  const COL_DESC = {
    lineal: '<strong>Prueba Lineal:</strong> Siguiente libre secuencial <code>((H-1)+i) mod n + 1</code>.',
    cuadratica: '<strong>Prueba Cuadrática:</strong> Incremento cuadrático <code>((H-1)+i²) mod n + 1</code>.',
    dobleHash: '<strong>Función Hash Doble:</strong> Reaplica la función hash a <code>posActual + 1</code>.',
    anidados: '<strong>Arreglos Anidados:</strong> Matriz estática <code>n × n</code> (base 1).',
    enlazada: '<strong>Lista Enlazada:</strong> Nodos encadenados dinámicamente por posición.'
  };

  const HASH = {
    initialized: false, size: 10, digits: 3, method: 'modulo', collision: 'lineal',
    table: new Map(), matrix: new Map(), lists: new Map(),
    hl: {}, focus: [], msg: null
  };

  function calcHashInt(key, method, size) {
    const k = keyToNumber(key);
    let base0 = 0;
    if (method === 'modulo') {
      base0 = k % size;
    } else if (method === 'cuadrado') {
      const need = Math.max(1, (size - 1).toString().length);
      const sq = (BigInt(k) * BigInt(k)).toString();
      if (need >= sq.length) base0 = parseInt(sq, 10) % size;
      else {
        const start = Math.floor((sq.length - need) / 2);
        base0 = parseInt(sq.substring(start, start + need) || '0', 10) % size;
      }
    } else if (method === 'truncamiento') {
      const s = k.toString();
      const need = Math.max(1, size.toString().length);
      let odd = '';
      for (let i = 0; i < s.length && odd.length < need; i += 2) odd += s[i];
      base0 = parseInt(odd || '0', 10) % size;
    } else if (method === 'plegamiento') {
      const s = k.toString();
      const grp = Math.max(1, size.toString().length - 1);
      let sum = 0;
      for (let i = 0; i < s.length; i += grp) sum += parseInt(s.substring(i, i + grp), 10) || 0;
      base0 = sum % size;
    }
    return base0 + 1;
  }

  // Reinserta una clave en la tabla de direccionamiento abierto siguiendo la
  // misma secuencia de sondeo que usa la inserción, partiendo de su posición
  // base H(k). Se usa tras un borrado para recolocar el resto del cluster y
  // evitar que queden claves inalcanzables por el hueco dejado.
  function openAddrReinsert(key) {
    const row0 = calcHashInt(key, HASH.method, HASH.size) - 1;
    const col = HASH.collision;
    let pos = row0, att = 0, lim = Math.min(HASH.size, 500);
    while (att < lim && HASH.table.has(pos)) {
      att++;
      if (col === 'lineal') pos = (row0 + att) % HASH.size;
      else if (col === 'cuadratica') pos = (row0 + att * att) % HASH.size;
      else pos = calcHashInt(String(pos + 2), HASH.method, HASH.size) - 1;
    }
    HASH.table.set(pos, key);
    return pos;
  }

  // Coloca una clave en la tabla hash según el método de colisión actual, sin
  // animación. Devuelve true si se insertó, false si ya existía o no cupo.
  // Reproduce las mismas reglas de colocación que hashInsert.
  function hashPlace(key) {
    const h1 = calcHashInt(key, HASH.method, HASH.size), row0 = h1 - 1, col = HASH.collision;
    if (col === 'anidados') {
      for (const mp of HASH.matrix.values()) for (const x of mp.values()) if (x === key) return false;
      const rowMap = HASH.matrix.get(row0) || new Map();
      let cFree = -1;
      for (let c = 0; c < HASH.size; c++) if (!rowMap.has(c)) { cFree = c; break; }
      if (cFree === -1) return false;
      rowMap.set(cFree, key); HASH.matrix.set(row0, rowMap); return true;
    }
    if (col === 'enlazada') {
      const list = HASH.lists.get(row0) || [];
      if (list.includes(key)) return false;
      list.push(key); HASH.lists.set(row0, list); return true;
    }
    for (const x of HASH.table.values()) if (x === key) return false;
    if (HASH.table.size >= HASH.size) return false;
    let pos = row0, att = 0, lim = Math.min(HASH.size, 500);
    while (att < lim && HASH.table.has(pos)) {
      att++;
      if (col === 'lineal') pos = (row0 + att) % HASH.size;
      else if (col === 'cuadratica') pos = (row0 + att * att) % HASH.size;
      else pos = calcHashInt(String(pos + 2), HASH.method, HASH.size) - 1;
    }
    if (HASH.table.has(pos)) return false;
    HASH.table.set(pos, key); return true;
  }

  // Capacidad total de la tabla hash según el método de colisión.
  function hashCapacity() {
    return HASH.collision === 'anidados' ? HASH.size * HASH.size : HASH.collision === 'enlazada' ? HASH.size * 5 : HASH.size;
  }

  // ¿Hay al menos una clave almacenada en cualquiera de las representaciones
  // de la tabla hash? (direccionamiento abierto, arreglos anidados o listas).
  function hashHasData() {
    if (HASH.table.size) return true;
    if (HASH.lists.size) return true;
    for (const mp of HASH.matrix.values()) if (mp.size) return true;
    return false;
  }

  // =========================================================================
  // 3. RESIDUOS (Digital, Tries, Múltiple, Huffman)
  // =========================================================================
  const RES_DESC = {
    digital: '<strong>Árbol Digital:</strong> Letras A–Z en binario de 5 bits (A=1…Z=26). Primera letra es raíz; <code>0 → izq</code>, <code>1 → der</code>.',
    tries: '<strong>Tries (Simple):</strong> Nodos internos vacíos, letras en hojas (5 bits). Colisiones expanden paso a paso hasta divergir.',
    multiple: '<strong>Árbol Múltiple:</strong> Grado <code>m</code> (bits/nivel), <code>2ᵐ</code> hijos por nodo, profundidad <code>⌈5/m⌉</code>.',
    huffman: '<strong>Huffman:</strong> Codificación por frecuencias de una palabra (<code>0 → izq</code>, <code>1 → der</code>).'
  };

  const RES = {
    method: 'digital',
    digital: { root: null, info: '', hl: null, hlColor: null },
    tries: { root: null, info: '', hl: null, hlColor: null },
    multiple: { root: null, degree: 2, initialized: false, info: '', hl: null, hlColor: null },
    huffman: { freqs: {}, word: '', root: null, codes: {}, steps: [], total: 0, hl: null, hlColor: null },
    msg: null
  };

  const letterNum = ch => { const c = (ch || '').toUpperCase(); return c >= 'A' && c <= 'Z' ? c.charCodeAt(0) - 64 : null; };
  const letterBin = (ch, bits = 5) => { const n = letterNum(ch); return n === null ? null : n.toString(2).padStart(bits, '0'); };

  // HTML de comparación bit a bit entre el binario de la clave nueva y el de
  // la clave con la que colisiona. Resalta en verde los bits comunes (prefijo
  // compartido) y en rojo el primer bit que difiere (donde se ramifica).
  function bitCompareHtml(chNew, chOther) {
    const binNew = letterBin(chNew, 5), binOther = letterBin(chOther, 5);
    let div = 0;
    while (div < binNew.length && div < binOther.length && binNew[div] === binOther[div]) div++;
    const divMsg = (div >= binNew.length)
      ? 'Prefijos idénticos en los 5 bits.'
      : `Primer bit distinto en la posición <strong>${div + 1}</strong> → se ramifica aquí (<code>${chNew}</code>→${binNew[div] === '1' ? 'der' : 'izq'}, <code>${chOther}</code>→${binOther[div] === '1' ? 'der' : 'izq'}).`;
    return `<div class="space-y-1">
      <div class="text-[11px] font-semibold text-slate-600 mb-1">Colisión: comparación bit a bit</div>
      <div class="flex items-center gap-2 font-mono"><span class="font-bold text-navy-900 w-28 shrink-0"><code>${chNew}</code> (nueva)</span><span class="inline-flex gap-0.5">${binNew.split('').map((b, i) => `<span class="inline-block w-4 text-center rounded ${i < div ? 'text-emerald-700 bg-emerald-100' : (i === div ? 'text-rose-700 bg-rose-100 font-bold' : 'text-slate-400')}">${b}</span>`).join('')}</span><span class="text-slate-400 text-[10px]">= ${letterNum(chNew)}</span></div>
      <div class="flex items-center gap-2 font-mono"><span class="font-bold text-navy-900 w-28 shrink-0"><code>${chOther}</code> (en árbol)</span><span class="inline-flex gap-0.5">${binOther.split('').map((b, i) => `<span class="inline-block w-4 text-center rounded ${i < div ? 'text-emerald-700 bg-emerald-100' : (i === div ? 'text-rose-700 bg-rose-100 font-bold' : 'text-slate-400')}">${b}</span>`).join('')}</span><span class="text-slate-400 text-[10px]">= ${letterNum(chOther)}</span></div>
      <div class="text-[11px] text-slate-500 pt-0.5">${divMsg}</div>
    </div>`;
  }

  // Digital helpers
  const mkNode = (clave = null) => ({ clave, izq: null, der: null });
  const digExists = (n, ch) => !!n && (n.clave === ch || digExists(n.izq, ch) || digExists(n.der, ch));
  const digMin = n => (n.izq && n.izq.clave !== null) ? digMin(n.izq) : (n.clave !== null ? n : (n.der ? digMin(n.der) : n));
  function digDelete(n, ch) {
    if (!n) return null;
    if (n.clave === ch) {
      if (!n.izq && !n.der) return null;
      if (!n.der) return n.izq;
      if (!n.izq) return n.der;
      const s = digMin(n.der);
      n.clave = s.clave;
      n.der = digDelete(n.der, s.clave);
      return n;
    }
    if (digExists(n.izq, ch)) n.izq = digDelete(n.izq, ch);
    else n.der = digDelete(n.der, ch);
    return n;
  }
  function digPrune(n) {
    if (!n) return null;
    n.izq = digPrune(n.izq);
    n.der = digPrune(n.der);
    return (n.clave === null && !n.izq && !n.der) ? null : n;
  }

  // Tries helpers
  const isLeaf = n => n && !n.izq && !n.der;
  const cloneTree = n => n ? { clave: n.clave, izq: cloneTree(n.izq), der: cloneTree(n.der) } : null;
  const trieExists = (n, ch) => !!n && (isLeaf(n) ? n.clave === ch : trieExists(n.izq, ch) || trieExists(n.der, ch));
  function trieFindCol(n, bin, bi) {
    if (!n) return null;
    if (isLeaf(n) && n.clave !== null) return { other: n.clave, bi };
    if (bi >= bin.length) return null;
    return trieFindCol(n[bin[bi] === '0' ? 'izq' : 'der'], bin, bi + 1);
  }
  function trieInsertSimple(n, ch, bin, bi) {
    if (!n) return mkNode(ch);
    if (bi >= bin.length) return n;
    const d = bin[bi] === '0' ? 'izq' : 'der';
    n[d] = trieInsertSimple(n[d], ch, bin, bi + 1);
    return n;
  }
  function trieRemLeaf(n, ch) {
    if (!n) return null;
    if (isLeaf(n) && n.clave === ch) return null;
    if (n.izq) n.izq = (isLeaf(n.izq) && n.izq.clave === ch) ? null : trieRemLeaf(n.izq, ch);
    if (n.der) n.der = (isLeaf(n.der) && n.der.clave === ch) ? null : trieRemLeaf(n.der, ch);
    return n;
  }
  function trieChain(binO, from, to, otherCh) {
    if (from > to) return mkNode(otherCh);
    const n = mkNode(null);
    const d = binO[from] === '0' ? 'izq' : 'der';
    n[d] = from === to ? mkNode(otherCh) : trieChain(binO, from + 1, to, otherCh);
    return n;
  }
  function trieTwoLeaves(binA, binB, from, div, chA, chB) {
    const n = mkNode(null);
    if (from === div) {
      n[binA[from] === '0' ? 'izq' : 'der'] = mkNode(chA);
      n[binB[from] === '0' ? 'izq' : 'der'] = mkNode(chB);
      return n;
    }
    const d = binA[from] === '0' ? 'izq' : 'der';
    n[d] = trieTwoLeaves(binA, binB, from + 1, div, chA, chB);
    return n;
  }
  function triePlaceSub(root, bin, bi, sub) {
    if (bi === 0) { root.clave = sub.clave; root.izq = sub.izq; root.der = sub.der; return; }
    let cur = root;
    for (let i = 0; i < bi - 1; i++) {
      const d = bin[i] === '0' ? 'izq' : 'der';
      if (!cur[d]) cur[d] = mkNode(null);
      cur = cur[d];
    }
    cur[bin[bi - 1] === '0' ? 'izq' : 'der'] = sub;
  }
  function trieSnapshots(root, ch, bin) {
    const col = trieFindCol(root, bin, 0);
    if (!col) return [trieInsertSimple(cloneTree(root), ch, bin, 0)];
    const binO = letterBin(col.other, 5);
    let div = col.bi;
    while (div < bin.length && div < binO.length && bin[div] === binO[div]) div++;
    const snaps = [];
    for (let lvl = col.bi; lvl <= div; lvl++) {
      const copy = cloneTree(root);
      trieRemLeaf(copy, col.other);
      const sub = lvl < div ? trieChain(binO, col.bi, lvl, col.other) : trieTwoLeaves(bin, binO, col.bi, div, ch, col.other);
      triePlaceSub(copy, bin, col.bi, sub);
      snaps.push(copy);
    }
    return snaps;
  }
  function trieDel(n, ch, bin, bi) {
    if (!n) return null;
    if (isLeaf(n)) return n.clave === ch ? null : n;
    if (bi >= bin.length) return n;
    const d = bin[bi] === '0' ? 'izq' : 'der';
    n[d] = trieDel(n[d], ch, bin, bi + 1);
    return (!n.izq && !n.der) ? null : n;
  }
  function trieCompact(n) {
    if (!n) return null;
    n.izq = trieCompact(n.izq);
    n.der = trieCompact(n.der);
    if (n.clave === null) {
      if (n.izq && !n.der && isLeaf(n.izq)) return n.izq;
      if (!n.izq && n.der && isLeaf(n.der)) return n.der;
      if (!n.izq && !n.der) return null;
    }
    return n;
  }

  // Múltiple helpers
  function buildFullMult(m, used, total = 5) {
    const node = { clave: null, hijos: {} };
    const rem = total - used;
    if (rem <= 0) return node;
    const step = Math.min(m, rem);
    for (let i = 0; i < Math.pow(2, step); i++) {
      const lbl = i.toString(2).padStart(step, '0');
      node.hijos[lbl] = buildFullMult(m, used + step, total);
    }
    return node;
  }
  function bitGroups(bin, m) {
    const out = [];
    for (let i = 0; i < bin.length; i += m) out.push(bin.substring(i, Math.min(i + m, bin.length)));
    return out;
  }

  // D3 converters
  function d3BinTree(n, hideInternal) {
    if (!n) return null;
    const children = [];
    if (n.izq || n.der) {
      children.push(n.izq ? { ...d3BinTree(n.izq, hideInternal), edgeLabel: '0' } : { name: '', orig: null, ph: true, edgeLabel: '0' });
      children.push(n.der ? { ...d3BinTree(n.der, hideInternal), edgeLabel: '1' } : { name: '', orig: null, ph: true, edgeLabel: '1' });
    }
    const name = hideInternal ? (isLeaf(n) && n.clave ? n.clave : '') : (n.clave || '•');
    return { name, orig: n.clave, children: children.length ? children : undefined };
  }
  function d3MultTree(n, m, used = 0) {
    if (!n) return null;
    const rem = 5 - used;
    if (rem <= 0) return { name: n.clave || '', orig: n.clave, children: undefined };
    const step = Math.min(m, rem);
    const children = [];
    for (let i = 0; i < Math.pow(2, step); i++) {
      const lbl = i.toString(2).padStart(step, '0');
      children.push({ ...d3MultTree((n.hijos && n.hijos[lbl]) || { clave: null, hijos: {} }, m, used + step), edgeLabel: lbl });
    }
    return { name: n.clave || '', orig: n.clave, children };
  }
  function d3HuffTree(n, total) {
    if (!n) return null;
    const children = [];
    if (n.izq) children.push({ ...d3HuffTree(n.izq, total), edgeLabel: '0' });
    if (n.der) children.push({ ...d3HuffTree(n.der, total), edgeLabel: '1' });
    return { name: n.esHoja ? n.letra : '', orig: n.letra || null, freq: !n.esHoja ? `${n.frecuencia}/${total}` : null, children: children.length ? children : undefined };
  }

  function renderResiduoD3() {
    const box = document.getElementById('intResD3Box');
    if (!box) return;
    box.innerHTML = '';
    const m = RES.method;
    let data = null;
    if (m === 'digital') data = d3BinTree(RES.digital.root, false);
    else if (m === 'tries') data = d3BinTree(RES.tries.root, true);
    else if (m === 'multiple') data = RES.multiple.initialized ? d3MultTree(RES.multiple.root, RES.multiple.degree) : null;
    else if (m === 'huffman') data = d3HuffTree(RES.huffman.root, RES.huffman.total || 1);

    if (!data) {
      box.innerHTML = '<div class="py-12 text-center text-xs text-slate-400">Árbol vacío. Inserte claves o cree la estructura para visualizar.</div>';
      return;
    }

    const isMult = m === 'multiple';
    const root = d3.hierarchy(data);
    d3.tree().nodeSize([isMult ? (RES.multiple.degree <= 2 ? 46 : 36) : 84, isMult ? 66 : 74])(root);

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    root.descendants().forEach(d => { minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x); minY = Math.min(minY, d.y); maxY = Math.max(maxY, d.y); });

    const pad = 50;
    const w = Math.max(box.clientWidth || 520, maxX - minX + pad * 2);
    const h = Math.max(290, maxY - minY + pad * 2 + 24);
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).style('display', 'block');
    const g = svg.append('g').attr('transform', `translate(${(w - (maxX - minX)) / 2 - minX},${-minY + pad})`);

    g.selectAll('.rl').data(root.links().filter(l => !l.target.data.ph)).enter().append('g').each(function (d) {
      const grp = d3.select(this);
      grp.append('path').attr('d', d3.linkVertical().x(n => n.x).y(n => n.y)).attr('fill', 'none').attr('stroke', '#94A3B8').attr('stroke-width', 1.7);
      if (d.target.data.edgeLabel !== undefined) {
        const mx = (d.source.x + d.target.x) / 2, my = (d.source.y + d.target.y) / 2;
        const lbl = d.target.data.edgeLabel, lw = Math.max(16, lbl.length * 7 + 8);
        grp.append('rect').attr('x', mx - lw / 2).attr('y', my - 8).attr('width', lw).attr('height', 15).attr('rx', 4).attr('fill', '#F8FAFC').attr('stroke', '#CBD5E1');
        grp.append('text').attr('x', mx).attr('y', my + 3).attr('text-anchor', 'middle').attr('font-size', isMult ? '9px' : '10px').attr('font-weight', '700').attr('font-family', 'monospace').attr('fill', '#334155').text(lbl);
      }
    });

    const hl = RES[m].hl, hlColor = RES[m].hlColor;
    // Color de relleno del nodo (se reutiliza para decidir el color del texto).
    const nodeFill = d => (hl && d.data.orig === hl ? (hlColor || '#10B981') : (d.depth === 0 ? '#0F172A' : (d.data.orig ? '#2563EB' : '#94A3B8')));
    // Luminancia relativa del color del nodo → texto oscuro sobre fondos claros,
    // texto blanco sobre fondos oscuros, para que el contenido siempre se lea.
    const textColor = d => {
      const hex = nodeFill(d).replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16), gC = parseInt(hex.substring(2, 4), 16), b = parseInt(hex.substring(4, 6), 16);
      const lum = (0.299 * r + 0.587 * gC + 0.114 * b) / 255;
      return lum > 0.6 ? '#0F172A' : '#FFF';
    };
    const ng = g.selectAll('.rn').data(root.descendants()).enter().append('g').attr('transform', d => `translate(${d.x},${d.y})`);
    ng.append('circle')
      .attr('r', d => d.data.ph ? 0 : (isMult ? (d.depth === 0 ? 15 : 12) : (d.depth === 0 ? 20 : 17)))
      .attr('fill', d => d.data.ph ? 'none' : nodeFill(d))
      .attr('stroke', d => d.data.ph ? 'none' : '#1E293B').attr('stroke-width', d => d.depth === 0 ? 2.4 : 1.5);
    ng.append('text').attr('text-anchor', 'middle').attr('dy', '0.35em').attr('font-size', isMult ? '9.5px' : '11px').attr('font-weight', '700').attr('font-family', 'monospace').attr('fill', d => d.data.ph ? 'none' : textColor(d)).text(d => d.data.ph ? '' : d.data.name);

    if (m === 'huffman') {
      ng.each(function (d) {
        if (!d.data.freq) return;
        d3.select(this).append('text').attr('text-anchor', 'middle').attr('dy', '-25px').attr('font-size', '9.5px').attr('font-weight', '700').attr('font-family', 'monospace').attr('fill', '#334155').text(d.data.freq);
      });
    }
  }

  // =========================================================================
  // 4. API DE ACCIONES (CC2.ModInternas)
  // =========================================================================
  const API = {
    // ---- Secuencial y Binaria ----
    sbMsg(html, type) {
      SB.msg = { html, type };
      const el = document.getElementById('intStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(SB.msg);
    },
    sbCreate() {
      E.cancelAll();
      const size = parseInt(document.getElementById('intSbSize')?.value, 10) || 10;
      const digits = parseInt(document.getElementById('intSbDigits')?.value, 10) || 2;
      if (size < 1 || size > 10000000) return this.sbMsg('Tamaño permitido: 1 a 10,000,000.', 'warning');
      if (digits < 1 || digits > 20) return this.sbMsg('Dígitos permitidos: 1 a 20.', 'warning');
      SB.size = size; SB.digits = digits; SB.data = []; SB.initialized = true; SB.hl = {}; SB.focus = [];
      const m = `Estructura creada: <strong>${size.toLocaleString()}</strong> posiciones (base 1), claves de <strong>${digits}</strong> dígitos.`;
      this.sbMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Crear', m, 'success');
      CC2.App.refreshWorkspace();
    },
    sbInsert() {
      E.cancelAll();
      if (!SB.initialized) return this.sbMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('intSbKey');
      const v = validateNumKey(inp?.value, SB.digits);
      if (!v.ok) return this.sbMsg(v.msg, 'warning');
      if (SB.data.includes(v.key)) return this.sbMsg(`La clave "${v.key}" ya existe.`, 'warning');
      if (SB.data.length >= SB.size) return this.sbMsg(`Estructura llena (${SB.size}/${SB.size}).`, 'danger');
      SB.data.push(v.key); SB.data.sort(cmpAlpha);
      const pos0 = SB.data.indexOf(v.key);
      if (inp) inp.value = '';
      const modKey = CC2.App.getModuleKey();
      E.animating = true;
      // Render inicial (una sola vez) para que la nueva celda aparezca en el DOM.
      SB.focus = []; SB.hl = {}; CC2.App.refreshWorkspace();
      // Animación: recorrido secuencial comparando posición por posición hasta
      // localizar el lugar ordenado donde se ubica la nueva clave (pos0).
      // Se usa patchHighlights para actualizar solo el resaltado, sin re-render
      // total, evitando el parpadeo entre pasos.
      let t = E.delay(120);
      for (let i = 0; i < pos0; i++) {
        E.schedule(() => {
          SB.focus = [i]; SB.hl = { [i]: 'eval' };
          E.addLog(modKey, `Paso ${i + 1}`, `Comparando posición <strong>${i + 1}</strong> (<code>${SB.data[i]}</code>) con <code>${v.key}</code> → continúa.`, 'step');
          E.patchHighlights(SB.hl, SB.focus);
        }, t);
        t += E.delay(300);
      }
      E.schedule(() => {
        SB.focus = [pos0]; SB.hl = { [pos0]: 'insert' };
        const m = `Clave <strong>"${v.key}"</strong> insertada en posición <strong>${pos0 + 1}</strong> (${SB.data.length}/${SB.size.toLocaleString()}).`;
        this.sbMsg(m, 'success'); E.addLog(modKey, 'Insertar', m, 'success');
        E.patchHighlights(SB.hl, SB.focus);
        E.schedule(() => { SB.hl = {}; SB.focus = []; E.animating = false; E.patchHighlights(SB.hl, SB.focus); }, E.delay(700));
      }, t);
    },
    sbRun(mode, isDelete) {
      E.cancelAll();
      if (!SB.initialized) return this.sbMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('intSbKey');
      const v = validateNumKey(inp?.value, SB.digits);
      if (!v.ok) return this.sbMsg(v.msg, 'warning');
      if (!SB.data.length) return this.sbMsg('La estructura está vacía.', 'warning');

      const execute = () => {
        const arr = SB.data.slice().sort(cmpAlpha);
        const key = v.key;
        const steps = [];
        let foundIdx = -1;
        if (mode === 'secuencial') {
          for (let i = 0; i < arr.length; i++) {
            const c = cmpAlpha(arr[i], key);
            steps.push({ idx: i, val: arr[i] });
            if (c === 0) { foundIdx = i; break; }
            if (c > 0) break;
          }
        } else {
          let lo = 0, hi = arr.length - 1;
          while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2);
            const c = cmpAlpha(arr[mid], key);
            steps.push({ idx: mid, lo, hi, val: arr[mid] });
            if (c === 0) { foundIdx = mid; break; }
            if (c < 0) lo = mid + 1; else hi = mid - 1;
          }
        }
        const modKey = CC2.App.getModuleKey();
        E.animating = true;
        E.addLog(modKey, isDelete ? 'Eliminar' : 'Buscar', `${mode} para <code>${key}</code> (${steps.length} paso(s)).`, 'info');
        // Render inicial una sola vez; los pasos usan patchHighlights para
        // actualizar solo el resaltado sin re-render total (evita el parpadeo).
        SB.focus = []; SB.hl = {}; CC2.App.refreshWorkspace();
        let t = E.delay(120);
        steps.forEach((st, idx) => {
          E.schedule(() => {
            SB.focus = [st.idx];
            const hl = {};
            if (mode === 'binaria') {
              for (let k = 0; k < arr.length; k++) if (k < st.lo || k > st.hi) hl[k] = 'discarded';
            }
            hl[st.idx] = 'eval';
            SB.hl = hl;
            E.addLog(modKey, `Paso ${idx + 1}`, `Posición <strong>${st.idx + 1}</strong> (<code>${st.val}</code>) vs <code>${key}</code>.`, 'step');
            E.patchHighlights(SB.hl, SB.focus);
          }, t);
          t += E.delay(mode === 'binaria' ? 500 : 320);
        });
        E.schedule(() => {
          if (foundIdx >= 0) {
            SB.focus = [foundIdx];
            if (isDelete) {
              SB.hl = { [foundIdx]: 'delete' }; E.patchHighlights(SB.hl, SB.focus);
              E.schedule(() => {
                // La eliminación cambia la cantidad de celdas: re-render total.
                SB.data.splice(foundIdx, 1); SB.hl = {}; SB.focus = []; if (inp) inp.value = '';
                const m = `Clave <strong>"${key}"</strong> eliminada de posición <strong>${foundIdx + 1}</strong> (${steps.length} pasos).`;
                this.sbMsg(m, 'success'); E.addLog(modKey, 'Eliminada', m, 'success');
                E.animating = false; CC2.App.refreshWorkspace();
              }, E.delay(460));
            } else {
              SB.hl = { [foundIdx]: 'found' };
              const m = `Clave <strong>"${key}"</strong> encontrada en posición <strong>${foundIdx + 1}</strong> (${steps.length} pasos).`;
              this.sbMsg(m, 'success'); E.addLog(modKey, 'Encontrada', m, 'success');
              E.animating = false; E.patchHighlights(SB.hl, SB.focus);
            }
          } else {
            SB.hl = {}; SB.focus = [];
            const m = `Clave <strong>"${key}"</strong> no encontrada (${steps.length} pasos).`;
            this.sbMsg(m, 'danger'); E.addLog(modKey, 'No encontrada', m, 'danger');
            E.animating = false; E.patchHighlights(SB.hl, SB.focus);
          }
        }, t);
      };

      if (isDelete) L.confirm('Eliminar clave', `¿Desea eliminar la clave "${v.key}"?`, 'Eliminar', true, execute);
      else execute();
    },
    sbFill() {
      E.cancelAll();
      if (!SB.initialized) return this.sbMsg('Primero debe crear la estructura.', 'warning');
      const libres = SB.size - SB.data.length;
      if (libres <= 0) return this.sbMsg('La estructura ya está llena.', 'warning');
      const cuantos = Math.min(libres, randFillCount(SB.size));
      const existentes = new Set(SB.data);
      let añadidas = 0, intentos = 0, tope = cuantos * 40;
      while (añadidas < cuantos && intentos < tope) {
        intentos++;
        const k = randKey(SB.digits);
        if (existentes.has(k)) continue;
        existentes.add(k); SB.data.push(k); añadidas++;
      }
      SB.data.sort(cmpAlpha); SB.hl = {}; SB.focus = [];
      const m = `Relleno automático: <strong>${añadidas}</strong> clave(s) aleatoria(s) insertada(s) (${SB.data.length}/${SB.size.toLocaleString()}).`;
      this.sbMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Llenar', m, 'success');
      CC2.App.refreshWorkspace();
    },
    sbClear() {
      if (!SB.initialized) return this.sbMsg('Primero debe crear la estructura.', 'warning');
      L.confirm('Limpiar estructura', '¿Desea vaciar todas las claves?', 'Limpiar', true, () => {
        E.cancelAll(); SB.data = []; SB.hl = {}; SB.focus = [];
        this.sbMsg('Estructura limpiada.', 'info'); E.addLog(CC2.App.getModuleKey(), 'Limpiar', 'Estructura vaciada.', 'info');
        CC2.App.refreshWorkspace();
      });
    },
    sbSave() {
      if (!SB.initialized) return this.sbMsg('No hay estructura para guardar.', 'warning');
      const payload = { tipo: 'secuencialBinaria', tamano: SB.size, digitos: SB.digits, datos: SB.data };
      L.downloadJson(payload, 'estructura_busqueda.json');
      L.save({ compatGroup: 'sb_interna', name: `Secuencial/Binaria (${SB.data.length}/${SB.size})`, summary: `${SB.digits} dígitos`, payload });
      this.sbMsg('Guardado en JSON y Biblioteca.', 'success');
    },
    sbLoad() {
      L.openLoaderModal(['sb_interna'], (d, src, err) => {
        if (err || !d) return this.sbMsg('Error al cargar archivo.', 'danger');
        if (d.tipo === 'secuencialBinaria') {
          SB.size = Number(d.tamano) || 10; SB.digits = Number(d.digitos) || 2;
          SB.data = Array.isArray(d.datos) ? d.datos.slice().sort(cmpAlpha) : [];
        } else if (Array.isArray(d)) {
          SB.data = d.map(String).sort(cmpAlpha); SB.size = Math.max(SB.size, SB.data.length);
        } else return this.sbMsg('Formato no compatible.', 'danger');
        SB.initialized = true; SB.hl = {}; SB.focus = [];
        this.sbMsg(`Cargado desde <strong>${E.esc(src)}</strong>.`, 'success'); CC2.App.refreshWorkspace();
      });
    },

    // ---- Hash Interna ----
    hashMsg(html, type) {
      HASH.msg = { html, type };
      const el = document.getElementById('intStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(HASH.msg);
    },
    hashCreate() {
      E.cancelAll();
      const size = parseInt(document.getElementById('intHashSize')?.value, 10) || 10;
      const digits = parseInt(document.getElementById('intHashDigits')?.value, 10) || 3;
      if (size < 2 || size > 10000000) return this.hashMsg('Tamaño permitido: 2 a 10,000,000.', 'warning');
      if (digits < 1 || digits > 15) return this.hashMsg('Dígitos permitidos: 1 a 15.', 'warning');
      HASH.size = size; HASH.digits = digits; HASH.table.clear(); HASH.matrix.clear(); HASH.lists.clear();
      HASH.hl = {}; HASH.focus = []; HASH.initialized = true;
      const m = `Tabla Hash creada: <strong>${size.toLocaleString()}</strong> posiciones (base 1), claves de <strong>${digits}</strong> dígitos.`;
      this.hashMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Crear Hash', m, 'success');
      CC2.App.refreshWorkspace();
    },
    hashSetMethod(v) {
      if (hashHasData()) {
        this.hashMsg('No se puede cambiar la función hash con datos ingresados. Limpie la tabla para cambiarla.', 'warning');
        CC2.App.refreshWorkspace();
        return;
      }
      HASH.method = v; CC2.App.refreshWorkspace();
    },
    hashSetCol(v) {
      if (hashHasData()) {
        this.hashMsg('No se puede cambiar la solución de colisiones con datos ingresados. Limpie la tabla para cambiarla.', 'warning');
        CC2.App.refreshWorkspace();
        return;
      }
      HASH.collision = v; HASH.hl = {}; CC2.App.refreshWorkspace();
    },
    hashInsert() {
      E.cancelAll();
      if (!HASH.initialized) return this.hashMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('intHashKey');
      const v = validateNumKey(inp?.value, HASH.digits);
      if (!v.ok) return this.hashMsg(v.msg, 'warning');
      const key = v.key, h1 = calcHashInt(key, HASH.method, HASH.size), row0 = h1 - 1, col = HASH.collision;
      const modKey = CC2.App.getModuleKey();

      if (col === 'anidados') {
        for (const mp of HASH.matrix.values()) for (const x of mp.values()) if (x === key) return this.hashMsg(`La clave "${key}" ya existe.`, 'warning');
        const rowMap = HASH.matrix.get(row0) || new Map();
        let cFree = -1;
        for (let c = 0; c < HASH.size; c++) if (!rowMap.has(c)) { cFree = c; break; }
        if (cFree === -1) return this.hashMsg(`Fila ${h1} llena.`, 'danger');
        if (inp) inp.value = '';
        HASH.focus = [row0]; HASH.hl = { [`r-${row0}`]: 'eval' }; E.animating = true; CC2.App.refreshWorkspace();
        E.schedule(() => {
          rowMap.set(cFree, key); HASH.matrix.set(row0, rowMap); HASH.hl = { [`m-${row0}-${cFree}`]: 'insert' };
          const m = `H(${key}) = <strong>${h1}</strong> → Insertada en <strong>[${h1}][${cFree + 1}]</strong>.`;
          this.hashMsg(m, 'success'); E.addLog(modKey, 'Insertar Hash', m, 'success'); CC2.App.refreshWorkspace();
          E.schedule(() => { HASH.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(700));
        }, E.delay(360));
        return;
      }

      if (col === 'enlazada') {
        const list = HASH.lists.get(row0) || [];
        if (list.includes(key)) return this.hashMsg(`La clave "${key}" ya existe en posición ${h1}.`, 'warning');
        if (inp) inp.value = '';
        HASH.focus = [row0]; E.animating = true;
        let t = 0;
        for (let i = 0; i < list.length; i++) {
          E.schedule(() => { HASH.hl = { [`l-${row0}-${i}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t);
          t += E.delay(300);
        }
        E.schedule(() => {
          list.push(key); HASH.lists.set(row0, list); HASH.hl = { [`l-${row0}-${list.length - 1}`]: 'insert' };
          const m = `H(${key}) = <strong>${h1}</strong> → Posición <strong>${h1}</strong>, nodo <strong>${list.length}</strong>.`;
          this.hashMsg(m, 'success'); E.addLog(modKey, 'Insertar Hash', m, 'success'); CC2.App.refreshWorkspace();
          E.schedule(() => { HASH.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(700));
        }, t);
        return;
      }

      for (const x of HASH.table.values()) if (x === key) return this.hashMsg(`La clave "${key}" ya existe.`, 'warning');
      if (HASH.table.size >= HASH.size) return this.hashMsg('Tabla llena.', 'danger');
      const path = [];
      let pos = row0, att = 0, lim = Math.min(HASH.size, 500);
      while (att < lim) {
        path.push(pos);
        if (!HASH.table.has(pos)) break;
        att++;
        if (col === 'lineal') pos = (row0 + att) % HASH.size;
        else if (col === 'cuadratica') pos = (row0 + att * att) % HASH.size;
        else pos = calcHashInt(String(pos + 2), HASH.method, HASH.size) - 1;
      }
      if (HASH.table.has(pos)) return this.hashMsg('No se halló posición libre en el ciclo de sondeo.', 'danger');
      if (inp) inp.value = '';
      E.animating = true;
      let t = 0;
      path.forEach((p, idx) => {
        E.schedule(() => {
          HASH.focus = [p];
          HASH.hl = { [`r-${p}`]: idx < path.length - 1 ? 'collision' : 'eval' };
          if (idx < path.length - 1) E.addLog(modKey, 'Colisión', `Posición ${p + 1} ocupada → siguiente (${col}).`, 'warning');
          CC2.App.refreshWorkspace();
        }, t);
        t += E.delay(320);
      });
      E.schedule(() => {
        HASH.table.set(pos, key); HASH.focus = [pos]; HASH.hl = { [`r-${pos}`]: 'insert' };
        const m = `H(${key}) = <strong>${h1}</strong> → Insertada en posición <strong>${pos + 1}</strong>${att ? ` (${att} colisión/es)` : ''}.`;
        this.hashMsg(m, 'success'); E.addLog(modKey, 'Insertar Hash', m, 'success'); CC2.App.refreshWorkspace();
        E.schedule(() => { HASH.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(700));
      }, t);
    },
    hashRun(isDelete) {
      E.cancelAll();
      if (!HASH.initialized) return this.hashMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('intHashKey');
      const v = validateNumKey(inp?.value, HASH.digits);
      if (!v.ok) return this.hashMsg(v.msg, 'warning');
      const key = v.key, h1 = calcHashInt(key, HASH.method, HASH.size), row0 = h1 - 1, col = HASH.collision;
      const modKey = CC2.App.getModuleKey();

      const execute = () => {
        E.animating = true;
        if (col === 'anidados') {
          const rMap = HASH.matrix.get(row0) || new Map();
          const cols = Array.from(rMap.keys()).sort((a, b) => a - b);
          const scan = []; let fCol = -1;
          for (const c of cols) { scan.push(c); if (rMap.get(c) === key) { fCol = c; break; } }
          HASH.focus = [row0];
          let t = 0;
          scan.forEach(c => { E.schedule(() => { HASH.hl = { [`m-${row0}-${c}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t); t += E.delay(300); });
          E.schedule(() => {
            if (fCol >= 0) {
              if (isDelete) {
                HASH.hl = { [`m-${row0}-${fCol}`]: 'delete' }; CC2.App.refreshWorkspace();
                E.schedule(() => {
                  rMap.delete(fCol); if (!rMap.size) HASH.matrix.delete(row0); HASH.hl = {}; if (inp) inp.value = '';
                  const m = `Clave <strong>"${key}"</strong> eliminada de [${h1}][${fCol + 1}].`;
                  this.hashMsg(m, 'success'); E.addLog(modKey, 'Eliminar Hash', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
                }, E.delay(450));
              } else {
                HASH.hl = { [`m-${row0}-${fCol}`]: 'found' };
                const m = `Clave <strong>"${key}"</strong> encontrada en [${h1}][${fCol + 1}] (${scan.length} pasos).`;
                this.hashMsg(m, 'success'); E.addLog(modKey, 'Buscar Hash', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }
            } else {
              HASH.hl = {}; const m = `Clave <strong>"${key}"</strong> no encontrada.`;
              this.hashMsg(m, 'danger'); E.addLog(modKey, 'No encontrada', m, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
            }
          }, t);
          return;
        }
        if (col === 'enlazada') {
          const list = HASH.lists.get(row0) || [];
          const fPos = list.indexOf(key);
          const scanLen = fPos >= 0 ? fPos + 1 : list.length;
          HASH.focus = [row0];
          let t = 0;
          for (let i = 0; i < scanLen; i++) { E.schedule(() => { HASH.hl = { [`l-${row0}-${i}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t); t += E.delay(300); }
          E.schedule(() => {
            if (fPos >= 0) {
              if (isDelete) {
                HASH.hl = { [`l-${row0}-${fPos}`]: 'delete' }; CC2.App.refreshWorkspace();
                E.schedule(() => {
                  list.splice(fPos, 1); if (!list.length) HASH.lists.delete(row0); HASH.hl = {}; if (inp) inp.value = '';
                  const m = `Clave <strong>"${key}"</strong> eliminada de pos. ${h1}, nodo ${fPos + 1}.`;
                  this.hashMsg(m, 'success'); E.addLog(modKey, 'Eliminar Hash', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
                }, E.delay(450));
              } else {
                HASH.hl = { [`l-${row0}-${fPos}`]: 'found' };
                const m = `Clave <strong>"${key}"</strong> encontrada en pos. ${h1}, nodo ${fPos + 1} (${scanLen} pasos).`;
                this.hashMsg(m, 'success'); E.addLog(modKey, 'Buscar Hash', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }
            } else {
              HASH.hl = {}; const m = `Clave <strong>"${key}"</strong> no encontrada.`;
              this.hashMsg(m, 'danger'); E.addLog(modKey, 'No encontrada', m, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
            }
          }, t);
          return;
        }
        const path = [];
        let pos = row0, att = 0, fPos = -1, lim = Math.min(HASH.size, 500);
        while (att < lim && HASH.table.has(pos)) {
          path.push(pos);
          if (HASH.table.get(pos) === key) { fPos = pos; break; }
          att++;
          if (col === 'lineal') pos = (row0 + att) % HASH.size;
          else if (col === 'cuadratica') pos = (row0 + att * att) % HASH.size;
          else pos = calcHashInt(String(pos + 2), HASH.method, HASH.size) - 1;
        }
        let t = 0;
        path.forEach(p => { E.schedule(() => { HASH.focus = [p]; HASH.hl = { [`r-${p}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t); t += E.delay(320); });
        E.schedule(() => {
          if (fPos >= 0) {
            HASH.focus = [fPos];
            if (isDelete) {
              HASH.hl = { [`r-${fPos}`]: 'delete' }; CC2.App.refreshWorkspace();
              E.schedule(() => {
                HASH.table.delete(fPos);
                // Reorganizar las cadenas de sondeo: al borrar se deja un hueco
                // que haría inalcanzables a las claves insertadas después por
                // colisión. Reinsertamos el resto de claves (todas menos la
                // borrada) para reconstruir las secuencias de sondeo sin huecos.
                // Se reinsertan ordenadas por posición hash base y, a igualdad,
                // por su posición actual (que refleja el orden de llegada), de
                // modo que cada cadena se reconstruye de forma determinista.
                const survivors = Array.from(HASH.table.entries())
                  .map(([slot, k]) => ({ slot, k, base: calcHashInt(k, HASH.method, HASH.size) - 1 }))
                  .sort((a, b) => a.base !== b.base ? a.base - b.base : a.slot - b.slot);
                HASH.table.clear();
                survivors.forEach(s => openAddrReinsert(s.k));
                HASH.hl = {}; if (inp) inp.value = '';
                const m = `Clave <strong>"${key}"</strong> eliminada de posición <strong>${fPos + 1}</strong>. Cadenas de sondeo reorganizadas.`;
                this.hashMsg(m, 'success'); E.addLog(modKey, 'Eliminar Hash', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }, E.delay(450));
            } else {
              HASH.hl = { [`r-${fPos}`]: 'found' };
              const m = `Clave <strong>"${key}"</strong> encontrada en posición <strong>${fPos + 1}</strong> (${path.length} pasos).`;
              this.hashMsg(m, 'success'); E.addLog(modKey, 'Buscar Hash', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
            }
          } else {
            HASH.hl = {}; const m = `Clave <strong>"${key}"</strong> no encontrada (${path.length} pasos).`;
            this.hashMsg(m, 'danger'); E.addLog(modKey, 'No encontrada', m, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
          }
        }, t);
      };

      if (isDelete) L.confirm('Eliminar clave', `¿Desea eliminar "${key}" de la tabla Hash?`, 'Eliminar', true, execute);
      else execute();
    },
    hashFill() {
      E.cancelAll();
      if (!HASH.initialized) return this.hashMsg('Primero debe crear la estructura.', 'warning');
      const ocupados = HASH.table.size + Array.from(HASH.lists.values()).reduce((s, a) => s + a.length, 0) + Array.from(HASH.matrix.values()).reduce((s, mp) => s + mp.size, 0);
      const libres = hashCapacity() - ocupados;
      if (libres <= 0) return this.hashMsg('La tabla ya está llena.', 'warning');
      const cuantos = Math.min(libres, randFillCount(HASH.size));
      let añadidas = 0, intentos = 0, tope = cuantos * 60;
      while (añadidas < cuantos && intentos < tope) {
        intentos++;
        if (hashPlace(randKey(HASH.digits))) añadidas++;
      }
      HASH.hl = {}; HASH.focus = [];
      const m = `Relleno automático: <strong>${añadidas}</strong> clave(s) aleatoria(s) insertada(s) con <em>${HASH.method} / ${HASH.collision}</em>.`;
      this.hashMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Llenar Hash', m, 'success');
      CC2.App.refreshWorkspace();
    },
    hashClear() {
      if (!HASH.initialized) return this.hashMsg('Primero debe crear la estructura.', 'warning');
      L.confirm('Limpiar tabla Hash', '¿Desea vaciar todos los registros?', 'Limpiar', true, () => {
        E.cancelAll(); HASH.table.clear(); HASH.matrix.clear(); HASH.lists.clear(); HASH.hl = {}; HASH.focus = [];
        this.hashMsg('Tabla Hash limpiada.', 'info'); CC2.App.refreshWorkspace();
      });
    },
    hashSave() {
      if (!HASH.initialized) return this.hashMsg('No hay estructura para guardar.', 'warning');
      const payload = {
        tipo: HASH.collision === 'anidados' ? 'anidados' : (HASH.collision === 'enlazada' ? 'enlazada' : 'simple'),
        tamano: HASH.size, metodoHash: HASH.method, colision: HASH.collision, tamanoClaves: HASH.digits,
        entriesTable: Array.from(HASH.table.entries()),
        entriesLists: Array.from(HASH.lists.entries()),
        entriesMatrix: Array.from(HASH.matrix.entries()).map(([r, m]) => [r, Array.from(m.entries())])
      };
      L.downloadJson(payload, 'estructura_hash.json');
      L.save({ compatGroup: 'hash_interna', name: `Hash (${HASH.method}/${HASH.collision})`, summary: `n=${HASH.size}`, payload });
      this.hashMsg('Guardado en JSON y Biblioteca.', 'success');
    },
    hashLoad() {
      L.openLoaderModal(['hash_interna'], (d, src, err) => {
        if (err || !d) return this.hashMsg('Error al cargar JSON.', 'danger');
        HASH.size = Number(d.tamano) || 10; HASH.method = d.metodoHash || 'modulo'; HASH.digits = Number(d.tamanoClaves) || 3;
        HASH.table.clear(); HASH.lists.clear(); HASH.matrix.clear();
        if (Array.isArray(d.entriesTable)) d.entriesTable.forEach(([k, v]) => HASH.table.set(k, v));
        if (Array.isArray(d.entriesLists)) d.entriesLists.forEach(([k, v]) => HASH.lists.set(k, v));
        if (Array.isArray(d.entriesMatrix)) d.entriesMatrix.forEach(([r, a]) => HASH.matrix.set(r, new Map(a)));
        if (d.tipo === 'simple' && Array.isArray(d.datos)) d.datos.forEach((v, i) => { if (v !== null) HASH.table.set(i, v); });
        if (d.tipo === 'enlazada' && Array.isArray(d.datos)) d.datos.forEach((a, i) => { if (a && a.length) HASH.lists.set(i, a); });
        if (d.tipo === 'anidados' && Array.isArray(d.datos)) d.datos.forEach((row, r) => {
          const mp = new Map(); (row || []).forEach((val, c) => { if (val !== null) mp.set(c, val); }); if (mp.size) HASH.matrix.set(r, mp);
        });
        HASH.collision = d.tipo === 'anidados' ? 'anidados' : (d.tipo === 'enlazada' ? 'enlazada' : (d.colision || 'lineal'));
        HASH.initialized = true; HASH.hl = {}; HASH.focus = [];
        this.hashMsg(`Cargado desde <strong>${E.esc(src)}</strong>.`, 'success'); CC2.App.refreshWorkspace();
      });
    },

    // ---- Residuos ----
    resSetMethod(m) { E.cancelAll(); RES.method = m; RES.msg = null; CC2.App.refreshWorkspace(); },
    resMsg(html, type) {
      RES.msg = { html, type };
      const el = document.getElementById('intStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(RES.msg);
    },
    resCreateMultiple() {
      E.cancelAll();
      const deg = parseInt(document.getElementById('intResDeg')?.value, 10);
      if (!deg || deg < 1 || deg > 5) return this.resMsg('El grado (m) debe estar entre 1 y 5.', 'warning');
      RES.multiple = { root: buildFullMult(deg, 0, 5), degree: deg, initialized: true, info: '', hl: null, hlColor: null };
      const msg = `Árbol múltiple creado: grado <strong>m = ${deg}</strong> (${Math.pow(2, deg)} hijos/nodo, ${Math.ceil(5 / deg)} niveles).`;
      this.resMsg(msg, 'success'); E.addLog(CC2.App.getModuleKey(), 'Crear Múltiple', msg, 'success');
      CC2.App.refreshWorkspace();
    },
    resInsert() {
      E.cancelAll();
      const m = RES.method, modKey = CC2.App.getModuleKey();
      const inp = document.getElementById('intResInput');

      if (m === 'huffman') {
        const word = (inp?.value || '').trim().toUpperCase();
        if (!word || !/^[A-Z]+$/.test(word)) return this.resMsg('Ingrese una palabra válida (solo letras A–Z).', 'warning');
        const freqs = {}, order = [];
        for (const ch of word) { if (!freqs[ch]) { freqs[ch] = 0; order.push(ch); } freqs[ch]++; }
        if (order.length < 2) return this.resMsg('Se necesitan al menos 2 letras distintas.', 'warning');
        if (inp) inp.value = '';
        let q = order.map((l, idx) => ({ letra: l, frecuencia: freqs[l], izq: null, der: null, esHoja: true, orden: idx, etiqueta: l }));
        let nextOrd = order.length;
        const sortQ = () => q.sort((a, b) => a.frecuencia !== b.frecuencia ? a.frecuencia - b.frecuencia : a.orden - b.orden);
        const steps = [];
        sortQ(); steps.push(q.map(n => ({ etiqueta: n.etiqueta, frecuencia: n.frecuencia })));
        while (q.length > 1) {
          sortQ();
          const izq = q.shift(), der = q.shift();
          q.push({ letra: null, frecuencia: izq.frecuencia + der.frecuencia, izq, der, esHoja: false, orden: nextOrd++, etiqueta: `(${izq.etiqueta}+${der.etiqueta})` });
          sortQ(); steps.push(q.map(n => ({ etiqueta: n.etiqueta, frecuencia: n.frecuencia })));
        }
        const codes = {};
        const gen = (n, c) => { if (!n) return; if (n.esHoja) { codes[n.letra] = c || '0'; return; } gen(n.izq, c + '0'); gen(n.der, c + '1'); };
        gen(q[0], '');
        RES.huffman = { freqs, word, root: q[0], codes, steps, total: word.length, hl: null, hlColor: null };
        const msg = `Huffman construido para <strong>"${word}"</strong> (${order.length} letras, ${word.length} chars).`;
        this.resMsg(msg, 'success'); E.addLog(modKey, 'Huffman', msg, 'success'); CC2.App.refreshWorkspace();
        return;
      }

      const ch = (inp?.value || '').trim().toUpperCase();
      if (!ch || !/^[A-Z]$/.test(ch)) return this.resMsg('Ingrese una sola letra (A–Z).', 'warning');
      const num = letterNum(ch), bin = letterBin(ch, 5);

      if (m === 'digital') {
        if (digExists(RES.digital.root, ch)) return this.resMsg(`"${ch}" ya existe.`, 'warning');
        if (inp) inp.value = '';
        RES.digital.info = `<strong>${ch}</strong> = ${num} = <code>${bin}</code>`;
        if (!RES.digital.root) {
          RES.digital.root = mkNode(ch); RES.digital.hl = ch; RES.digital.hlColor = '#10B981';
          this.resMsg(`<strong>"${ch}"</strong> (${bin}) insertada como raíz.`, 'success');
          E.addLog(modKey, 'Insertar Digital', `"${ch}" insertada como raíz.`, 'success'); CC2.App.refreshWorkspace();
          return;
        }
        let cur = RES.digital.root, bi = 0; const path = [];
        let collideWith = null;
        while (bi < bin.length) {
          path.push(cur.clave);
          if (cur.clave && cur.clave !== ch) collideWith = cur.clave;
          const dir = bin[bi] === '1' ? 'der' : 'izq';
          if (!cur[dir]) { cur[dir] = mkNode(ch); break; }
          cur = cur[dir]; bi++;
        }
        if (collideWith) RES.digital.info += `<div class="mt-2 pt-2 border-t border-slate-100">${bitCompareHtml(ch, collideWith)}</div>`;
        E.animating = true; let t = 0;
        path.forEach(k => { E.schedule(() => { RES.digital.hl = k; RES.digital.hlColor = '#F59E0B'; renderResiduoD3(); }, t); t += E.delay(320); });
        E.schedule(() => {
          RES.digital.hl = ch; RES.digital.hlColor = '#10B981';
          const msg = `<strong>"${ch}"</strong> (${bin}) insertada.`;
          this.resMsg(msg, 'success'); E.addLog(modKey, 'Insertar Digital', msg, 'success'); CC2.App.refreshWorkspace();
          E.schedule(() => { RES.digital.hl = null; E.animating = false; renderResiduoD3(); }, E.delay(800));
        }, t);
      } else if (m === 'tries') {
        if (RES.tries.root && trieExists(RES.tries.root, ch)) return this.resMsg(`"${ch}" ya existe.`, 'warning');
        if (inp) inp.value = '';
        RES.tries.info = `<strong>${ch}</strong> = ${num} = <code>${bin}</code>`;
        if (!RES.tries.root) {
          RES.tries.root = mkNode(ch); RES.tries.hl = ch; RES.tries.hlColor = '#10B981';
          this.resMsg(`<strong>"${ch}"</strong> (${bin}) insertada como hoja única.`, 'success'); CC2.App.refreshWorkspace();
          return;
        }
        const colInfo = trieFindCol(RES.tries.root, bin, 0);
        if (colInfo && colInfo.other && colInfo.other !== ch) {
          RES.tries.info += `<div class="mt-2 pt-2 border-t border-slate-100">${bitCompareHtml(ch, colInfo.other)}</div>`;
        }
        const snaps = trieSnapshots(RES.tries.root, ch, bin);
        E.animating = true; let t = 0;
        snaps.forEach((snap, idx) => {
          E.schedule(() => { RES.tries.root = snap; RES.tries.hl = idx === snaps.length - 1 ? ch : null; RES.tries.hlColor = '#10B981'; renderResiduoD3(); }, t);
          t += E.delay(460);
        });
        E.schedule(() => {
          const msg = `<strong>"${ch}"</strong> (${bin}) insertada en Trie (${snaps.length} paso(s)).`;
          this.resMsg(msg, 'success'); E.addLog(modKey, 'Insertar Trie', msg, 'success'); E.animating = false; CC2.App.refreshWorkspace();
        }, t);
      } else if (m === 'multiple') {
        if (!RES.multiple.initialized) return this.resMsg('Primero cree el árbol múltiple.', 'warning');
        const grps = bitGroups(bin, RES.multiple.degree);
        let cur = RES.multiple.root;
        for (const g of grps) { if (!cur.hijos[g]) cur.hijos[g] = { clave: null, hijos: {} }; cur = cur.hijos[g]; }
        if (cur.clave) return this.resMsg(`"${ch}" ya existe.`, 'warning');
        cur.clave = ch; if (inp) inp.value = '';
        RES.multiple.info = `<strong>${ch}</strong> = ${num} = <code>${bin}</code> · Grupos: <code>${grps.join(' | ')}</code>`;
        RES.multiple.hl = ch; RES.multiple.hlColor = '#10B981';
        const msg = `<strong>"${ch}"</strong> insertada en ruta <code>${grps.join(' → ')}</code>.`;
        this.resMsg(msg, 'success'); E.addLog(modKey, 'Insertar Múltiple', msg, 'success'); CC2.App.refreshWorkspace();
      }
    },
    resRun(isDelete) {
      E.cancelAll();
      const m = RES.method, modKey = CC2.App.getModuleKey();
      const inp = document.getElementById(m === 'huffman' ? 'intResHuffKey' : 'intResInput');
      const ch = (inp?.value || '').trim().toUpperCase();
      if (!ch || !/^[A-Z]$/.test(ch)) return this.resMsg('Ingrese una sola letra (A–Z).', 'warning');

      if (m === 'huffman') {
        if (!RES.huffman.root) return this.resMsg('Primero construya el árbol de Huffman.', 'warning');
        const code = RES.huffman.codes[ch];
        if (!code) return this.resMsg(`Letra "${ch}" no encontrada.`, 'danger');
        RES.huffman.hl = ch; RES.huffman.hlColor = '#10B981';
        const msg = `Letra <strong>"${ch}"</strong> · Código: <code>${code}</code> · Frec: ${RES.huffman.freqs[ch]}/${RES.huffman.total}.`;
        this.resMsg(msg, 'success'); E.addLog(modKey, 'Buscar Huffman', msg, 'success'); renderResiduoD3();
        return;
      }

      const bin = letterBin(ch, 5);
      const execute = () => {
        if (m === 'digital') {
          if (!RES.digital.root) return this.resMsg('Árbol vacío.', 'warning');
          const visited = [RES.digital.root];
          let cur = RES.digital.root, bi = 0, found = cur.clave === ch;
          while (!found && cur && bi < bin.length) {
            cur = cur[bin[bi] === '1' ? 'der' : 'izq'];
            if (cur) { visited.push(cur); if (cur.clave === ch) found = true; }
            bi++;
          }
          E.animating = true; let t = 0;
          visited.forEach(n => { E.schedule(() => { RES.digital.hl = n.clave; RES.digital.hlColor = '#F59E0B'; renderResiduoD3(); }, t); t += E.delay(360); });
          E.schedule(() => {
            if (found) {
              if (isDelete) {
                RES.digital.hl = ch; RES.digital.hlColor = '#EF4444'; renderResiduoD3();
                E.schedule(() => {
                  RES.digital.root = digPrune(digDelete(RES.digital.root, ch)); RES.digital.hl = null;
                  const msg = `Letra <strong>"${ch}"</strong> eliminada.`;
                  this.resMsg(msg, 'success'); E.addLog(modKey, 'Eliminar Digital', msg, 'success'); E.animating = false; CC2.App.refreshWorkspace();
                }, E.delay(440));
              } else {
                RES.digital.hl = ch; RES.digital.hlColor = '#10B981'; renderResiduoD3();
                const msg = `Letra <strong>"${ch}"</strong> (${bin}) encontrada.`;
                this.resMsg(msg, 'success'); E.addLog(modKey, 'Buscar Digital', msg, 'success'); E.animating = false;
              }
            } else {
              RES.digital.hl = null; renderResiduoD3();
              this.resMsg(`Letra <strong>"${ch}"</strong> no encontrada.`, 'danger'); E.animating = false;
            }
          }, t);
        } else if (m === 'tries') {
          if (!RES.tries.root) return this.resMsg('Trie vacío.', 'warning');
          if (!trieExists(RES.tries.root, ch)) return this.resMsg(`Letra "${ch}" no encontrada.`, 'danger');
          if (isDelete) {
            RES.tries.hl = ch; RES.tries.hlColor = '#EF4444'; renderResiduoD3();
            E.schedule(() => {
              RES.tries.root = trieCompact(trieDel(RES.tries.root, ch, bin, 0)); RES.tries.hl = null;
              const msg = `Letra <strong>"${ch}"</strong> eliminada y trie compactado.`;
              this.resMsg(msg, 'success'); E.addLog(modKey, 'Eliminar Trie', msg, 'success'); CC2.App.refreshWorkspace();
            }, E.delay(460));
          } else {
            RES.tries.hl = ch; RES.tries.hlColor = '#10B981'; renderResiduoD3();
            this.resMsg(`Letra <strong>"${ch}"</strong> (${bin}) encontrada.`, 'success');
          }
        } else if (m === 'multiple') {
          if (!RES.multiple.initialized) return this.resMsg('Primero cree el árbol múltiple.', 'warning');
          const grps = bitGroups(bin, RES.multiple.degree);
          let cur = RES.multiple.root;
          for (const g of grps) { if (!cur || !cur.hijos[g]) { cur = null; break; } cur = cur.hijos[g]; }
          if (!cur || cur.clave !== ch) return this.resMsg(`Letra "${ch}" no encontrada.`, 'danger');
          if (isDelete) {
            RES.multiple.hl = ch; RES.multiple.hlColor = '#EF4444'; renderResiduoD3();
            E.schedule(() => {
              cur.clave = null; RES.multiple.hl = null;
              this.resMsg(`Letra <strong>"${ch}"</strong> eliminada.`, 'success'); CC2.App.refreshWorkspace();
            }, E.delay(440));
          } else {
            RES.multiple.hl = ch; RES.multiple.hlColor = '#10B981'; renderResiduoD3();
            this.resMsg(`Letra <strong>"${ch}"</strong> encontrada en ruta <code>${grps.join(' → ')}</code>.`, 'success');
          }
        }
      };

      if (isDelete) L.confirm('Eliminar letra', `¿Desea eliminar "${ch}" del árbol?`, 'Eliminar', true, execute);
      else execute();
    },
    resClear() {
      L.confirm('Limpiar árbol', '¿Desea vaciar este árbol de residuos?', 'Limpiar', true, () => {
        E.cancelAll();
        const m = RES.method;
        if (m === 'digital') RES.digital = { root: null, info: '', hl: null, hlColor: null };
        else if (m === 'tries') RES.tries = { root: null, info: '', hl: null, hlColor: null };
        else if (m === 'multiple') RES.multiple.root = RES.multiple.initialized ? buildFullMult(RES.multiple.degree, 0, 5) : null;
        else RES.huffman = { freqs: {}, word: '', root: null, codes: {}, steps: [], total: 0, hl: null, hlColor: null };
        this.resMsg('Árbol limpiado.', 'info'); CC2.App.refreshWorkspace();
      });
    },
    resSave() {
      const m = RES.method;
      const payload = m === 'huffman'
        ? { tipo: 'huffman', letras: RES.huffman.freqs, codigos: RES.huffman.codes, palabraOriginal: RES.huffman.word }
        : { tipo: m, grado: RES.multiple.degree, arbol: RES[m].root };
      L.downloadJson(payload, `arbol_${m}.json`);
      L.save({ compatGroup: `residuos_${m}`, name: `Residuos (${m})`, summary: m === 'huffman' ? (RES.huffman.word || 'Huffman') : `Árbol ${m}`, payload });
      this.resMsg('Guardado en JSON y Biblioteca.', 'success');
    },
    resLoad() {
      const m = RES.method;
      L.openLoaderModal([`residuos_${m}`], (d, src, err) => {
        if (err || !d) return this.resMsg('Error al cargar JSON.', 'danger');
        if (m === 'huffman' && d.palabraOriginal) {
          const inp = document.getElementById('intResInput');
          if (inp) inp.value = d.palabraOriginal;
          this.resInsert(); return;
        }
        if (m === 'multiple' && d.grado) { RES.multiple.degree = d.grado; RES.multiple.initialized = true; }
        RES[m].root = d.arbol || null;
        this.resMsg(`Cargado desde <strong>${E.esc(src)}</strong>.`, 'success'); CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModInternas = API;

  // =========================================================================
  // 5. VISTAS Y REGISTRO DEL MÓDULO
  // =========================================================================
  function renderSbViz(mode) {
    if (!SB.initialized) return '<div class="py-12 text-center text-xs text-slate-400">Configure los parámetros y presione <strong>Crear estructura</strong>.</div>';
    const sorted = SB.data.slice().sort(cmpAlpha);
    const idxs = E.compactIndices(SB.size, 18, [...SB.focus, ...Object.keys(SB.hl).map(Number), Math.max(0, sorted.length - 1)]);
    const cls = i => SB.hl[i] ? `sim-${SB.hl[i]}` : (sorted[i] !== undefined ? 'bg-white border-slate-200' : 'bg-slate-50/70 border-slate-200/70 text-slate-400');

    // Secuencial y Binaria comparten la misma visualización de tarjetas.
    const body = `<div class="flex flex-wrap gap-2 justify-center">
          ${idxs.map(i => i === -1
            ? '<div class="w-14 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center font-mono text-slate-400">•••</div>'
            : `<div data-sim-cell="${i}" class="min-w-[64px] px-2.5 py-2 rounded-xl border text-center transition-all ${cls(i)}">
                 <div class="text-[10px] font-mono font-bold text-slate-400 mb-1">${i + 1}</div>
                 <div class="font-mono text-sm font-bold">${sorted[i] !== undefined ? E.esc(sorted[i]) : '—'}</div>
               </div>`).join('')}
        </div>`;

    return `${body}<div class="mt-4 text-center font-mono text-[11px] text-slate-500">Elementos: <strong>${SB.data.length}</strong> / ${SB.size.toLocaleString()} · Índices base 1</div>`;
  }

  function renderHashViz() {
    if (!HASH.initialized) return '<div class="py-12 text-center text-xs text-slate-400">Configure tamaño y dígitos y presione <strong>Crear estructura</strong>.</div>';
    const col = HASH.collision;
    const active = col === 'anidados' ? Array.from(HASH.matrix.keys()) : col === 'enlazada' ? Array.from(HASH.lists.keys()) : Array.from(HASH.table.keys());
    const rows = E.compactIndices(HASH.size, 16, [...active, ...HASH.focus]);

    if (col === 'anidados') {
      const cols = E.compactIndices(HASH.size, 10);
      return `<div class="overflow-x-auto bg-white rounded-xl border border-slate-200 p-2"><table class="cc2-matrix-table">
        <thead><tr><th></th>${cols.map(c => c === -1 ? '<th>•••</th>' : `<th>${c + 1}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(r => r === -1
          ? `<tr><th>•••</th>${cols.map(() => '<td class="text-slate-300">⋮</td>').join('')}</tr>`
          : `<tr><th class="${HASH.hl[`r-${r}`] ? 'mat-pivot' : ''}">${r + 1}</th>${cols.map(c => {
            if (c === -1) return '<td class="text-slate-300">•••</td>';
            const val = HASH.matrix.get(r)?.get(c), h = HASH.hl[`m-${r}-${c}`];
            return `<td class="${h ? `sim-${h}` : (val ? 'font-bold text-navy-900 bg-blue-50/40' : 'text-slate-300')}">${val ? E.esc(val) : '·'}</td>`;
          }).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    if (col === 'enlazada') {
      return `<div class="space-y-1.5 overflow-x-auto">${rows.map(r => {
        if (r === -1) return '<div class="py-1 pl-10 font-mono text-sm tracking-widest text-slate-400">•••</div>';
        const list = HASH.lists.get(r) || [];
        return `<div class="flex items-center gap-2">
          <div class="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border min-w-[140px] ${HASH.hl[`l-${r}-0`] ? `sim-${HASH.hl[`l-${r}-0`]}` : 'bg-white border-slate-200'}">
            <span class="w-7 h-6 rounded-lg bg-navy-900 text-white font-mono text-[10px] font-bold flex items-center justify-center">${r + 1}</span>
            <span class="font-mono text-xs font-bold">${list[0] ? E.esc(list[0]) : '<span class="text-slate-300 font-normal">vacío</span>'}</span>
          </div>
          ${list.slice(1).map((val, i) => `<span class="text-blue-500 font-bold">→</span><span class="px-3 py-1.5 rounded-xl border font-mono text-xs font-bold ${HASH.hl[`l-${r}-${i + 1}`] ? `sim-${HASH.hl[`l-${r}-${i + 1}`]}` : 'bg-blue-50 border-blue-200 text-navy-900'}">${E.esc(val)}</span>`).join('')}
        </div>`;
      }).join('')}</div>`;
    }
    return `<div class="max-w-md mx-auto space-y-1.5">${rows.map(r => {
      if (r === -1) return '<div class="py-1 text-center font-mono text-sm tracking-widest text-slate-400">•••</div>';
      const val = HASH.table.get(r), h = HASH.hl[`r-${r}`];
      return `<div class="flex items-center justify-between px-3 py-2 rounded-xl border transition-all ${h ? `sim-${h}` : (val ? 'bg-white border-slate-200' : 'bg-slate-50/70 border-slate-200/70')}">
        <span class="w-8 h-7 rounded-lg bg-navy-900 text-white font-mono text-[11px] font-bold flex items-center justify-center">${r + 1}</span>
        <span class="font-mono text-sm font-bold">${val ? E.esc(val) : '<span class="text-slate-300 font-normal">vacío</span>'}</span>
      </div>`;
    }).join('')}<div class="pt-2 text-center font-mono text-[11px] text-slate-500">Tamaño: ${HASH.size.toLocaleString()} · Ocupados: ${HASH.table.size} · Base 1</div></div>`;
  }

  function renderResiduosViz() {
    const m = RES.method;
    let extra = '';
    if (m === 'huffman' && Object.keys(RES.huffman.codes).length) {
      const codeRows = Object.entries(RES.huffman.codes)
        .sort((a, b) => a[1].length - b[1].length || RES.huffman.freqs[b[0]] - RES.huffman.freqs[a[0]])
        .map(([l, c]) => `<tr><td class="font-bold">${l}</td><td>${RES.huffman.freqs[l]}/${RES.huffman.total}</td><td><code>${c}</code></td><td>${c.length}</td></tr>`).join('');
      const procHtml = RES.huffman.steps.map((step, i) => `
        <div class="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div class="px-2.5 py-1 bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600">${i === 0 ? 'Inicial (ordenadas)' : `Paso ${i}`}</div>
          <table class="cc2-matrix-table"><tbody>${[...step].reverse().map(it => `<tr><td class="font-bold">${E.esc(it.etiqueta)}</td><td>${it.frecuencia}/${RES.huffman.total}</td></tr>`).join('')}</tbody></table>
        </div>`).join('');
      extra = `
        <div class="mt-4 bg-white rounded-xl border border-slate-200 p-3 overflow-x-auto">
          <div class="text-xs font-display font-bold text-navy-900 mb-2">Códigos Huffman generados</div>
          <table class="cc2-matrix-table"><thead><tr><th>Letra</th><th>Frecuencia</th><th>Binario</th><th>Long.</th></tr></thead><tbody>${codeRows}</tbody></table>
        </div>
        <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${procHtml}</div>`;
    }
    return `
      ${RES[m].info ? `<div class="mb-3 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs">${RES[m].info}</div>` : ''}
      <div id="intResD3Box" class="bg-white rounded-xl border border-slate-200 p-2 overflow-x-auto min-h-[300px]"></div>
      ${extra}`;
  }

  CC2.registerModule('busquedas', 'internas', {
    renderWorkspace(branch, category, subtopic) {
      const modKey = CC2.App.getModuleKey();
      const sid = subtopic.id;
      let controls = '', viz = '', msg = null;

      if (sid === 'secuencial' || sid === 'binaria') {
        msg = SB.msg; viz = renderSbViz(sid);
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">${subtopic.title}</h3><p class="text-[11px] text-slate-400">Estructura estática ordenada compartida (base 1)</p></div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="grid grid-cols-2 gap-2">
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Tamaño</label><input id="intSbSize" type="number" min="1" max="10000000" value="${SB.size}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Dígitos clave</label><input id="intSbDigits" type="number" min="1" max="20" value="${SB.digits}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              </div>
              <button onclick="CC2.ModInternas.sbCreate()" class="px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear estructura</button>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <label class="text-[11px] font-semibold text-slate-600 block">Clave numérica (${SB.digits} dígitos)</label>
              <input id="intSbKey" type="text" placeholder="Ej: ${'1'.padStart(SB.digits, '0')}" onkeydown="if(event.key==='Enter') CC2.ModInternas.sbInsert()" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModInternas.sbInsert()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Insertar</button>
                <button onclick="CC2.ModInternas.sbRun('${sid}', false)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
                <button onclick="CC2.ModInternas.sbRun('${sid}', true)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
                <button onclick="CC2.ModInternas.sbFill()" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Llenar</button>
                <button onclick="CC2.ModInternas.sbClear()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModInternas.sbSave()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModInternas.sbLoad()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
      } else if (sid === 'hash') {
        msg = HASH.msg; viz = renderHashViz();
        const hashLocked = hashHasData();
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Búsquedas Hash</h3><p class="text-[11px] text-slate-400">4 funciones hash · 5 soluciones de colisiones (base 1)</p></div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="grid grid-cols-2 gap-2">
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Tamaño</label><input id="intHashSize" type="number" min="2" max="10000000" value="${HASH.size}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Dígitos clave</label><input id="intHashDigits" type="number" min="1" max="15" value="${HASH.digits}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              </div>
              <button onclick="CC2.ModInternas.hashCreate()" class="px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear estructura</button>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Función Hash</label>
                <select onchange="CC2.ModInternas.hashSetMethod(this.value)" ${hashLocked ? 'disabled' : ''} class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold ${hashLocked ? 'opacity-60 cursor-not-allowed' : ''}">
                  ${[['modulo','Módulo'],['cuadrado','Cuadrado'],['truncamiento','Truncamiento'],['plegamiento','Plegamiento']].map(([k,t]) => `<option value="${k}" ${HASH.method===k?'selected':''}>${t}</option>`).join('')}
                </select>
              </div>
              <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Solución de Colisiones</label>
                <select onchange="CC2.ModInternas.hashSetCol(this.value)" ${hashLocked ? 'disabled' : ''} class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold ${hashLocked ? 'opacity-60 cursor-not-allowed' : ''}">
                  ${[['lineal','Prueba Lineal'],['cuadratica','Prueba Cuadrática'],['dobleHash','Función Hash Doble'],['anidados','Arreglos Anidados'],['enlazada','Lista Enlazada']].map(([k,t]) => `<option value="${k}" ${HASH.collision===k?'selected':''}>${t}</option>`).join('')}
                </select>
              </div>
              ${hashLocked ? '<div class="text-[11px] text-amber-600 font-semibold leading-relaxed">🔒 Hay datos ingresados. Limpie la tabla para cambiar la función hash o la solución de colisiones.</div>' : ''}
              <div class="text-[11px] text-slate-500 leading-relaxed pt-1">${HASH_DESC[HASH.method]}<br>${COL_DESC[HASH.collision]}</div>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <input id="intHashKey" type="text" placeholder="Clave numérica (${HASH.digits} dígitos)" onkeydown="if(event.key==='Enter') CC2.ModInternas.hashInsert()" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModInternas.hashInsert()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Insertar</button>
                <button onclick="CC2.ModInternas.hashRun(false)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
                <button onclick="CC2.ModInternas.hashRun(true)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
                <button onclick="CC2.ModInternas.hashFill()" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Llenar</button>
                <button onclick="CC2.ModInternas.hashClear()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModInternas.hashSave()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModInternas.hashLoad()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
      } else {
        msg = RES.msg; viz = renderResiduosViz();
        const m = RES.method;
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Búsquedas por Residuos</h3><p class="text-[11px] text-slate-400">Digital, Tries, Árbol Múltiple y Huffman</p></div>
            <div class="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <label class="text-[11px] font-semibold text-slate-600 block">Método</label>
              <select onchange="CC2.ModInternas.resSetMethod(this.value)" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
                ${[['digital','Árbol Digital'],['tries','Tries (Simple)'],['multiple','Árbol Múltiple'],['huffman','Huffman']].map(([k,t]) => `<option value="${k}" ${m===k?'selected':''}>${t}</option>`).join('')}
              </select>
              <div class="text-[11px] text-slate-500 leading-relaxed pt-1">${RES_DESC[m]}</div>
            </div>
            ${m === 'multiple' ? `
              <div class="flex items-end gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div class="flex-1"><label class="text-[11px] font-semibold text-slate-600 block mb-1">Grado (m: 1–5)</label><input id="intResDeg" type="number" min="1" max="5" value="${RES.multiple.degree}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
                <button onclick="CC2.ModInternas.resCreateMultiple()" class="px-3.5 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear árbol</button>
              </div>` : ''}
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <label class="text-[11px] font-semibold text-slate-600 block">${m === 'huffman' ? 'Palabra (A–Z)' : 'Letra (A–Z)'}</label>
              <input id="intResInput" type="text" ${m === 'huffman' ? 'placeholder="Ej: PROGRAMACION"' : 'maxlength="1" placeholder="Ej: A"'} oninput="this.value=this.value.toUpperCase()" onkeydown="if(event.key==='Enter') CC2.ModInternas.resInsert()" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono uppercase"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModInternas.resInsert()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">${m === 'huffman' ? 'Construir' : 'Insertar'}</button>
                ${m !== 'huffman' ? `
                  <button onclick="CC2.ModInternas.resRun(false)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
                  <button onclick="CC2.ModInternas.resRun(true)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>` : ''}
                <button onclick="CC2.ModInternas.resClear()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
              ${m === 'huffman' ? `
                <div class="pt-2 border-t border-slate-200 flex items-center gap-2">
                  <input id="intResHuffKey" type="text" maxlength="1" placeholder="Letra a buscar" oninput="this.value=this.value.toUpperCase()" class="w-32 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono uppercase"/>
                  <button onclick="CC2.ModInternas.resRun(false)" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar código</button>
                </div>` : ''}
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModInternas.resSave()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModInternas.resLoad()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
      }

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'intStatusBanner', msg)}
          </div>
        </main>`;
    },
    afterRender(subtopicId) {
      if (subtopicId === 'residuos') renderResiduoD3();
    }
  });
})(window.CC2);
