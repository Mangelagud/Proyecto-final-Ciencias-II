/**
 * js/core/engine.js
 * Motor compartido de animaciones con velocidad variable (0.5x..3x),
 * Bitácora paso a paso por módulo, estrategia de puntos suspensivos (•••)
 * y cascarón derecho del Espacio de Trabajo adaptado a temas Grafito / Acero.
 */
window.CC2 = window.CC2 || {};

(function (CC2) {
  const Engine = {
    speed: 1,
    timers: [],
    animating: false,
    activeTab: 'viz',
    logs: {},

    esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },

    delay(baseMs) {
      return Math.max(40, Math.round(baseMs / (this.speed || 1)));
    },

    schedule(fn, ms) {
      const id = setTimeout(fn, ms);
      this.timers.push(id);
      return id;
    },

    cancelAll() {
      this.timers.forEach(t => clearTimeout(t));
      this.timers = [];
      this.animating = false;
    },

    // Actualización parcial del resaltado de celdas durante una animación, sin
    // reconstruir todo el workspace (evita el parpadeo del re-render total).
    // Cada celda animable se marca en el HTML con data-sim-cell="<clave>".
    // `hlMap` es un objeto { clave: tipo } (p.ej. { "3": "eval" }); se quitan
    // todas las clases sim-* previas y se aplican las nuevas según el mapa.
    // Devuelve false si no encuentra celdas (el llamador debe hacer un render
    // completo en ese caso, p.ej. si la estructura aún no está en el DOM).
    patchHighlights(hlMap, focusKeys) {
      const cells = document.querySelectorAll('[data-sim-cell]');
      if (!cells.length) return false;
      const SIM = ['sim-eval', 'sim-insert', 'sim-found', 'sim-delete', 'sim-discarded', 'sim-pivot', 'sim-collision'];
      const map = hlMap || {};
      const focus = new Set((focusKeys || []).map(String));
      cells.forEach(el => {
        const key = el.getAttribute('data-sim-cell');
        el.classList.remove(...SIM, 'cc2-sim-focus');
        const type = map[key];
        if (type) el.classList.add(`sim-${type}`);
        if (focus.has(key)) el.classList.add('cc2-sim-focus');
      });
      return true;
    },

    setSpeed(mult) {
      this.speed = Number(mult) || 1;
      document.querySelectorAll('[data-cc2-speed]').forEach(btn => {
        const active = Number(btn.getAttribute('data-cc2-speed')) === this.speed;
        btn.className = active
          ? 'px-2.5 py-1 rounded-lg cc2-speed-active text-xs font-mono font-bold transition-all'
          : 'px-2.5 py-1 rounded-lg cc2-btn-secondary text-xs font-mono font-semibold transition-all';
      });
    },

    compactIndices(total, maxVisible = 14, focusIndices = []) {
      if (total <= maxVisible) {
        return Array.from({ length: total }, (_, i) => i);
      }
      const set = new Set();
      for (let i = 0; i < Math.min(4, total); i++) set.add(i);
      (focusIndices || []).forEach(idx => {
        if (idx >= 0 && idx < total) {
          set.add(idx);
          if (idx - 1 >= 0) set.add(idx - 1);
          if (idx + 1 < total) set.add(idx + 1);
        }
      });
      set.add(total - 1);

      const sorted = Array.from(set).sort((a, b) => a - b);
      const out = [];
      sorted.forEach((val, pos) => {
        if (pos > 0 && val - sorted[pos - 1] > 1) out.push(-1);
        out.push(val);
      });
      return out;
    },

    addLog(moduleKey, action, detailHtml, type = 'info') {
      if (!this.logs[moduleKey]) this.logs[moduleKey] = [];
      const time = new Date().toTimeString().slice(0, 8);
      this.logs[moduleKey].unshift({ time, action, detailHtml, type });
      if (this.logs[moduleKey].length > 200) this.logs[moduleKey].pop();

      const badge = document.getElementById('cc2LogBadge');
      if (badge) badge.textContent = String(this.logs[moduleKey].length);

      const list = document.getElementById('cc2LogList');
      if (list) list.innerHTML = this.renderLogItemsHtml(moduleKey);
    },

    clearLogs(moduleKey) {
      this.logs[moduleKey] = [];
      const badge = document.getElementById('cc2LogBadge');
      if (badge) badge.textContent = '0';
      const list = document.getElementById('cc2LogList');
      if (list) list.innerHTML = this.renderLogItemsHtml(moduleKey);
    },

    renderLogItemsHtml(moduleKey) {
      const items = this.logs[moduleKey] || [];
      if (!items.length) {
        return '<div class="text-sm text-slate-400 text-center py-10">Aún no hay operaciones registradas en la bitácora de este tema.</div>';
      }
      const colors = {
        success: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
        warning: 'border-amber-200 bg-amber-50/70 text-amber-900',
        danger:  'border-rose-200 bg-rose-50/70 text-rose-900',
        step:    'border-blue-200 bg-blue-50/60 text-slate-800',
        info:    'border-slate-200 bg-white text-slate-700'
      };
      return items.map(it => `
        <div class="p-3 rounded-xl border text-sm ${colors[it.type] || colors.info}">
          <div class="flex items-center justify-between gap-2 mb-0.5">
            <span class="font-display font-bold text-xs">${this.esc(it.action)}</span>
            <span class="font-mono text-xs opacity-70">${it.time}</span>
          </div>
          <div class="leading-relaxed text-xs">${it.detailHtml}</div>
        </div>
      `).join('');
    },

    switchTab(tab) {
      this.activeTab = tab;
      CC2.App.refreshWorkspace();
    },

    renderStatusBanner(msg) {
      if (!msg || !msg.html) return '';
      const styles = {
        success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
        warning: 'bg-amber-50/70 border-amber-200 text-amber-900',
        danger:  'bg-rose-50 border-rose-200 text-rose-900',
        info:    'bg-blue-50 border-blue-200 text-blue-900'
      };
      return `<div class="px-4 py-3 rounded-xl border text-sm leading-relaxed ${styles[msg.type] || styles.info}">${msg.html}</div>`;
    },

    renderRightShell(moduleKey, categoryTitle, subtopicTitle, vizHtml, bannerId, msgObj, extraLegendHtml = '') {
      const logCount = (this.logs[moduleKey] || []).length;
      const speeds = [0.5, 1, 1.5, 2, 3];
      const isViz = this.activeTab === 'viz';

      return `
        <section class="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-soft flex flex-col overflow-hidden">
          <!-- Encabezado con pestañas + velocidad -->
          <div class="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl">
              <button onclick="CC2.Engine.switchTab('viz')"
                      class="px-3.5 py-1.5 rounded-lg text-sm font-display font-bold transition-all ${isViz ? 'cc2-tab-active' : 'text-slate-600 hover:text-navy-900'}">
                Visualización
              </button>
              <button onclick="CC2.Engine.switchTab('log')"
                      class="px-3.5 py-1.5 rounded-lg text-sm font-display font-bold inline-flex items-center gap-1.5 transition-all ${!isViz ? 'cc2-tab-active' : 'text-slate-600 hover:text-navy-900'}">
                Bitácora
                <span id="cc2LogBadge" class="px-2 py-0.5 rounded-full text-xs font-mono ${!isViz ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}">${logCount}</span>
              </button>
            </div>

            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-semibold text-slate-500 mr-0.5">Velocidad:</span>
              ${speeds.map(s => `
                <button data-cc2-speed="${s}" onclick="CC2.Engine.setSpeed(${s})"
                        class="${this.speed === s
                          ? 'px-2.5 py-1 rounded-lg cc2-speed-active text-xs font-mono font-bold transition-all'
                          : 'px-2.5 py-1 rounded-lg cc2-btn-secondary text-xs font-mono font-semibold transition-all'}">
                  ${s}×
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Leyenda cromática -->
          <div class="px-4 sm:px-5 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-amber-400"></span>Evaluando</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-teal-400"></span>Encontrado / Insertado</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-rose-500"></span>Eliminado</span>
            ${extraLegendHtml}
          </div>

          <!-- Cuerpo principal -->
          <div class="p-4 sm:p-5 flex-1 flex flex-col gap-4 canvas-grid">
            <div id="${bannerId}">${this.renderStatusBanner(msgObj)}</div>

            ${isViz
              ? `<div class="flex-1">${vizHtml}</div>`
              : `
                <div class="flex items-center justify-between">
                  <span class="text-sm font-display font-bold text-navy-900">Registro paso a paso — ${this.esc(subtopicTitle)}</span>
                  <button onclick="CC2.Engine.clearLogs('${this.esc(moduleKey)}')"
                          class="px-3 py-1.5 rounded-lg cc2-btn-secondary text-xs font-semibold">
                    Limpiar bitácora
                  </button>
                </div>
                <div id="cc2LogList" class="space-y-2.5 max-h-[500px] overflow-y-auto custom-scroll pr-1">
                  ${this.renderLogItemsHtml(moduleKey)}
                </div>
              `
            }
          </div>
        </section>
      `;
    }
  };

  CC2.Engine = Engine;
})(window.CC2);
