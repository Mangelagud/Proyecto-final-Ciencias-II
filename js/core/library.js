/**
 * js/core/library.js
 * Persistencia compartida (localStorage + importar/exportar JSON) y modales propios.
 */
window.CC2 = window.CC2 || {};

(function (CC2) {
  const STORAGE_KEY = 'cc2_shared_library_v1';

  const Library = {
    getAll() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    },

    save({ compatGroup, name, summary, payload }) {
      const items = this.getAll();
      items.unshift({
        id: 'lib_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        compatGroup,
        name,
        summary,
        savedAt: new Date().toLocaleString(),
        payload
      });
      if (items.length > 40) items.length = 40;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {}
    },

    remove(id) {
      const items = this.getAll().filter(it => it.id !== id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {}
    },

    downloadJson(payload, filename) {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    },

    closeModal() {
      const bd = document.getElementById('cc2ModalBackdrop');
      if (bd) {
        bd.classList.add('hidden');
        bd.classList.remove('flex');
      }
    },

    confirm(title, message, confirmLabel, isDanger, onConfirm) {
      const bd = document.getElementById('cc2ModalBackdrop');
      const card = document.getElementById('cc2ModalCard');
      if (!bd || !card) { onConfirm(); return; }

      const btnCls = isDanger ? 'bg-rose-600 text-white' : 'bg-blue-600 text-white';

      card.innerHTML = `
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 class="font-display text-base font-bold text-navy-900">${CC2.Engine.esc(title)}</h3>
          <button onclick="CC2.Library.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 text-base">✕</button>
        </div>
        <div class="px-5 py-4 text-sm text-slate-600 leading-relaxed">${CC2.Engine.esc(message)}</div>
        <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
          <button onclick="CC2.Library.closeModal()" class="px-4 py-2 rounded-xl cc2-btn-secondary text-xs font-semibold">Cancelar</button>
          <button id="cc2ConfirmOkBtn" class="px-4 py-2 rounded-xl text-xs font-semibold ${btnCls}">${CC2.Engine.esc(confirmLabel || 'Aceptar')}</button>
        </div>
      `;

      bd.classList.remove('hidden');
      bd.classList.add('flex');
      document.getElementById('cc2ConfirmOkBtn').onclick = () => {
        this.closeModal();
        onConfirm();
      };
    },

    openLoaderModal(acceptedGroups, onLoadData) {
      const bd = document.getElementById('cc2ModalBackdrop');
      const card = document.getElementById('cc2ModalCard');
      if (!bd || !card) return;

      const items = this.getAll().filter(it => acceptedGroups.includes(it.compatGroup));

      const renderItems = () => items.length
        ? items.map(it => `
            <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="font-display text-sm font-bold text-navy-900 truncate">${CC2.Engine.esc(it.name)}</div>
                <div class="text-xs text-slate-500">${CC2.Engine.esc(it.summary)} · ${CC2.Engine.esc(it.savedAt)}</div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <button data-load-id="${it.id}" class="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">Cargar</button>
                <button data-del-id="${it.id}" class="px-2.5 py-1.5 rounded-lg cc2-btn-secondary text-xs font-semibold">✕</button>
              </div>
            </div>
          `).join('')
        : '<div class="text-sm text-slate-400 text-center py-6">No hay estructuras compatibles guardadas en la biblioteca aún.</div>';

      card.innerHTML = `
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="font-display text-base font-bold text-navy-900">Cargar archivo o Biblioteca compartida</h3>
            <p class="text-xs text-slate-400">Reutiliza estructuras creadas en otras secciones o importa un .json</p>
          </div>
          <button onclick="CC2.Library.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 text-base">✕</button>
        </div>
        <div class="p-5 space-y-4">
          <button id="cc2PickDiskBtn" class="w-full py-3 px-4 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/60 text-blue-700 text-sm font-semibold transition-colors">
            Seleccionar archivo .json desde el equipo
          </button>
          <div>
            <div class="text-xs font-display font-bold text-slate-500 uppercase tracking-wide mb-2">Guardados en Biblioteca</div>
            <div id="cc2LibList" class="space-y-2.5 max-h-64 overflow-y-auto custom-scroll">${renderItems()}</div>
          </div>
        </div>
      `;

      bd.classList.remove('hidden');
      bd.classList.add('flex');

      document.getElementById('cc2PickDiskBtn').onclick = () => {
        const input = document.getElementById('cc2GlobalFileInput');
        input.value = '';
        input.onchange = e => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = ev => {
            try {
              const data = JSON.parse(ev.target.result);
              this.closeModal();
              onLoadData(data, file.name);
            } catch (err) {
              this.closeModal();
              onLoadData(null, file.name, err);
            }
          };
          reader.readAsText(file);
        };
        input.click();
      };

      card.querySelectorAll('[data-load-id]').forEach(btn => {
        btn.onclick = () => {
          const found = items.find(x => x.id === btn.getAttribute('data-load-id'));
          if (found) {
            this.closeModal();
            onLoadData(found.payload, `Biblioteca (${found.name})`);
          }
        };
      });

      card.querySelectorAll('[data-del-id]').forEach(btn => {
        btn.onclick = () => {
          this.remove(btn.getAttribute('data-del-id'));
          this.openLoaderModal(acceptedGroups, onLoadData);
        };
      });
    }
  };

  CC2.Library = Library;
})(window.CC2);
