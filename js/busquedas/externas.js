/**
 * js/busquedas/externas.js
 * Búsquedas Externas:
 * - Secuencial y Binaria por Bloques (compartida, ⌊√n⌋ reg/bloque, base 1)
 * - Hash Externa por Bloques (5 funciones incl. Conversión de Base; Encadenamiento y Overflow; base 1)
 * - Búsquedas Dinámicas (cubetas base 0, registros base 1, Total/Parcial, barras D.O. ≥75% / <112%)
 */
(function (CC2) {
  const E = CC2.Engine;
  const L = CC2.Library;

  const cmpAlpha = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  // Clave numérica aleatoria de exactamente `digits` dígitos.
  function randKey(digits) {
    const d = Math.max(1, digits);
    let s = d > 1 ? String(1 + Math.floor(Math.random() * 9)) : String(Math.floor(Math.random() * 10));
    for (let i = 1; i < d; i++) s += String(Math.floor(Math.random() * 10));
    return s;
  }
  // Cantidad objetivo de relleno: ~60% de la capacidad, acotada a 50.
  function randFillCount(capacidad) {
    return Math.max(1, Math.min(Math.ceil(capacidad * 0.6), 50));
  }
  function validateNumKey(val, exactDigits) {
    const s = String(val || '').trim();
    if (!s || !/^[0-9]+$/.test(s)) return { ok: false, msg: 'Ingrese una clave numérica válida.' };
    if (s.length !== exactDigits) return { ok: false, msg: `La clave debe tener exactamente ${exactDigits} dígito(s).` };
    return { ok: true, key: s };
  }

  // =========================================================================
  // 1. SECUENCIAL Y BINARIA POR BLOQUES (Base 1, estado compartido)
  // =========================================================================
  const SBX = { initialized: false, maxCount: 27, blockSize: 5, numBlocks: 6, digits: 3, data: [], hl: {}, focusBlocks: [], msg: null };

  // =========================================================================
  // 2. HASH EXTERNA POR BLOQUES (Base 1, dispersa en Map)
  // =========================================================================
  const HXE = {
    initialized: false, size: 27, blockSize: 5, numBlocks: 6, digits: 3,
    method: 'modulo', baseConv: 7, collision: 'enlazada',
    table: new Map(), lists: new Map(),
    overflowSize: 3, overflow: [], overflowOrigins: [],
    hl: {}, focusBlocks: [], msg: null
  };

  function calcHashExt(key, method, size, base) {
    const k = parseInt(key, 10) || 0;
    let b0 = 0;
    if (method === 'modulo') b0 = k % size;
    else if (method === 'cuadrado') {
      const need = Math.max(1, (size - 1).toString().length);
      const sq = (BigInt(k) * BigInt(k)).toString();
      b0 = need >= sq.length ? parseInt(sq, 10) % size : parseInt(sq.substring(Math.floor((sq.length - need) / 2), Math.floor((sq.length - need) / 2) + need) || '0', 10) % size;
    } else if (method === 'truncamiento') {
      const s = k.toString(), need = Math.max(1, size.toString().length);
      let odd = ''; for (let i = 0; i < s.length && odd.length < need; i += 2) odd += s[i];
      b0 = parseInt(odd || '0', 10) % size;
    } else if (method === 'plegamiento') {
      const s = k.toString(), grp = Math.max(1, size.toString().length - 1);
      let sum = 0; for (let i = 0; i < s.length; i += grp) sum += parseInt(s.substring(i, i + grp), 10) || 0;
      b0 = sum % size;
    } else if (method === 'conversionBase') {
      const s = k.toString(), n = s.length;
      let acc = 0; for (let i = 0; i < n; i++) acc += parseInt(s[i], 10) * Math.pow(base || 7, n - 1 - i);
      b0 = acc % size;
    }
    return b0 + 1; // Base 1
  }

  // Coloca una clave en la Hash Externa según el método de colisión actual,
  // sin animación. Devuelve true si se insertó, false si ya existía o no cupo.
  // Reproduce las reglas de colocación de hxeInsert.
  function hxePlace(key) {
    const h1 = calcHashExt(key, HXE.method, HXE.size, HXE.baseConv), row0 = h1 - 1;
    if (HXE.collision === 'enlazada') {
      for (const arr of HXE.lists.values()) if (arr.includes(key)) return false;
      const list = HXE.lists.get(row0) || [];
      list.push(key); HXE.lists.set(row0, list); return true;
    }
    for (const x of HXE.table.values()) if (x === key) return false;
    if (HXE.overflow.includes(key)) return false;
    if (!HXE.table.has(row0)) { HXE.table.set(row0, key); return true; }
    const oPos = HXE.overflow.indexOf(null);
    if (oPos === -1) return false;
    HXE.overflow[oPos] = key; HXE.overflowOrigins[oPos] = row0; return true;
  }
  // Capacidad total aproximada de la Hash Externa según el método.
  function hxeCapacity() {
    return HXE.collision === 'enlazada' ? HXE.size * 5 : HXE.size + HXE.overflowSize;
  }

  // ¿Hay al menos una clave almacenada en la Hash Externa (tabla principal,
  // listas de encadenamiento o área de desbordamiento)?
  function hxeHasData() {
    if (HXE.table.size) return true;
    for (const arr of HXE.lists.values()) if (arr && arr.length) return true;
    if (Array.isArray(HXE.overflow) && HXE.overflow.some(x => x !== null)) return true;
    return false;
  }

  // =========================================================================
  // 3. BÚSQUEDAS DINÁMICAS (Cubetas base 0, Registros base 1)
  // =========================================================================
  const DIN = {
    initialized: false, cubetas: 2, cubetasOrig: 2, registros: 3, digits: 3, modo: 'total',
    umbralExp: 75, umbralRed: 112,
    matriz: [], colisiones: [], ordenInsert: [],
    parcialExp: { fase: 0, base: 0 }, parcialRed: { fase: 0, base: 0 },
    hlCol: -1, hlCell: {}, focusCols: [], msg: null
  };

  function dinBuild(cubetas, registros, preserveOrder) {
    DIN.cubetas = cubetas; DIN.registros = registros;
    DIN.matriz = Array.from({ length: cubetas }, () => new Array(registros).fill(null));
    DIN.colisiones = Array.from({ length: cubetas }, () => []);
    if (!preserveOrder) DIN.ordenInsert = [];
  }
  function dinInsertOne(clave) {
    const col = parseInt(clave, 10) % DIN.cubetas;
    for (let r = 0; r < DIN.registros; r++) {
      if (DIN.matriz[col][r] === null) { DIN.matriz[col][r] = clave; return { col, row: r, colision: false }; }
    }
    DIN.colisiones[col].push(clave);
    return { col, row: -1, colision: true, colIdx: DIN.colisiones[col].length - 1 };
  }
  function dinDO() {
    let occ = 0;
    for (let c = 0; c < DIN.cubetas; c++) {
      for (let r = 0; r < DIN.registros; r++) if (DIN.matriz[c][r] !== null) occ++;
      occ += DIN.colisiones[c].length;
    }
    const total = DIN.cubetas * DIN.registros;
    return { occ, total, porcExp: occ / total, porcRed: occ / DIN.cubetas };
  }
  // ¿Hay al menos una clave insertada en la estructura dinámica?
  function dinHasData() {
    return Array.isArray(DIN.ordenInsert) && DIN.ordenInsert.length > 0;
  }
  function dinInferBaseExp(actual) {
    for (let base = 2; base <= actual; base += 2) if (base + Math.floor(base / 2) === actual) return base;
    return 0;
  }
  function dinNextExp() {
    if (DIN.modo === 'total') return DIN.cubetas * 2;
    if (DIN.parcialExp.fase === 0) { DIN.parcialExp = { fase: 1, base: DIN.cubetas }; return DIN.cubetas + Math.floor(DIN.cubetas / 2); }
    const target = DIN.parcialExp.base * 2;
    DIN.parcialExp = { fase: 0, base: 0 };
    return target;
  }
  function dinNextRed() {
    if (DIN.modo === 'total') return Math.floor(DIN.cubetas / 2);
    if (DIN.parcialRed.fase === 1) {
      const target = Math.max(2, Math.floor(DIN.parcialRed.base / 2));
      DIN.parcialRed = { fase: 0, base: 0 };
      return target;
    }
    const inferred = dinInferBaseExp(DIN.cubetas);
    if (inferred > 0) { DIN.parcialRed = { fase: 0, base: 0 }; return inferred; }
    DIN.parcialRed = { fase: 1, base: DIN.cubetas };
    return Math.max(2, DIN.cubetas - Math.ceil(DIN.cubetas / 4));
  }

  // =========================================================================
  // 4. API PÚBLICA (CC2.ModExternas)
  // =========================================================================
  const API = {
    // ---- Bloques Secuencial / Binaria ----
    sbxMsg(html, type) {
      SBX.msg = { html, type };
      const el = document.getElementById('extStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(SBX.msg);
    },
    sbxCreate() {
      E.cancelAll();
      const maxC = parseInt(document.getElementById('extSbxMax')?.value, 10) || 27;
      const dig = parseInt(document.getElementById('extSbxDig')?.value, 10) || 3;
      if (maxC < 4 || maxC > 1000000) return this.sbxMsg('Cantidad permitida: 4 a 1,000,000.', 'warning');
      if (dig < 1 || dig > 20) return this.sbxMsg('Dígitos permitidos: 1 a 20.', 'warning');
      SBX.maxCount = maxC; SBX.blockSize = Math.max(1, Math.floor(Math.sqrt(maxC)));
      SBX.numBlocks = Math.ceil(maxC / SBX.blockSize); SBX.digits = dig;
      SBX.data = []; SBX.initialized = true; SBX.hl = {}; SBX.focusBlocks = [];
      const m = `Estructura creada: <strong>${SBX.numBlocks.toLocaleString()}</strong> bloques × <strong>${SBX.blockSize}</strong> reg/bloque (base 1).`;
      this.sbxMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Crear Bloques', m, 'success');
      CC2.App.refreshWorkspace();
    },
    sbxInsert() {
      E.cancelAll();
      if (!SBX.initialized) return this.sbxMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('extSbxKey');
      const v = validateNumKey(inp?.value, SBX.digits);
      if (!v.ok) return this.sbxMsg(v.msg, 'warning');
      if (SBX.data.includes(v.key)) return this.sbxMsg(`La clave "${v.key}" ya existe.`, 'warning');
      if (SBX.data.length >= SBX.maxCount) return this.sbxMsg('Estructura llena.', 'danger');
      SBX.data.push(v.key); SBX.data.sort(cmpAlpha);
      const gIdx = SBX.data.indexOf(v.key), bIdx = Math.floor(gIdx / SBX.blockSize);
      if (inp) inp.value = '';
      SBX.focusBlocks = [bIdx]; SBX.hl = { [gIdx]: 'eval' }; E.animating = true; CC2.App.refreshWorkspace();
      E.schedule(() => {
        SBX.hl = { [gIdx]: 'insert' };
        const m = `Clave <strong>"${v.key}"</strong> insertada en <strong>Bloque ${bIdx + 1}</strong>, posición <strong>${gIdx + 1}</strong>.`;
        this.sbxMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Insertar', m, 'success'); CC2.App.refreshWorkspace();
        E.schedule(() => { SBX.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(700));
      }, E.delay(340));
    },
    sbxRun(mode, isDelete) {
      E.cancelAll();
      if (!SBX.initialized) return this.sbxMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('extSbxKey');
      const v = validateNumKey(inp?.value, SBX.digits);
      if (!v.ok) return this.sbxMsg(v.msg, 'warning');
      if (!SBX.data.length) return this.sbxMsg('La estructura está vacía.', 'warning');

      const execute = () => {
        const datos = SBX.data.slice().sort(cmpAlpha);
        const key = v.key;
        const fase1 = [], fase2 = [];
        let foundIdx = -1;

        if (mode === 'secuencial') {
          for (let b = 0; b < SBX.numBlocks; b++) {
            const ini = b * SBX.blockSize;
            if (ini >= datos.length) break;
            const fin = Math.min(ini + SBX.blockSize, datos.length) - 1;
            fase1.push(fin);
            if (cmpAlpha(key, datos[fin]) <= 0) {
              for (let i = ini; i <= fin; i++) {
                fase2.push(i);
                const c = cmpAlpha(datos[i], key);
                if (c === 0) { foundIdx = i; break; }
                if (c > 0) break;
              }
              break;
            }
          }
        } else {
          let bLo = 0, bHi = SBX.numBlocks - 1, candBlock = -1;
          while (bLo <= bHi) {
            const bMid = bLo + Math.floor((bHi - bLo) / 2);
            const idxU = Math.min((bMid + 1) * SBX.blockSize, datos.length) - 1;
            if (idxU < 0) { bHi = bMid - 1; continue; }
            fase1.push(idxU);
            const c = cmpAlpha(key, datos[idxU]);
            if (c === 0) { foundIdx = idxU; break; }
            if (c < 0) { candBlock = bMid; bHi = bMid - 1; } else bLo = bMid + 1;
          }
          if (foundIdx === -1 && candBlock !== -1) {
            let lo = candBlock * SBX.blockSize, hi = Math.min(lo + SBX.blockSize, datos.length) - 1;
            while (lo <= hi) {
              const mid = lo + Math.floor((hi - lo) / 2);
              fase2.push(mid);
              const c = cmpAlpha(datos[mid], key);
              if (c === 0) { foundIdx = mid; break; }
              if (c < 0) lo = mid + 1; else hi = mid - 1;
            }
          }
        }

        const modKey = CC2.App.getModuleKey();
        const totalPasos = fase1.length + fase2.length;
        E.animating = true;
        let t = 0;
        fase1.forEach((gIdx, i) => {
          E.schedule(() => {
            const b = Math.floor(gIdx / SBX.blockSize);
            SBX.focusBlocks = [b]; SBX.hl = { [gIdx]: 'pivot' };
            E.addLog(modKey, `Fase 1 (${i + 1})`, `Comparando máximo de Bloque ${b + 1} (pos. ${gIdx + 1}: <code>${datos[gIdx]}</code>).`, 'step');
            CC2.App.refreshWorkspace();
          }, t);
          t += E.delay(380);
        });
        fase2.forEach((gIdx, i) => {
          E.schedule(() => {
            const b = Math.floor(gIdx / SBX.blockSize);
            SBX.focusBlocks = [b]; SBX.hl = { [gIdx]: 'eval' };
            E.addLog(modKey, `Fase 2 (${i + 1})`, `Evaluando Bloque ${b + 1}, pos. ${gIdx + 1} (<code>${datos[gIdx]}</code>).`, 'step');
            CC2.App.refreshWorkspace();
          }, t);
          t += E.delay(360);
        });
        E.schedule(() => {
          if (foundIdx >= 0) {
            const b = Math.floor(foundIdx / SBX.blockSize);
            SBX.focusBlocks = [b];
            if (isDelete) {
              SBX.hl = { [foundIdx]: 'delete' }; CC2.App.refreshWorkspace();
              E.schedule(() => {
                SBX.data.splice(foundIdx, 1); SBX.hl = {}; if (inp) inp.value = '';
                const m = `Clave <strong>"${key}"</strong> eliminada del Bloque ${b + 1} (${totalPasos} pasos).`;
                this.sbxMsg(m, 'success'); E.addLog(modKey, 'Eliminada', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }, E.delay(460));
            } else {
              SBX.hl = { [foundIdx]: 'found' };
              const m = `Clave <strong>"${key}"</strong> encontrada en Bloque ${b + 1}, pos. ${foundIdx + 1} (${totalPasos} pasos).`;
              this.sbxMsg(m, 'success'); E.addLog(modKey, 'Encontrada', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
            }
          } else {
            SBX.hl = {}; const m = `Clave <strong>"${key}"</strong> no encontrada (${totalPasos} pasos).`;
            this.sbxMsg(m, 'danger'); E.addLog(modKey, 'No encontrada', m, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
          }
        }, t);
      };

      if (isDelete) L.confirm('Eliminar clave', `¿Desea eliminar la clave "${v.key}"?`, 'Eliminar', true, execute);
      else execute();
    },
    sbxFill() {
      E.cancelAll();
      if (!SBX.initialized) return this.sbxMsg('Primero debe crear la estructura.', 'warning');
      const libres = SBX.maxCount - SBX.data.length;
      if (libres <= 0) return this.sbxMsg('La estructura ya está llena.', 'warning');
      const cuantos = Math.min(libres, randFillCount(SBX.maxCount));
      const existentes = new Set(SBX.data);
      let añadidas = 0, intentos = 0, tope = cuantos * 40;
      while (añadidas < cuantos && intentos < tope) {
        intentos++;
        const k = randKey(SBX.digits);
        if (existentes.has(k)) continue;
        existentes.add(k); SBX.data.push(k); añadidas++;
      }
      SBX.data.sort(cmpAlpha); SBX.hl = {}; SBX.focusBlocks = [];
      const m = `Relleno automático: <strong>${añadidas}</strong> clave(s) aleatoria(s) insertada(s) (${SBX.data.length}/${SBX.maxCount.toLocaleString()}).`;
      this.sbxMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Llenar', m, 'success');
      CC2.App.refreshWorkspace();
    },
    sbxClear() {
      L.confirm('Limpiar bloques', '¿Desea vaciar todos los bloques?', 'Limpiar', true, () => {
        E.cancelAll(); SBX.data = []; SBX.hl = {}; SBX.focusBlocks = [];
        this.sbxMsg('Estructura limpiada.', 'info'); CC2.App.refreshWorkspace();
      });
    },
    sbxSave() {
      if (!SBX.initialized) return this.sbxMsg('No hay estructura para guardar.', 'warning');
      const payload = { tipo: 'bloques_sb_externa', cantidadMax: SBX.maxCount, tamanoBloque: SBX.blockSize, cantidadBloques: SBX.numBlocks, digitosClave: SBX.digits, datos: SBX.data };
      L.downloadJson(payload, 'bloques_secuencial_binaria_externa.json');
      L.save({ compatGroup: 'sb_externa', name: `Bloques Ext (${SBX.data.length}/${SBX.maxCount})`, summary: `${SBX.numBlocks}×${SBX.blockSize}`, payload });
      this.sbxMsg('Guardado en JSON y Biblioteca.', 'success');
    },
    sbxLoad() {
      L.openLoaderModal(['sb_externa'], (d, src, err) => {
        if (err || !d) return this.sbxMsg('Error al cargar JSON.', 'danger');
        SBX.maxCount = Number(d.cantidadMax) || 27;
        SBX.blockSize = d.tamanoBloque || Math.max(1, Math.floor(Math.sqrt(SBX.maxCount)));
        SBX.numBlocks = d.cantidadBloques || Math.ceil(SBX.maxCount / SBX.blockSize);
        SBX.digits = d.digitosClave || 3;
        SBX.data = (d.datos || []).slice().sort(cmpAlpha);
        SBX.initialized = true; SBX.hl = {}; SBX.focusBlocks = [];
        this.sbxMsg(`Cargado desde <strong>${E.esc(src)}</strong>.`, 'success'); CC2.App.refreshWorkspace();
      });
    },

    // ---- Hash Externa por Bloques ----
    hxeMsg(html, type) {
      HXE.msg = { html, type };
      const el = document.getElementById('extStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(HXE.msg);
    },
    hxeCreate() {
      E.cancelAll();
      const size = parseInt(document.getElementById('extHxeSize')?.value, 10) || 27;
      const dig = parseInt(document.getElementById('extHxeDig')?.value, 10) || 3;
      if (size < 5 || size > 1000000) return this.hxeMsg('Tamaño permitido: 5 a 1,000,000.', 'warning');
      HXE.size = size; HXE.digits = dig;
      HXE.blockSize = Math.max(1, Math.floor(Math.sqrt(size)));
      HXE.numBlocks = Math.ceil(size / HXE.blockSize);
      HXE.table.clear(); HXE.lists.clear();
      HXE.overflowSize = Math.max(1, Math.min(500, Math.ceil(size * 0.10)));
      HXE.overflow = new Array(HXE.overflowSize).fill(null);
      HXE.overflowOrigins = new Array(HXE.overflowSize).fill(null);
      HXE.initialized = true; HXE.hl = {}; HXE.focusBlocks = [];
      const m = `Hash Externa creada: <strong>${HXE.numBlocks}</strong> bloques × <strong>${HXE.blockSize}</strong> (Overflow: ${HXE.overflowSize}).`;
      this.hxeMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Crear Hash Ext', m, 'success');
      CC2.App.refreshWorkspace();
    },
    hxeSetMethod(v) {
      if (hxeHasData()) { this.hxeMsg('No se puede cambiar la función hash con datos ingresados. Limpie la estructura para cambiarla.', 'warning'); CC2.App.refreshWorkspace(); return; }
      HXE.method = v; CC2.App.refreshWorkspace();
    },
    hxeSetBase(v) {
      if (hxeHasData()) { this.hxeMsg('No se puede cambiar la base de conversión con datos ingresados. Limpie la estructura para cambiarla.', 'warning'); CC2.App.refreshWorkspace(); return; }
      HXE.baseConv = Math.max(2, Math.min(36, parseInt(v, 10) || 7));
    },
    hxeSetCol(v) {
      if (hxeHasData()) { this.hxeMsg('No se puede cambiar la solución de colisiones con datos ingresados. Limpie la estructura para cambiarla.', 'warning'); CC2.App.refreshWorkspace(); return; }
      HXE.collision = v; HXE.hl = {}; CC2.App.refreshWorkspace();
    },
    hxeInsert() {
      E.cancelAll();
      if (!HXE.initialized) return this.hxeMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('extHxeKey');
      const v = validateNumKey(inp?.value, HXE.digits);
      if (!v.ok) return this.hxeMsg(v.msg, 'warning');
      const key = v.key, h1 = calcHashExt(key, HXE.method, HXE.size, HXE.baseConv), row0 = h1 - 1, bIdx = Math.floor(row0 / HXE.blockSize);
      const modKey = CC2.App.getModuleKey();

      if (HXE.collision === 'enlazada') {
        for (const arr of HXE.lists.values()) if (arr.includes(key)) return this.hxeMsg(`La clave "${key}" ya existe.`, 'warning');
        const list = HXE.lists.get(row0) || [];
        if (inp) inp.value = '';
        HXE.focusBlocks = [bIdx]; HXE.hl = { [`c-${row0}`]: 'eval' }; E.animating = true; CC2.App.refreshWorkspace();
        E.schedule(() => {
          list.push(key); HXE.lists.set(row0, list); HXE.hl = { [`c-${row0}-${list.length - 1}`]: 'insert' };
          const m = `H(${key}) = <strong>${h1}</strong> → Bloque ${bIdx + 1}, pos. ${h1}, nivel ${list.length}.`;
          this.hxeMsg(m, 'success'); E.addLog(modKey, 'Insertar Hash Ext', m, 'success'); CC2.App.refreshWorkspace();
          E.schedule(() => { HXE.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(700));
        }, E.delay(340));
        return;
      }

      // Overflow
      for (const x of HXE.table.values()) if (x === key) return this.hxeMsg(`La clave "${key}" ya existe.`, 'warning');
      if (HXE.overflow.includes(key)) return this.hxeMsg(`La clave "${key}" ya existe en desbordamiento.`, 'warning');
      if (inp) inp.value = '';
      HXE.focusBlocks = [bIdx]; E.animating = true;

      if (!HXE.table.has(row0)) {
        HXE.hl = { [`c-${row0}`]: 'eval' }; CC2.App.refreshWorkspace();
        E.schedule(() => {
          HXE.table.set(row0, key); HXE.hl = { [`c-${row0}`]: 'insert' };
          const m = `H(${key}) = <strong>${h1}</strong> → Insertada en Bloque ${bIdx + 1}, pos. ${h1}.`;
          this.hxeMsg(m, 'success'); E.addLog(modKey, 'Insertar Hash Ext', m, 'success'); CC2.App.refreshWorkspace();
          E.schedule(() => { HXE.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(700));
        }, E.delay(340));
      } else {
        const oPos = HXE.overflow.indexOf(null);
        if (oPos === -1) { E.animating = false; return this.hxeMsg('Área de desbordamiento llena.', 'danger'); }
        HXE.hl = { [`c-${row0}`]: 'collision' }; CC2.App.refreshWorkspace();
        E.schedule(() => {
          HXE.overflow[oPos] = key; HXE.overflowOrigins[oPos] = row0;
          HXE.hl = { [`o-${oPos}`]: 'insert' };
          const m = `Colisión en pos. <strong>${h1}</strong> → Almacenada en Overflow pos. <strong>${oPos + 1}</strong>.`;
          this.hxeMsg(m, 'warning'); E.addLog(modKey, 'Overflow', m, 'warning'); CC2.App.refreshWorkspace();
          E.schedule(() => { HXE.hl = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(750));
        }, E.delay(400));
      }
    },
    hxeRun(isDelete) {
      E.cancelAll();
      if (!HXE.initialized) return this.hxeMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('extHxeKey');
      const v = validateNumKey(inp?.value, HXE.digits);
      if (!v.ok) return this.hxeMsg(v.msg, 'warning');
      const key = v.key, h1 = calcHashExt(key, HXE.method, HXE.size, HXE.baseConv), row0 = h1 - 1, bIdx = Math.floor(row0 / HXE.blockSize);
      const modKey = CC2.App.getModuleKey();

      const execute = () => {
        HXE.focusBlocks = [bIdx]; E.animating = true;
        if (HXE.collision === 'enlazada') {
          const list = HXE.lists.get(row0) || [];
          const idx = list.indexOf(key);
          const scanLen = idx >= 0 ? idx + 1 : list.length;
          let t = 0;
          for (let i = 0; i < Math.max(1, scanLen); i++) {
            E.schedule(() => { HXE.hl = { [`c-${row0}-${i}`]: 'eval', [`c-${row0}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t);
            t += E.delay(300);
          }
          E.schedule(() => {
            if (idx >= 0) {
              if (isDelete) {
                HXE.hl = { [`c-${row0}-${idx}`]: 'delete' }; CC2.App.refreshWorkspace();
                E.schedule(() => {
                  list.splice(idx, 1); if (!list.length) HXE.lists.delete(row0); HXE.hl = {}; if (inp) inp.value = '';
                  const m = `Clave <strong>"${key}"</strong> eliminada de pos. ${h1}, nodo ${idx + 1}.`;
                  this.hxeMsg(m, 'success'); E.addLog(modKey, 'Eliminar Hash Ext', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
                }, E.delay(450));
              } else {
                HXE.hl = { [`c-${row0}-${idx}`]: 'found' };
                const m = `Clave <strong>"${key}"</strong> encontrada en pos. ${h1}, nodo ${idx + 1}.`;
                this.hxeMsg(m, 'success'); E.addLog(modKey, 'Buscar Hash Ext', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }
            } else {
              HXE.hl = {}; this.hxeMsg(`Clave "${key}" no encontrada.`, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
            }
          }, t);
          return;
        }
        // Overflow: primero tabla principal, luego recorrido secuencial en overflow
        if (HXE.table.get(row0) === key) {
          HXE.hl = { [`c-${row0}`]: 'eval' }; CC2.App.refreshWorkspace();
          E.schedule(() => {
            if (isDelete) {
              HXE.hl = { [`c-${row0}`]: 'delete' }; CC2.App.refreshWorkspace();
              E.schedule(() => {
                HXE.table.delete(row0); HXE.hl = {}; if (inp) inp.value = '';
                this.hxeMsg(`Clave <strong>"${key}"</strong> eliminada de pos. ${h1}.`, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }, E.delay(450));
            } else {
              HXE.hl = { [`c-${row0}`]: 'found' };
              this.hxeMsg(`Clave <strong>"${key}"</strong> encontrada en tabla principal pos. ${h1}.`, 'success'); E.animating = false; CC2.App.refreshWorkspace();
            }
          }, E.delay(340));
          return;
        }
        let foundOvf = -1;
        for (let o = 0; o < HXE.overflowSize; o++) if (HXE.overflow[o] === key && HXE.overflowOrigins[o] === row0) { foundOvf = o; break; }
        const lim = foundOvf >= 0 ? foundOvf : HXE.overflowSize - 1;
        let t = 0;
        for (let o = 0; o <= lim; o++) {
          E.schedule(() => { HXE.hl = { [`o-${o}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t);
          t += E.delay(260);
        }
        E.schedule(() => {
          if (foundOvf >= 0) {
            if (isDelete) {
              HXE.hl = { [`o-${foundOvf}`]: 'delete' }; CC2.App.refreshWorkspace();
              E.schedule(() => {
                HXE.overflow[foundOvf] = null; HXE.overflowOrigins[foundOvf] = null; HXE.hl = {}; if (inp) inp.value = '';
                this.hxeMsg(`Clave <strong>"${key}"</strong> eliminada de Overflow pos. ${foundOvf + 1}.`, 'success'); E.animating = false; CC2.App.refreshWorkspace();
              }, E.delay(450));
            } else {
              HXE.hl = { [`o-${foundOvf}`]: 'found' };
              this.hxeMsg(`Clave <strong>"${key}"</strong> encontrada en Overflow pos. ${foundOvf + 1} (${lim + 1} pasos).`, 'success'); E.animating = false; CC2.App.refreshWorkspace();
            }
          } else {
            HXE.hl = {}; this.hxeMsg(`Clave "${key}" no encontrada.`, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
          }
        }, t);
      };

      if (isDelete) L.confirm('Eliminar clave', `¿Desea eliminar "${key}"?`, 'Eliminar', true, execute);
      else execute();
    },
    hxeFill() {
      E.cancelAll();
      if (!HXE.initialized) return this.hxeMsg('Primero debe crear la estructura.', 'warning');
      const ocupados = HXE.table.size + Array.from(HXE.lists.values()).reduce((s, a) => s + a.length, 0) + HXE.overflow.filter(x => x !== null).length;
      const libres = hxeCapacity() - ocupados;
      if (libres <= 0) return this.hxeMsg('La estructura ya está llena.', 'warning');
      const cuantos = Math.min(libres, randFillCount(HXE.size));
      let añadidas = 0, intentos = 0, tope = cuantos * 60;
      while (añadidas < cuantos && intentos < tope) {
        intentos++;
        if (hxePlace(randKey(HXE.digits))) añadidas++;
      }
      HXE.hl = {}; HXE.focusBlocks = [];
      const m = `Relleno automático: <strong>${añadidas}</strong> clave(s) aleatoria(s) insertada(s) con <em>${HXE.method} / ${HXE.collision}</em>.`;
      this.hxeMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Llenar Hash Ext', m, 'success');
      CC2.App.refreshWorkspace();
    },
    hxeClear() {
      L.confirm('Limpiar Hash Externa', '¿Desea vaciar bloques y desbordamiento?', 'Limpiar', true, () => {
        E.cancelAll(); HXE.table.clear(); HXE.lists.clear();
        HXE.overflow.fill(null); HXE.overflowOrigins.fill(null); HXE.hl = {};
        this.hxeMsg('Estructura limpiada.', 'info'); CC2.App.refreshWorkspace();
      });
    },
    hxeSave() {
      if (!HXE.initialized) return this.hxeMsg('No hay estructura para guardar.', 'warning');
      const payload = {
        tipo: 'hash_externa_bloques', tamano: HXE.size, tamanoBloque: HXE.blockSize, cantidadBloques: HXE.numBlocks,
        tamanoClave: HXE.digits, metodoHash: HXE.method, baseConversion: HXE.baseConv, metodoColision: HXE.collision,
        entriesTable: Array.from(HXE.table.entries()), entriesLists: Array.from(HXE.lists.entries()),
        overflowTamano: HXE.overflowSize, overflow: HXE.overflow, overflowIndices: HXE.overflowOrigins
      };
      L.downloadJson(payload, 'hash_externa_bloques.json');
      L.save({ compatGroup: 'hash_externa', name: `Hash Ext (${HXE.method}/${HXE.collision})`, summary: `n=${HXE.size}`, payload });
      this.hxeMsg('Guardado en JSON y Biblioteca.', 'success');
    },
    hxeLoad() {
      L.openLoaderModal(['hash_externa'], (d, src, err) => {
        if (err || !d) return this.hxeMsg('Error al cargar JSON.', 'danger');
        HXE.size = Number(d.tamano) || 27; HXE.blockSize = d.tamanoBloque || Math.max(1, Math.floor(Math.sqrt(HXE.size)));
        HXE.numBlocks = d.cantidadBloques || Math.ceil(HXE.size / HXE.blockSize);
        HXE.digits = d.tamanoClave || 3; HXE.method = d.metodoHash || 'modulo'; HXE.baseConv = d.baseConversion || 7;
        HXE.collision = d.metodoColision || 'enlazada';
        HXE.table.clear(); HXE.lists.clear();
        if (Array.isArray(d.entriesTable)) d.entriesTable.forEach(([k, v]) => HXE.table.set(k, v));
        if (Array.isArray(d.entriesLists)) d.entriesLists.forEach(([k, v]) => HXE.lists.set(k, v));
        if (Array.isArray(d.tabla)) d.tabla.forEach((v, i) => { if (v !== null) HXE.table.set(i, v); });
        if (Array.isArray(d.lista)) d.lista.forEach((a, i) => { if (a && a.length) HXE.lists.set(i, a); });
        HXE.overflowSize = d.overflowTamano || Math.max(1, Math.ceil(HXE.size * 0.1));
        HXE.overflow = Array.isArray(d.overflow) ? d.overflow : new Array(HXE.overflowSize).fill(null);
        HXE.overflowOrigins = Array.isArray(d.overflowIndices) ? d.overflowIndices : new Array(HXE.overflowSize).fill(null);
        HXE.initialized = true; HXE.hl = {};
        this.hxeMsg(`Cargado desde <strong>${E.esc(src)}</strong>.`, 'success'); CC2.App.refreshWorkspace();
      });
    },

    // ---- Búsquedas Dinámicas ----
    dinMsg(html, type) {
      DIN.msg = { html, type };
      const el = document.getElementById('extStatusBanner');
      if (el) el.innerHTML = E.renderStatusBanner(DIN.msg);
    },
    dinSetMode(v) {
      if (dinHasData()) { this.dinMsg('No se puede cambiar el modo (Total/Parcial) con datos ingresados. Limpie la estructura para cambiarlo.', 'warning'); CC2.App.refreshWorkspace(); return; }
      DIN.modo = v; DIN.parcialExp = { fase: 0, base: 0 }; DIN.parcialRed = { fase: 0, base: 0 }; CC2.App.refreshWorkspace();
    },
    dinCreate() {
      E.cancelAll();
      const cub = parseInt(document.getElementById('extDinCub')?.value, 10) || 2;
      const reg = parseInt(document.getElementById('extDinReg')?.value, 10) || 3;
      const dig = parseInt(document.getElementById('extDinDig')?.value, 10) || 3;
      const uExp = parseFloat(document.getElementById('extDinUmbralExp')?.value);
      const uRed = parseFloat(document.getElementById('extDinUmbralRed')?.value);
      if (cub < 2 || cub % 2 !== 0) return this.dinMsg('El número de cubetas debe ser par (≥ 2).', 'warning');
      if (reg < 1 || dig < 1) return this.dinMsg('Registros y dígitos deben ser ≥ 1.', 'warning');
      if (!(uExp > 0 && uExp <= 100)) return this.dinMsg('El umbral de expansión debe estar entre 1 y 100 (%).', 'warning');
      if (!(uRed > 0 && uRed <= 300)) return this.dinMsg('El umbral de reducción debe estar entre 1 y 300 (%).', 'warning');
      DIN.cubetasOrig = cub; DIN.digits = dig; DIN.umbralExp = uExp; DIN.umbralRed = uRed;
      DIN.parcialExp = { fase: 0, base: 0 }; DIN.parcialRed = { fase: 0, base: 0 };
      dinBuild(cub, reg, false); DIN.initialized = true; DIN.hlCol = -1; DIN.hlCell = {}; DIN.focusCols = [];
      const m = `Estructura dinámica creada: <strong>${cub}</strong> cubetas (0..${cub - 1}) × <strong>${reg}</strong> reg/cubeta (1..${reg}).`;
      this.dinMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Crear Dinámica', m, 'success');
      CC2.App.refreshWorkspace();
    },
    dinInsert() {
      E.cancelAll();
      if (!DIN.initialized) return this.dinMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('extDinKey');
      const v = validateNumKey(inp?.value, DIN.digits);
      if (!v.ok) return this.dinMsg(v.msg, 'warning');
      const key = v.key;
      if (DIN.ordenInsert.includes(key)) return this.dinMsg(`La clave "${key}" ya existe.`, 'warning');
      if (inp) inp.value = '';

      const col = parseInt(key, 10) % DIN.cubetas;
      const freeRow = DIN.matriz[col].findIndex(x => x === null);
      const steps = freeRow === -1 ? DIN.registros : freeRow + 1;
      const modKey = CC2.App.getModuleKey();

      DIN.focusCols = [col]; DIN.hlCol = col; E.animating = true;
      let t = 0;
      for (let r = 0; r < steps; r++) {
        E.schedule(() => { DIN.hlCell = { [`${col}-${r}`]: 'eval' }; CC2.App.refreshWorkspace(); }, t);
        t += E.delay(320);
      }
      E.schedule(() => {
        DIN.ordenInsert.push(key);
        const res = dinInsertOne(key);
        const d = dinDO();
        DIN.hlCell = res.colision ? { [`${col}-c${res.colIdx}`]: 'collision' } : { [`${col}-${res.row}`]: 'insert' };
        const m = `H(${key}) = ${key} mod ${DIN.cubetas} = <strong>${col}</strong>${res.colision ? ' (Colisión → desbordamiento)' : ''} · D.O. Exp = <strong>${(d.porcExp * 100).toFixed(1)}%</strong>.`;
        this.dinMsg(m, res.colision ? 'warning' : 'success');
        E.addLog(modKey, 'Insertar Dinámica', m, res.colision ? 'warning' : 'success');
        CC2.App.refreshWorkspace();

        if (d.porcExp * 100 >= DIN.umbralExp) {
          E.schedule(() => {
            const prevN = DIN.cubetas;
            DIN.parcialRed = { fase: 0, base: 0 };
            const nextN = dinNextExp();
            const keys = [...DIN.ordenInsert];
            dinBuild(nextN, DIN.registros, true);
            keys.forEach(k => dinInsertOne(k));
            const d2 = dinDO();
            DIN.hlCol = -1; DIN.hlCell = {}; DIN.focusCols = [];
            const expMsg = `D.O. ≥ ${DIN.umbralExp}% → <strong>Expansión ${DIN.modo === 'total' ? 'Total' : 'Parcial'}: ${prevN} → ${nextN} cubetas</strong>. Re-insertadas ${keys.length} claves (Nueva D.O. Exp = ${(d2.porcExp * 100).toFixed(1)}%).`;
            this.dinMsg(expMsg, 'info'); E.addLog(modKey, 'Expansión', expMsg, 'info');
            E.animating = false; CC2.App.refreshWorkspace();
          }, E.delay(750));
        } else {
          E.schedule(() => { DIN.hlCol = -1; DIN.hlCell = {}; E.animating = false; CC2.App.refreshWorkspace(); }, E.delay(750));
        }
      }, t);
    },
    dinRun(isDelete) {
      E.cancelAll();
      if (!DIN.initialized) return this.dinMsg('Primero debe crear la estructura.', 'warning');
      const inp = document.getElementById('extDinKey');
      const v = validateNumKey(inp?.value, DIN.digits);
      if (!v.ok) return this.dinMsg(v.msg, 'warning');
      const key = v.key, col = parseInt(key, 10) % DIN.cubetas, modKey = CC2.App.getModuleKey();
      const cells = [];
      for (let r = 0; r < DIN.registros; r++) cells.push({ k: `${col}-${r}`, tipo: 'main', row: r, val: DIN.matriz[col][r] });
      DIN.colisiones[col].forEach((val, i) => cells.push({ k: `${col}-c${i}`, tipo: 'col', colIdx: i, val }));
      const foundIdx = cells.findIndex(c => c.val === key);
      if (isDelete && foundIdx === -1) return this.dinMsg(`La clave "${key}" no existe.`, 'danger');

      const execute = () => {
        const lim = foundIdx >= 0 ? foundIdx : cells.length - 1;
        DIN.focusCols = [col]; DIN.hlCol = col; E.animating = true;
        let t = 0;
        for (let i = 0; i <= lim; i++) {
          E.schedule(() => { DIN.hlCell = { [cells[i].k]: 'eval' }; CC2.App.refreshWorkspace(); }, t);
          t += E.delay(320);
        }
        E.schedule(() => {
          if (foundIdx >= 0) {
            const target = cells[foundIdx];
            if (isDelete) {
              DIN.hlCell = { [target.k]: 'delete' }; CC2.App.refreshWorkspace();
              E.schedule(() => {
                if (target.tipo === 'main') {
                  DIN.matriz[col][target.row] = DIN.colisiones[col].length ? DIN.colisiones[col].shift() : null;
                } else {
                  DIN.colisiones[col].splice(target.colIdx, 1);
                }
                const oi = DIN.ordenInsert.indexOf(key); if (oi !== -1) DIN.ordenInsert.splice(oi, 1);
                if (inp) inp.value = '';
                const d = dinDO();
                DIN.hlCol = -1; DIN.hlCell = {};
                if (d.porcRed * 100 < DIN.umbralRed && DIN.cubetas > 2) {
                  const prevN = DIN.cubetas;
                  DIN.parcialExp = { fase: 0, base: 0 };
                  const nextN = dinNextRed();
                  const keys = [...DIN.ordenInsert];
                  dinBuild(nextN, DIN.registros, true);
                  keys.forEach(k => dinInsertOne(k));
                  const d2 = dinDO();
                  const rMsg = `Clave "${key}" eliminada. D.O. Red < ${DIN.umbralRed}% → <strong>Reducción ${DIN.modo === 'total' ? 'Total' : 'Parcial'}: ${prevN} → ${nextN} cubetas</strong> (Nueva D.O. Red = ${(d2.porcRed * 100).toFixed(1)}%).`;
                  this.dinMsg(rMsg, 'info'); E.addLog(modKey, 'Reducción', rMsg, 'info');
                } else {
                  const m = `Clave <strong>"${key}"</strong> eliminada de Cubeta ${col}. D.O. Red = ${(d.porcRed * 100).toFixed(1)}%.`;
                  this.dinMsg(m, 'success'); E.addLog(modKey, 'Eliminar Dinámica', m, 'success');
                }
                E.animating = false; CC2.App.refreshWorkspace();
              }, E.delay(480));
            } else {
              DIN.hlCell = { [target.k]: 'found' };
              const m = `H(${key}) = <strong>${col}</strong> → Encontrada en Cubeta ${col}, ${target.tipo === 'col' ? `Colisión #${target.colIdx + 1}` : `Fila ${target.row + 1}`}.`;
              this.dinMsg(m, 'success'); E.addLog(modKey, 'Buscar Dinámica', m, 'success'); E.animating = false; CC2.App.refreshWorkspace();
            }
          } else {
            DIN.hlCol = -1; DIN.hlCell = {};
            this.dinMsg(`H(${key}) = ${col} → Clave "${key}" no encontrada.`, 'danger'); E.animating = false; CC2.App.refreshWorkspace();
          }
        }, t);
      };

      if (isDelete) L.confirm('Eliminar clave', `¿Desea eliminar "${key}" de la estructura dinámica?`, 'Eliminar', true, execute);
      else execute();
    },
    dinFill() {
      E.cancelAll();
      if (!DIN.initialized) return this.dinMsg('Primero debe crear la estructura.', 'warning');
      // Inserta un lote de claves aleatorias únicas, aplicando expansión
      // automática cuando la D.O. alcanza el umbral (igual que la inserción
      // manual), pero sin animación.
      const cuantos = Math.max(1, Math.min(DIN.cubetas * DIN.registros, 40));
      const existentes = new Set(DIN.ordenInsert);
      let añadidas = 0, intentos = 0, tope = cuantos * 60;
      while (añadidas < cuantos && intentos < tope) {
        intentos++;
        const k = randKey(DIN.digits);
        if (existentes.has(k)) continue;
        existentes.add(k);
        DIN.ordenInsert.push(k);
        dinInsertOne(k);
        añadidas++;
        if (dinDO().porcExp * 100 >= DIN.umbralExp) {
          DIN.parcialRed = { fase: 0, base: 0 };
          const nextN = dinNextExp();
          const keys = [...DIN.ordenInsert];
          dinBuild(nextN, DIN.registros, true);
          keys.forEach(x => dinInsertOne(x));
        }
      }
      DIN.hlCol = -1; DIN.hlCell = {}; DIN.focusCols = [];
      const d = dinDO();
      const m = `Relleno automático: <strong>${añadidas}</strong> clave(s) insertada(s) · ${DIN.cubetas} cubetas · D.O. Exp = ${(d.porcExp * 100).toFixed(1)}%.`;
      this.dinMsg(m, 'success'); E.addLog(CC2.App.getModuleKey(), 'Llenar Dinámica', m, 'success');
      CC2.App.refreshWorkspace();
    },
    dinClear() {
      L.confirm('Reiniciar estructura', '¿Volver al tamaño original de cubetas y vaciar claves?', 'Reiniciar', true, () => {
        E.cancelAll(); DIN.parcialExp = { fase: 0, base: 0 }; DIN.parcialRed = { fase: 0, base: 0 };
        dinBuild(DIN.cubetasOrig, DIN.registros, false); DIN.hlCol = -1; DIN.hlCell = {};
        this.dinMsg(`Reiniciada a ${DIN.cubetasOrig} cubetas × ${DIN.registros} registros.`, 'info'); CC2.App.refreshWorkspace();
      });
    },
    dinSave() {
      if (!DIN.initialized) return this.dinMsg('No hay estructura para guardar.', 'warning');
      const payload = { tipo: 'dinamicaUnificada', modo: DIN.modo, cubetas: DIN.cubetas, cubetasOrig: DIN.cubetasOrig, registros: DIN.registros, digitosClave: DIN.digits, umbralExp: DIN.umbralExp, umbralRed: DIN.umbralRed, matriz: DIN.matriz, colisiones: DIN.colisiones, ordenInsert: DIN.ordenInsert, parcialExp: DIN.parcialExp, parcialRed: DIN.parcialRed };
      L.downloadJson(payload, `dinamica_${DIN.modo}.json`);
      L.save({ compatGroup: 'dinamica', name: `Dinámica ${DIN.modo} (${DIN.cubetas}×${DIN.registros})`, summary: `${DIN.ordenInsert.length} claves`, payload });
      this.dinMsg('Guardado en JSON y Biblioteca.', 'success');
    },
    dinLoad() {
      L.openLoaderModal(['dinamica'], (d, src, err) => {
        if (err || !d) return this.dinMsg('Error al cargar JSON.', 'danger');
        DIN.modo = d.modo === 'parcial' ? 'parcial' : 'total';
        DIN.cubetas = d.cubetas; DIN.cubetasOrig = d.cubetasOrig || d.cubetas; DIN.registros = d.registros; DIN.digits = d.digitosClave || 3;
        DIN.umbralExp = (typeof d.umbralExp === 'number' && d.umbralExp > 0) ? d.umbralExp : 75;
        DIN.umbralRed = (typeof d.umbralRed === 'number' && d.umbralRed > 0) ? d.umbralRed : 112;
        DIN.matriz = d.matriz; DIN.colisiones = d.colisiones; DIN.ordenInsert = d.ordenInsert || [];
        DIN.parcialExp = d.parcialExp || { fase: 0, base: 0 }; DIN.parcialRed = d.parcialRed || { fase: 0, base: 0 };
        DIN.initialized = true; DIN.hlCol = -1; DIN.hlCell = {};
        this.dinMsg(`Cargado desde <strong>${E.esc(src)}</strong>.`, 'success'); CC2.App.refreshWorkspace();
      });
    }
  };

  CC2.ModExternas = API;

  // =========================================================================
  // 5. VISTAS Y REGISTRO DEL MÓDULO
  // =========================================================================
  function renderSbxViz() {
    if (!SBX.initialized) return '<div class="py-12 text-center text-xs text-slate-400">Presione <strong>Crear estructura</strong> para inicializar los bloques.</div>';
    const sorted = SBX.data.slice().sort(cmpAlpha);
    const activeB = SBX.focusBlocks.slice();
    if (sorted.length) activeB.push(Math.floor((sorted.length - 1) / SBX.blockSize));
    const blocks = E.compactIndices(SBX.numBlocks, 10, activeB);
    const cellRows = E.compactIndices(SBX.blockSize, 8);

    return `
      <div class="flex flex-wrap gap-3">
        ${blocks.map(b => {
          if (b === -1) return '<div class="w-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center font-mono text-slate-400">•••</div>';
          return `<div class="min-w-[136px] rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div class="px-3 py-1.5 bg-navy-900 text-white font-display text-[11px] font-bold text-center">Bloque ${b + 1}</div>
            <div class="divide-y divide-slate-100">
              ${cellRows.map(r => {
                if (r === -1) return '<div class="px-3 py-1 text-center font-mono text-xs text-slate-400">⋮</div>';
                const gIdx = b * SBX.blockSize + r;
                const usable = gIdx < SBX.maxCount;
                const val = usable ? sorted[gIdx] : null;
                const h = SBX.hl[gIdx];
                return `<div class="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${h ? `sim-${h}` : (!usable ? 'bg-slate-100 text-slate-400' : 'bg-white')}">
                  <span class="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-600">${gIdx + 1}</span>
                  <span class="font-mono font-bold">${!usable ? 'N/A' : (val !== undefined ? E.esc(val) : '<span class="text-slate-300 font-normal">—</span>')}</span>
                </div>`;
              }).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="mt-4 font-mono text-[11px] text-slate-500">Elementos: ${SBX.data.length}/${SBX.maxCount.toLocaleString()} · Bloques: ${SBX.numBlocks.toLocaleString()} × ${SBX.blockSize} · Índices base 1</div>`;
  }

  function renderHxeViz() {
    if (!HXE.initialized) return '<div class="py-12 text-center text-xs text-slate-400">Presione <strong>Crear estructura</strong> para inicializar Hash Externa.</div>';
    const occBlocks = new Set(HXE.focusBlocks);
    (HXE.collision === 'enlazada' ? HXE.lists : HXE.table).forEach((_, k) => occBlocks.add(Math.floor(k / HXE.blockSize)));
    const blocks = E.compactIndices(HXE.numBlocks, 8, Array.from(occBlocks));
    const cellRows = E.compactIndices(HXE.blockSize, 8);

    const mainHtml = `<div class="flex flex-wrap gap-3">
      ${blocks.map(b => {
        if (b === -1) return '<div class="w-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center font-mono text-slate-400">•••</div>';
        return `<div class="min-w-[155px] rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div class="px-3 py-1.5 bg-navy-900 text-white font-display text-[11px] font-bold text-center">Bloque ${b + 1}</div>
          <div class="divide-y divide-slate-100">
            ${cellRows.map(r => {
              if (r === -1) return '<div class="px-3 py-1 text-center font-mono text-xs text-slate-400">⋮</div>';
              const gIdx = b * HXE.blockSize + r, usable = gIdx < HXE.size;
              if (HXE.collision === 'enlazada') {
                const list = usable ? (HXE.lists.get(gIdx) || []) : [];
                return `<div class="px-2.5 py-1.5 flex items-center gap-1.5 flex-wrap text-xs ${!usable ? 'bg-slate-100 text-slate-400' : ''}">
                  <span class="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-600">${gIdx + 1}</span>
                  ${!usable ? '<span class="font-mono">N/A</span>' : (list.length ? list.map((v, li) => `${li > 0 ? '<span class="text-blue-500">→</span>' : ''}<span class="px-1.5 py-0.5 rounded border font-mono text-[11px] font-bold ${HXE.hl[`c-${gIdx}-${li}`] ? `sim-${HXE.hl[`c-${gIdx}-${li}`]}` : 'bg-blue-50 border-blue-200 text-navy-900'}">${E.esc(v)}</span>`).join('') : '<span class="text-slate-300 font-mono">—</span>')}
                </div>`;
              }
              const val = usable ? HXE.table.get(gIdx) : null, h = HXE.hl[`c-${gIdx}`];
              return `<div class="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${h ? `sim-${h}` : (!usable ? 'bg-slate-100 text-slate-400' : '')}">
                <span class="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-600">${gIdx + 1}</span>
                <span class="font-mono font-bold">${!usable ? 'N/A' : (val ? E.esc(val) : '<span class="text-slate-300 font-normal">—</span>')}</span>
              </div>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>`;

    const ovfHtml = HXE.collision === 'overflow' ? `
      <div class="mt-4 pt-3 border-t-2 border-dashed border-orange-300">
        <div class="text-[11px] font-display font-bold text-orange-700 uppercase tracking-wide mb-2">Zona de Desbordamiento (${HXE.overflowSize} posiciones)</div>
        <div class="flex flex-wrap gap-2">
          ${HXE.overflow.map((v, o) => `
            <div class="px-2.5 py-1.5 rounded-xl border text-xs font-mono ${HXE.hl[`o-${o}`] ? `sim-${HXE.hl[`o-${o}`]}` : (v ? 'bg-orange-50 border-orange-300 text-orange-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-300')}">
              <span class="text-[10px] text-slate-500 mr-1">#${o + 1}</span>${v ? `${E.esc(v)} <span class="text-[10px] opacity-70">(pos.${HXE.overflowOrigins[o] + 1})</span>` : '—'}
            </div>`).join('')}
        </div>
      </div>` : '';

    return `${mainHtml}${ovfHtml}`;
  }

  function renderDinViz() {
    if (!DIN.initialized) return '<div class="py-12 text-center text-xs text-slate-400">Configure cubetas (par) y registros y presione <strong>Crear estructura</strong>.</div>';
    const d = dinDO();
    const pctExp = (d.porcExp * 100).toFixed(1), pctRed = (d.porcRed * 100).toFixed(1);
    const uExp = DIN.umbralExp, uRed = DIN.umbralRed;
    const fillExp = Math.min(100, d.porcExp * 100);
    const fillRed = Math.min(100, ((d.porcRed * 100) / 300) * 100);
    const cols = E.compactIndices(DIN.cubetas, 12, DIN.focusCols);
    const maxCol = Math.max(0, ...DIN.colisiones.map(a => a.length));

    return `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        <div class="p-3 rounded-xl bg-white border border-slate-200">
          <div class="flex justify-between text-[11px] font-semibold mb-1"><span>D.O. Expansión (umbral ≥ ${uExp}%)</span><span class="font-mono">${d.occ}/${d.total} = <strong>${pctExp}%</strong></span></div>
          <div class="h-3 rounded-full bg-slate-100 overflow-hidden relative"><div class="h-full transition-all ${d.porcExp * 100 >= uExp ? 'bg-rose-500' : 'bg-emerald-500'}" style="width:${fillExp}%"></div><div class="absolute top-0 bottom-0 w-0.5 bg-navy-900" style="left:${Math.min(100, uExp)}%"></div></div>
        </div>
        <div class="p-3 rounded-xl bg-white border border-slate-200">
          <div class="flex justify-between text-[11px] font-semibold mb-1"><span>D.O. Reducción (umbral &lt; ${uRed}%)</span><span class="font-mono">${d.occ}/${DIN.cubetas} = <strong>${pctRed}%</strong></span></div>
          <div class="h-3 rounded-full bg-slate-100 overflow-hidden relative"><div class="h-full transition-all ${d.porcRed * 100 < uRed ? 'bg-rose-500' : 'bg-blue-500'}" style="width:${fillRed}%"></div><div class="absolute top-0 bottom-0 w-0.5 bg-navy-900" style="left:${Math.min(100, (uRed / 300) * 100)}%"></div></div>
        </div>
      </div>

      <div class="overflow-x-auto bg-white rounded-xl border border-slate-200 p-2">
        <table class="cc2-matrix-table">
          <thead>
            <tr><th class="cc2-idx-col" title="Registro \\ Cubeta (cubetas base 0)">R\\C</th>${cols.map(c => c === -1 ? '<th>•••</th>' : `<th class="${DIN.hlCol === c ? 'mat-pivot' : ''}">${c}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${Array.from({ length: DIN.registros }, (_, r) => `
              <tr>
                <th class="cc2-idx-col">${r + 1}</th>
                ${cols.map(c => {
                  if (c === -1) return '<td class="text-slate-300">•••</td>';
                  const v = DIN.matriz[c][r], h = DIN.hlCell[`${c}-${r}`];
                  return `<td class="${h ? `sim-${h}` : (v ? 'font-bold text-navy-900' : 'text-slate-300')}">${v ? E.esc(v) : '·'}</td>`;
                }).join('')}
              </tr>`).join('')}
            ${Array.from({ length: maxCol }, (_, cr) => `
              <tr>
                <th class="cc2-idx-col text-orange-700 bg-orange-50">C${cr + 1}</th>
                ${cols.map(c => {
                  if (c === -1) return '<td class="text-slate-300">•••</td>';
                  const v = DIN.colisiones[c][cr], h = DIN.hlCell[`${c}-c${cr}`];
                  return `<td class="${h ? `sim-${h}` : (v ? 'bg-orange-50 text-orange-800 font-bold' : 'text-slate-300')}">${v ? E.esc(v) : '·'}</td>`;
                }).join('')}
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="mt-3 font-mono text-[11px] text-slate-500">Modo: <strong>${DIN.modo.toUpperCase()}</strong> · H(k) = k mod ${DIN.cubetas} · Cubetas base 0 · Registros base 1 · <strong>R\\C</strong> = Registro \\ Cubeta · <strong>C#</strong> = Colisión (desbordamiento)</div>`;
  }

  CC2.registerModule('busquedas', 'externas', {
    renderWorkspace(branch, category, subtopic) {
      const modKey = CC2.App.getModuleKey(), sid = subtopic.id;
      let controls = '', viz = '', msg = null, extraLegend = '';

      if (sid === 'secuencial' || sid === 'binaria') {
        msg = SBX.msg; viz = renderSbxViz();
        extraLegend = '<span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-purple-600"></span>Fase 1 (Máx. bloque)</span>';
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">${subtopic.title} Externa</h3><p class="text-[11px] text-slate-400">Bloques de ⌊√n⌋ registros (base 1, compartida)</p></div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="grid grid-cols-2 gap-2">
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Cantidad datos</label><input id="extSbxMax" type="number" min="4" max="1000000" value="${SBX.maxCount}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Dígitos clave</label><input id="extSbxDig" type="number" min="1" max="20" value="${SBX.digits}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              </div>
              <button onclick="CC2.ModExternas.sbxCreate()" class="px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear estructura</button>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <input id="extSbxKey" type="text" placeholder="Clave numérica (${SBX.digits} dígitos)" onkeydown="if(event.key==='Enter') CC2.ModExternas.sbxInsert()" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModExternas.sbxInsert()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Insertar</button>
                <button onclick="CC2.ModExternas.sbxRun('${sid}', false)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
                <button onclick="CC2.ModExternas.sbxRun('${sid}', true)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
                <button onclick="CC2.ModExternas.sbxFill()" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Llenar</button>
                <button onclick="CC2.ModExternas.sbxClear()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModExternas.sbxSave()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModExternas.sbxLoad()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
      } else if (sid === 'hash') {
        msg = HXE.msg; viz = renderHxeViz();
        const hxeLocked = hxeHasData();
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Hash Externa por Bloques</h3><p class="text-[11px] text-slate-400">5 funciones · Encadenamiento / Overflow (base 1)</p></div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="grid grid-cols-2 gap-2">
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Tamaño</label><input id="extHxeSize" type="number" min="5" max="1000000" value="${HXE.size}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
                <div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Dígitos clave</label><input id="extHxeDig" type="number" min="1" max="20" value="${HXE.digits}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/></div>
              </div>
              <button onclick="CC2.ModExternas.hxeCreate()" class="px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear estructura</button>
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <select onchange="CC2.ModExternas.hxeSetMethod(this.value)" ${hxeLocked ? 'disabled' : ''} class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold ${hxeLocked ? 'opacity-60 cursor-not-allowed' : ''}">
                ${[['modulo','Módulo'],['cuadrado','Cuadrado'],['truncamiento','Truncamiento'],['plegamiento','Plegamiento'],['conversionBase','Conversión de Base']].map(([k,t]) => `<option value="${k}" ${HXE.method===k?'selected':''}>${t}</option>`).join('')}
              </select>
              ${HXE.method === 'conversionBase' ? `<div><label class="text-[11px] font-semibold text-slate-600 block mb-1">Base (2–36)</label><input type="number" min="2" max="36" value="${HXE.baseConv}" ${hxeLocked ? 'disabled' : ''} onchange="CC2.ModExternas.hxeSetBase(this.value)" class="w-28 px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono ${hxeLocked ? 'opacity-60 cursor-not-allowed' : ''}"/></div>` : ''}
              <select onchange="CC2.ModExternas.hxeSetCol(this.value)" ${hxeLocked ? 'disabled' : ''} class="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold ${hxeLocked ? 'opacity-60 cursor-not-allowed' : ''}">
                <option value="enlazada" ${HXE.collision==='enlazada'?'selected':''}>Encadenamiento</option>
                <option value="overflow" ${HXE.collision==='overflow'?'selected':''}>Área de Desbordamiento (10%)</option>
              </select>
              ${hxeLocked ? '<div class="text-[11px] text-amber-600 font-semibold leading-relaxed">🔒 Hay datos ingresados. Limpie la estructura para cambiar la función hash, la base o la solución de colisiones.</div>' : ''}
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <input id="extHxeKey" type="text" placeholder="Clave numérica (${HXE.digits} dígitos)" onkeydown="if(event.key==='Enter') CC2.ModExternas.hxeInsert()" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModExternas.hxeInsert()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Insertar</button>
                <button onclick="CC2.ModExternas.hxeRun(false)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
                <button onclick="CC2.ModExternas.hxeRun(true)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
                <button onclick="CC2.ModExternas.hxeFill()" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Llenar</button>
                <button onclick="CC2.ModExternas.hxeClear()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModExternas.hxeSave()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModExternas.hxeLoad()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
      } else {
        msg = DIN.msg; viz = renderDinViz();
        const dinLocked = dinHasData();
        controls = `
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5 flex flex-col gap-4">
            <div class="pb-3 border-b border-slate-100"><h3 class="font-display text-sm font-bold text-navy-900">Búsquedas Dinámicas</h3><p class="text-[11px] text-slate-400">Expansión (D.O. ≥ 75%) · Reducción (D.O. &lt; 112%)</p></div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div class="grid grid-cols-3 gap-2">
                <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">Cubetas (par)</label><input id="extDinCub" type="number" min="2" step="2" value="${DIN.cubetasOrig}" ${dinLocked ? 'disabled' : ''} class="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono ${dinLocked ? 'opacity-60 cursor-not-allowed' : ''}"/></div>
                <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">Reg/cub</label><input id="extDinReg" type="number" min="1" max="20" value="${DIN.registros}" ${dinLocked ? 'disabled' : ''} class="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono ${dinLocked ? 'opacity-60 cursor-not-allowed' : ''}"/></div>
                <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">Dígitos</label><input id="extDinDig" type="number" min="1" max="10" value="${DIN.digits}" ${dinLocked ? 'disabled' : ''} class="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono ${dinLocked ? 'opacity-60 cursor-not-allowed' : ''}"/></div>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">Umbral Expansión (%)</label><input id="extDinUmbralExp" type="number" min="1" max="100" step="0.1" value="${DIN.umbralExp}" ${dinLocked ? 'disabled' : ''} class="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono ${dinLocked ? 'opacity-60 cursor-not-allowed' : ''}"/></div>
                <div><label class="text-[10px] font-semibold text-slate-600 block mb-1">Umbral Reducción (%)</label><input id="extDinUmbralRed" type="number" min="1" max="300" step="0.1" value="${DIN.umbralRed}" ${dinLocked ? 'disabled' : ''} class="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono ${dinLocked ? 'opacity-60 cursor-not-allowed' : ''}"/></div>
              </div>
              <div class="flex items-center gap-2">
                <select onchange="CC2.ModExternas.dinSetMode(this.value)" ${dinLocked ? 'disabled' : ''} class="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold ${dinLocked ? 'opacity-60 cursor-not-allowed' : ''}">
                  <option value="total" ${DIN.modo==='total'?'selected':''}>Modo: Total</option>
                  <option value="parcial" ${DIN.modo==='parcial'?'selected':''}>Modo: Parcial (2 fases)</option>
                </select>
                <button onclick="CC2.ModExternas.dinCreate()" class="px-3.5 py-1.5 rounded-xl bg-navy-900 hover:bg-slate-800 text-white text-xs font-semibold">Crear</button>
              </div>
              ${dinLocked ? '<div class="text-[11px] text-amber-600 font-semibold leading-relaxed">🔒 Hay datos ingresados. Limpie la estructura para cambiar el modo, los umbrales o la configuración.</div>' : ''}
            </div>
            <div class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <input id="extDinKey" type="text" placeholder="Clave numérica (${DIN.digits} dígitos)" onkeydown="if(event.key==='Enter') CC2.ModExternas.dinInsert()" class="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"/>
              <div class="flex flex-wrap gap-2">
                <button onclick="CC2.ModExternas.dinInsert()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Insertar</button>
                <button onclick="CC2.ModExternas.dinRun(false)" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">Buscar</button>
                <button onclick="CC2.ModExternas.dinRun(true)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Eliminar</button>
                <button onclick="CC2.ModExternas.dinFill()" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Llenar</button>
                <button onclick="CC2.ModExternas.dinClear()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">Limpiar</button>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="CC2.ModExternas.dinSave()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Guardar</button>
              <button onclick="CC2.ModExternas.dinLoad()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200">Cargar / Biblioteca</button>
            </div>
          </aside>`;
      }

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            ${controls}
            ${E.renderRightShell(modKey, category.title, subtopic.title, viz, 'extStatusBanner', msg, extraLegend)}
          </div>
        </main>`;
    }
  });
})(window.CC2);
