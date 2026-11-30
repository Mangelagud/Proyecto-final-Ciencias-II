/**
 * js/core/app.js
 * Controlador principal de navegación, menú lateral tipo árbol,
 * barra superior (hamburguesa + ← Devolverse + miga de pan + selector de tema),
 * barra horizontal de subtemas y Registro de Módulos (CC2.registerModule).
 */
window.CC2 = window.CC2 || {};

(function (CC2) {
  const modules = {};

  CC2.registerModule = function (branchId, categoryId, handler) {
    modules[`${branchId}/${categoryId}`] = handler;
  };

  const state = {
    view: 'home',
    branchId: null,
    categoryId: null,
    subtopicId: null,
    expanded: { busquedas: true, grafos: true }
  };

  const App = {
    getState() { return state; },
    getTheme() {
      return document.documentElement.getAttribute('data-theme') || 'grafito';
    },
    toggleTheme() {
      const next = this.getTheme() === 'grafito' ? 'acero' : 'grafito';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('cc2_theme', next); } catch {}
      this.render();
    },
    getModuleKey() {
      return `${state.branchId || 'home'}/${state.categoryId || 'root'}/${state.subtopicId || 'main'}`;
    },

    goHome() {
      CC2.Engine.cancelAll();
      state.view = 'home';
      state.branchId = state.categoryId = state.subtopicId = null;
      this.render();
    },

    openBranch(branchId) {
      CC2.Engine.cancelAll();
      state.view = 'branch';
      state.branchId = branchId;
      state.categoryId = state.subtopicId = null;
      state.expanded[branchId] = true;
      this.render();
    },

    openCategory(branchId, categoryId) {
      CC2.Engine.cancelAll();
      state.view = 'category';
      state.branchId = branchId;
      state.categoryId = categoryId;
      state.subtopicId = null;
      state.expanded[branchId] = true;
      state.expanded[`${branchId}/${categoryId}`] = true;
      this.render();
    },

    openSubtopic(branchId, categoryId, subtopicId) {
      CC2.Engine.cancelAll();
      state.view = 'workspace';
      state.branchId = branchId;
      state.categoryId = categoryId;
      state.subtopicId = subtopicId;
      CC2.Engine.activeTab = 'viz';
      this.render();
    },

    goBack() {
      CC2.Engine.cancelAll();
      if (state.view === 'workspace') {
        this.openCategory(state.branchId, state.categoryId);
      } else if (state.view === 'category') {
        this.openBranch(state.branchId);
      } else {
        this.goHome();
      }
    },

    openDrawer() {
      document.getElementById('treeDrawer').classList.remove('-translate-x-full');
      const ov = document.getElementById('drawerOverlay');
      ov.classList.remove('opacity-0', 'pointer-events-none');
      this.renderDrawerTree();
    },

    closeDrawer() {
      document.getElementById('treeDrawer').classList.add('-translate-x-full');
      const ov = document.getElementById('drawerOverlay');
      ov.classList.add('opacity-0', 'pointer-events-none');
    },

    toggleNode(key) {
      state.expanded[key] = !state.expanded[key];
      this.renderDrawerTree();
    },

    renderDrawerTree() {
      const body = document.getElementById('drawerTreeBody');
      if (!body) return;
      const branches = Object.values(CC2.TREE_DATA);

      body.innerHTML = branches.map(branch => {
        const bOpen = !!state.expanded[branch.id];
        const bActive = state.branchId === branch.id;
        const cats = Object.values(branch.categories);

        return `
          <div class="rounded-xl border ${bActive ? 'border-indigo-500/50 bg-slate-800/70' : 'border-slate-800 bg-slate-900/50'} overflow-hidden">
            <div class="flex items-center justify-between px-3.5 py-3">
              <button onclick="CC2.App.openBranch('${branch.id}'); CC2.App.closeDrawer();"
                      class="flex-1 text-left font-display text-sm font-bold ${bActive ? 'text-white' : 'text-slate-200 hover:text-white'}">
                ${branch.title}
              </button>
              <button onclick="CC2.App.toggleNode('${branch.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/70">
                <svg class="w-5 h-5 transition-transform ${bOpen ? 'rotate-90' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
                </svg>
              </button>
            </div>
            ${bOpen ? `
              <div class="pl-5 pr-2.5 pb-3 space-y-1.5 tree-branch-line">
                ${cats.map(cat => {
                  const cKey = `${branch.id}/${cat.id}`;
                  const cOpen = !!state.expanded[cKey];
                  const cActive = state.categoryId === cat.id && state.branchId === branch.id;
                  const subs = Object.values(cat.subtopics);

                  return `
                    <div>
                      <div class="flex items-center justify-between rounded-lg px-2.5 py-2 ${cActive ? 'bg-slate-700/80 text-white' : 'text-slate-300 hover:bg-slate-800'}">
                        <button onclick="CC2.App.openCategory('${branch.id}','${cat.id}'); CC2.App.closeDrawer();"
                                class="flex-1 text-left text-sm font-semibold truncate">
                          ${cat.title}
                        </button>
                        <button onclick="CC2.App.toggleNode('${cKey}')" class="p-1 text-slate-400 hover:text-white">
                          <svg class="w-4 h-4 transition-transform ${cOpen ? 'rotate-90' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
                          </svg>
                        </button>
                      </div>
                      ${cOpen ? `
                        <div class="pl-4 mt-1 space-y-1 tree-branch-line">
                          ${subs.map(sub => {
                            const sActive = cActive && state.subtopicId === sub.id;
                            return `
                              <button onclick="CC2.App.openSubtopic('${branch.id}','${cat.id}','${sub.id}'); CC2.App.closeDrawer();"
                                      class="w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${sActive ? 'cc2-tab-active font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800/80'}">
                                ${sub.title}
                              </button>
                            `;
                          }).join('')}
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    },

    renderTopBar() {
      const branch = state.branchId ? CC2.TREE_DATA[state.branchId] : null;
      const cat = branch && state.categoryId ? branch.categories[state.categoryId] : null;
      const sub = cat && state.subtopicId ? cat.subtopics[state.subtopicId] : null;
      const isDark = this.getTheme() === 'grafito';

      const crumbs = [`<button onclick="CC2.App.goHome()" class="hover:text-white transition-colors ${state.view === 'home' ? 'text-white font-semibold' : 'text-slate-300'}">Inicio</button>`];
      if (branch) crumbs.push(`<button onclick="CC2.App.openBranch('${branch.id}')" class="hover:text-white transition-colors ${state.view === 'branch' ? 'text-white font-semibold' : 'text-slate-300'}">${branch.title}</button>`);
      if (cat) crumbs.push(`<button onclick="CC2.App.openCategory('${branch.id}','${cat.id}')" class="hover:text-white transition-colors ${state.view === 'category' ? 'text-white font-semibold' : 'text-slate-300'}">${cat.title}</button>`);
      if (sub) crumbs.push(`<span class="text-white font-semibold">${sub.title}</span>`);

      return `
        <header class="sticky top-0 z-30 cc2-topbar text-white border-b shadow-md">
          <div class="max-w-[90rem] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-3">
            <!-- Izquierda: Hamburguesa → Devolverse → Separador → Miga de pan -->
            <div class="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <button onclick="CC2.App.openDrawer()" aria-label="Abrir árbol de temas"
                      class="p-2.5 rounded-xl bg-slate-800/90 hover:bg-indigo-600/80 text-slate-100 border border-slate-700/80 transition-colors shrink-0">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2.3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16"/>
                </svg>
              </button>

              ${state.view !== 'home' ? `
                <button onclick="CC2.App.goBack()"
                        class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-indigo-600/80 text-slate-100 border border-slate-700/80 text-sm font-semibold transition-colors shrink-0">
                  <span class="text-base leading-none">←</span>
                  <span class="hidden sm:inline">Devolverse</span>
                </button>
              ` : ''}

              <span class="h-7 w-px bg-slate-700 hidden sm:inline-block shrink-0"></span>

              <nav class="flex items-center gap-2 text-sm sm:text-base overflow-x-auto whitespace-nowrap custom-scroll py-1">
                ${crumbs.join('<span class="text-slate-500">/</span>')}
              </nav>
            </div>

            <!-- Derecha: Selector de tema (Grafito / Acero) + Ciencias II -->
            <div class="flex items-center gap-3 shrink-0">
              <button onclick="CC2.App.toggleTheme()" title="Cambiar paleta de color"
                      class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors">
                <span class="w-2.5 h-2.5 rounded-full ${isDark ? 'bg-indigo-400' : 'bg-cyan-400'}"></span>
                <span>${isDark ? 'Tema: Grafito' : 'Tema: Acero'}</span>
              </button>
              <span class="text-sm font-display font-bold tracking-wide text-slate-300 hidden md:inline">Ciencias II</span>
            </div>
          </div>
        </header>
      `;
    },

    renderSubtopicBar() {
      if (state.view !== 'category' && state.view !== 'workspace') return '';
      const branch = CC2.TREE_DATA[state.branchId];
      const cat = branch.categories[state.categoryId];
      const subs = Object.values(cat.subtopics);
      const pillGrad = branch.accent === 'emerald'
        ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-md border border-teal-400/40'
        : 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md border border-indigo-400/40';

      return `
        <div class="cc2-subbar border-b shadow-xs">
          <div class="max-w-[90rem] mx-auto px-4 sm:px-6 py-3 flex items-center justify-center flex-wrap gap-2.5">
            ${subs.map(s => {
              const active = state.subtopicId === s.id;
              return `
                <button onclick="CC2.App.openSubtopic('${branch.id}','${cat.id}','${s.id}')"
                        class="px-5 py-2.5 rounded-full text-sm sm:text-base font-display font-semibold transition-all ${active ? pillGrad : 'text-slate-600 hover:text-navy-900 cc2-btn-secondary'}">
                  ${s.title}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    },

    renderCard(title, svgMarkup, onClickJs, size = 'md') {
      const h = size === 'lg' ? 'h-48 sm:h-52' : 'h-36 sm:h-40';
      return `
        <button onclick="${onClickJs}"
                class="topic-card group rounded-2xl shadow-soft p-6 flex flex-col items-center justify-center gap-4 text-center w-full">
          <div class="cc2-card-stage w-full ${h} rounded-xl p-3.5 flex items-center justify-center overflow-hidden">
            ${svgMarkup}
          </div>
          <span class="font-display text-base sm:text-lg font-bold text-navy-900 transition-colors">
            ${title}
          </span>
        </button>
      `;
    },

    renderMainView() {
      if (state.view === 'home') {
        const branches = Object.values(CC2.TREE_DATA);
        return `
          <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 animate-view flex flex-col justify-center">
            <div class="text-center mb-10">
              <h1 class="font-display text-3xl sm:text-4xl font-extrabold text-navy-900 tracking-tight">
                Ciencias de la Computación II
              </h1>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              ${branches.map(b => this.renderCard(b.title, b.svg, `CC2.App.openBranch('${b.id}')`, 'lg')).join('')}
            </div>
          </main>
        `;
      }

      if (state.view === 'branch') {
        const branch = CC2.TREE_DATA[state.branchId];
        const cats = Object.values(branch.categories);
        const gridHtml = branch.id === 'grafos'
          ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              ${cats.slice(0, 4).map(c => this.renderCard(c.title, c.svg, `CC2.App.openCategory('${branch.id}','${c.id}')`)).join('')}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto mt-6 w-full">
              ${cats.slice(4).map(c => this.renderCard(c.title, c.svg, `CC2.App.openCategory('${branch.id}','${c.id}')`)).join('')}
            </div>
          `
          : `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
              ${cats.map(c => this.renderCard(c.title, c.svg, `CC2.App.openCategory('${branch.id}','${c.id}')`)).join('')}
            </div>
          `;

        return `
          <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-view">
            <h2 class="font-display text-2xl sm:text-3xl font-extrabold text-navy-900 text-center mb-8">${branch.title}</h2>
            ${gridHtml}
          </main>
        `;
      }

      if (state.view === 'category') {
        const branch = CC2.TREE_DATA[state.branchId];
        const cat = branch.categories[state.categoryId];
        const subs = Object.values(cat.subtopics);
        const cols = subs.length === 2 ? 'sm:grid-cols-2 max-w-4xl mx-auto' : subs.length === 3 ? 'sm:grid-cols-3 max-w-6xl mx-auto' : 'sm:grid-cols-2 lg:grid-cols-4';
        return `
          <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-view">
            <h2 class="font-display text-2xl sm:text-3xl font-extrabold text-navy-900 text-center mb-8">${cat.title}</h2>
            <div class="grid grid-cols-1 ${cols} gap-6">
              ${subs.map(s => this.renderCard(s.title, s.svg, `CC2.App.openSubtopic('${branch.id}','${cat.id}','${s.id}')`)).join('')}
            </div>
          </main>
        `;
      }

      const branch = CC2.TREE_DATA[state.branchId];
      const cat = branch.categories[state.categoryId];
      const sub = cat.subtopics[state.subtopicId];
      const mod = modules[`${branch.id}/${cat.id}`];

      if (mod && typeof mod.renderWorkspace === 'function') {
        return mod.renderWorkspace(branch, cat, sub);
      }

      const vizFallback = `
        <div class="h-full min-h-[340px] flex flex-col items-center justify-center text-center p-6">
          <div class="w-48 h-28 mb-4">${sub.svg}</div>
          <h4 class="font-display text-lg font-bold text-navy-900 mb-1">${sub.title}</h4>
          <p class="text-sm text-slate-500 max-w-md">
            Pega el archivo de este módulo en <code>js/${branch.id}/</code>.
          </p>
        </div>
      `;

      return `
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-view">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside class="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-soft p-5">
              <h3 class="font-display text-base font-bold text-navy-900 mb-2">${sub.title}</h3>
              <p class="text-sm text-slate-500">Pendiente de cargar el archivo de lógica de este módulo.</p>
            </aside>
            ${CC2.Engine.renderRightShell(this.getModuleKey(), cat.title, sub.title, vizFallback, 'cc2FallbackBanner', null)}
          </div>
        </main>
      `;
    },

    refreshWorkspace() {
      this.render();
    },

    render() {
      const root = document.getElementById('app');
      if (!root) return;
      root.innerHTML = this.renderTopBar() + this.renderSubtopicBar() + this.renderMainView();

      if (state.view === 'workspace') {
        const mod = modules[`${state.branchId}/${state.categoryId}`];
        if (mod && typeof mod.afterRender === 'function' && CC2.Engine.activeTab === 'viz') {
          mod.afterRender(state.subtopicId);
        }
      }
    }
  };

  CC2.App = App;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.render());
  } else {
    App.render();
  }
})(window.CC2);
