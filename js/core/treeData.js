/**
 * js/core/treeData.js
 * Árbol de temas del curso Ciencias de la Computación II
 * con ilustraciones SVG diseñadas para verse nítidas en temas Grafito y Acero.
 */
window.CC2 = window.CC2 || {};

(function (CC2) {
  const SVG = {
    busquedas: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="16" y="32" width="25" height="32" rx="6" fill="#3B82F6" fill-opacity="0.25" stroke="#60A5FA" stroke-width="2.2"/>
      <rect x="47" y="32" width="25" height="32" rx="6" fill="#3B82F6" fill-opacity="0.35" stroke="#60A5FA" stroke-width="2.2"/>
      <rect x="78" y="32" width="25" height="32" rx="6" fill="#4F46E5" stroke="#A5B4FC" stroke-width="2.2"/>
      <rect x="109" y="32" width="25" height="32" rx="6" fill="#6366F1" fill-opacity="0.28" stroke="#818CF8" stroke-width="2.2"/>
      <circle cx="96" cy="44" r="15" stroke="#38BDF8" stroke-width="3" fill="rgba(56,189,248,0.16)"/>
      <path d="M108 56 L120 68" stroke="#38BDF8" stroke-width="3.4" stroke-linecap="round"/>
    </svg>`,
    grafos: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="40" y1="25" x2="120" y2="25" stroke="#2DD4BF" stroke-width="2.8"/>
      <line x1="40" y1="25" x2="80" y2="71" stroke="#14B8A6" stroke-width="2.8"/>
      <line x1="120" y1="25" x2="80" y2="71" stroke="#818CF8" stroke-width="2.8"/>
      <line x1="40" y1="25" x2="40" y2="71" stroke="#94A3B8" stroke-width="2.4"/>
      <circle cx="40" cy="25" r="11" fill="#14B8A6" stroke="#99F6E4" stroke-width="2"/>
      <circle cx="120" cy="25" r="11" fill="#0891B2" stroke="#67E8F9" stroke-width="2"/>
      <circle cx="80" cy="71" r="11" fill="#6366F1" stroke="#C7D2FE" stroke-width="2"/>
      <circle cx="40" cy="71" r="10" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    </svg>`,
    internas: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="20" y="18" width="120" height="60" rx="10" fill="#3B82F6" fill-opacity="0.14" stroke="#60A5FA" stroke-width="2.2"/>
      <rect x="30" y="32" width="20" height="32" rx="5" fill="#60A5FA" fill-opacity="0.4"/>
      <rect x="56" y="32" width="20" height="32" rx="5" fill="#3B82F6" fill-opacity="0.65"/>
      <rect x="82" y="32" width="20" height="32" rx="5" fill="#4F46E5"/>
      <rect x="108" y="32" width="20" height="32" rx="5" fill="#60A5FA" fill-opacity="0.4"/>
    </svg>`,
    externas: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="16" y="18" width="36" height="60" rx="7" fill="#06B6D4" fill-opacity="0.16" stroke="#22D3EE" stroke-width="2.2"/>
      <rect x="62" y="18" width="36" height="60" rx="7" fill="#0891B2" fill-opacity="0.26" stroke="#22D3EE" stroke-width="2.2"/>
      <rect x="108" y="18" width="36" height="60" rx="7" fill="#3B82F6" fill-opacity="0.22" stroke="#60A5FA" stroke-width="2.2"/>
      <path d="M24 35h20M24 48h20M24 61h20M70 35h20M70 48h20M70 61h20M116 35h20M116 48h20" stroke="#38BDF8" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,
    indices: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="18" y="18" width="38" height="60" rx="7" fill="#6366F1" fill-opacity="0.2" stroke="#818CF8" stroke-width="2.2"/>
      <rect x="100" y="14" width="42" height="68" rx="7" fill="#14B8A6" fill-opacity="0.2" stroke="#2DD4BF" stroke-width="2.2"/>
      <path d="M56 34 C78 34, 78 28, 100 28" stroke="#818CF8" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M56 58 C78 58, 78 64, 100 64" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`,
    secuencial: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="18" y="34" width="26" height="30" rx="5" fill="#475569" fill-opacity="0.35" stroke="#94A3B8" stroke-width="2"/>
      <rect x="51" y="34" width="26" height="30" rx="5" fill="#F59E0B" fill-opacity="0.32" stroke="#FBBF24" stroke-width="2.2"/>
      <rect x="84" y="34" width="26" height="30" rx="5" fill="#14B8A6" stroke="#5EEAD4" stroke-width="2.2"/>
      <rect x="117" y="34" width="26" height="30" rx="5" fill="#475569" fill-opacity="0.25" stroke="#64748B" stroke-width="2"/>
      <path d="M30 22 H97 M90 16 L97 22 L90 28" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
    binaria: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="16" y="42" width="22" height="26" rx="4" fill="#64748B" fill-opacity="0.35"/>
      <rect x="42" y="42" width="22" height="26" rx="4" fill="#64748B" fill-opacity="0.35"/>
      <rect x="69" y="34" width="24" height="34" rx="5" fill="#4F46E5" stroke="#A5B4FC" stroke-width="2"/>
      <rect x="98" y="42" width="22" height="26" rx="4" fill="#3B82F6" fill-opacity="0.4"/>
      <rect x="124" y="42" width="22" height="26" rx="4" fill="#3B82F6" fill-opacity="0.4"/>
      <path d="M81 14 V30 M75 24 L81 30 L87 24" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
    hash: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="14" y="32" width="42" height="32" rx="7" fill="#4F46E5" stroke="#A5B4FC" stroke-width="1.8"/>
      <text x="35" y="53" text-anchor="middle" fill="#FFF" font-size="13" font-weight="800" font-family="monospace">H(k)</text>
      <path d="M58 48 H84 M77 42 L84 48 L77 54" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="92" y="16" width="52" height="18" rx="4" fill="#3B82F6" fill-opacity="0.22" stroke="#60A5FA" stroke-width="1.8"/>
      <rect x="92" y="39" width="52" height="18" rx="4" fill="#0D9488" stroke="#5EEAD4" stroke-width="1.8"/>
      <rect x="92" y="62" width="52" height="18" rx="4" fill="#3B82F6" fill-opacity="0.22" stroke="#60A5FA" stroke-width="1.8"/>
    </svg>`,
    residuos: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="80" y1="22" x2="48" y2="54" stroke="#94A3B8" stroke-width="2.4"/>
      <line x1="80" y1="22" x2="112" y2="54" stroke="#94A3B8" stroke-width="2.4"/>
      <line x1="48" y1="54" x2="34" y2="78" stroke="#38BDF8" stroke-width="2.4"/>
      <line x1="112" y1="54" x2="126" y2="78" stroke="#2DD4BF" stroke-width="2.4"/>
      <circle cx="80" cy="22" r="10" fill="#6366F1" stroke="#C7D2FE" stroke-width="2"/>
      <circle cx="48" cy="54" r="9" fill="#3B82F6"/>
      <circle cx="112" cy="54" r="9" fill="#8B5CF6"/>
      <circle cx="34" cy="78" r="8" fill="#0891B2"/>
      <circle cx="126" cy="78" r="8" fill="#14B8A6"/>
      <text x="55" y="38" fill="#38BDF8" font-size="12" font-weight="800" font-family="monospace">0</text>
      <text x="98" y="38" fill="#2DD4BF" font-size="12" font-weight="800" font-family="monospace">1</text>
    </svg>`,
    dinamica: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="18" y="24" width="26" height="48" rx="5" fill="#4F46E5" fill-opacity="0.3" stroke="#818CF8" stroke-width="2.2"/>
      <rect x="48" y="24" width="26" height="48" rx="5" fill="#4F46E5" fill-opacity="0.3" stroke="#818CF8" stroke-width="2.2"/>
      <path d="M78 48 H100 M94 42 L100 48 L94 54" stroke="#22D3EE" stroke-width="2.6" stroke-linecap="round"/>
      <rect x="106" y="18" width="16" height="60" rx="4" fill="#0D9488" fill-opacity="0.35" stroke="#2DD4BF" stroke-width="2"/>
      <rect x="126" y="18" width="16" height="60" rx="4" fill="#0891B2" fill-opacity="0.45" stroke="#22D3EE" stroke-width="2"/>
    </svg>`,
    unNivel: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="20" y="22" width="36" height="52" rx="6" fill="#4F46E5" fill-opacity="0.28" stroke="#818CF8" stroke-width="2.2"/>
      <rect x="100" y="16" width="40" height="64" rx="6" fill="#0D9488" fill-opacity="0.28" stroke="#2DD4BF" stroke-width="2.2"/>
      <path d="M56 36 C78 36, 78 30, 100 30" stroke="#60A5FA" stroke-width="2.4"/>
      <path d="M56 58 C78 58, 78 64, 100 64" stroke="#2DD4BF" stroke-width="2.4"/>
    </svg>`,
    multinivel: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="14" y="32" width="26" height="32" rx="5" fill="#E11D48" fill-opacity="0.28" stroke="#FB7185" stroke-width="2.2"/>
      <rect x="60" y="22" width="32" height="52" rx="5" fill="#D97706" fill-opacity="0.28" stroke="#FBBF24" stroke-width="2.2"/>
      <rect x="112" y="14" width="36" height="68" rx="5" fill="#0D9488" fill-opacity="0.28" stroke="#2DD4BF" stroke-width="2.2"/>
      <path d="M40 48 H60 M92 36 H112 M92 60 H112" stroke="#94A3B8" stroke-width="2.4"/>
    </svg>`,
    unGrafo: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="46" y1="28" x2="114" y2="28" stroke="#2DD4BF" stroke-width="2.8"/>
      <line x1="46" y1="28" x2="80" y2="72" stroke="#2DD4BF" stroke-width="2.8"/>
      <line x1="114" y1="28" x2="80" y2="72" stroke="#2DD4BF" stroke-width="2.8"/>
      <circle cx="46" cy="28" r="11" fill="#4F46E5" stroke="#A5B4FC" stroke-width="2"/>
      <circle cx="114" cy="28" r="11" fill="#14B8A6" stroke="#99F6E4" stroke-width="2"/>
      <circle cx="80" cy="72" r="11" fill="#0891B2" stroke="#67E8F9" stroke-width="2"/>
    </svg>`,
    dosGrafos: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="26" y1="28" x2="54" y2="68" stroke="#60A5FA" stroke-width="2.8"/>
      <circle cx="26" cy="28" r="9.5" fill="#4F46E5"/><circle cx="54" cy="68" r="9.5" fill="#3B82F6"/>
      <text x="80" y="55" text-anchor="middle" fill="#38BDF8" font-size="20" font-weight="800" font-family="monospace">∪</text>
      <line x1="106" y1="68" x2="134" y2="28" stroke="#2DD4BF" stroke-width="2.8"/>
      <circle cx="106" cy="68" r="9.5" fill="#14B8A6"/><circle cx="134" cy="28" r="9.5" fill="#0D9488"/>
    </svg>`,
    centro: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="32" y1="24" x2="64" y2="48" stroke="#FB923C" stroke-width="2.4" stroke-dasharray="4 3"/>
      <line x1="32" y1="72" x2="64" y2="48" stroke="#FB923C" stroke-width="2.4" stroke-dasharray="4 3"/>
      <line x1="64" y1="48" x2="96" y2="48" stroke="#2DD4BF" stroke-width="3.5"/>
      <line x1="96" y1="48" x2="128" y2="24" stroke="#FB923C" stroke-width="2.4" stroke-dasharray="4 3"/>
      <line x1="96" y1="48" x2="128" y2="72" stroke="#FB923C" stroke-width="2.4" stroke-dasharray="4 3"/>
      <circle cx="32" cy="24" r="8" fill="#F97316" fill-opacity="0.35" stroke="#FB923C" stroke-width="2.2"/>
      <circle cx="32" cy="72" r="8" fill="#F97316" fill-opacity="0.35" stroke="#FB923C" stroke-width="2.2"/>
      <circle cx="128" cy="24" r="8" fill="#F97316" fill-opacity="0.35" stroke="#FB923C" stroke-width="2.2"/>
      <circle cx="128" cy="72" r="8" fill="#F97316" fill-opacity="0.35" stroke="#FB923C" stroke-width="2.2"/>
      <circle cx="64" cy="48" r="11.5" fill="#14B8A6" stroke="#99F6E4" stroke-width="2.2"/>
      <circle cx="96" cy="48" r="11.5" fill="#14B8A6" stroke="#99F6E4" stroke-width="2.2"/>
    </svg>`,
    mst: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="34" y1="24" x2="126" y2="24" stroke="#FB923C" stroke-width="2.4" stroke-dasharray="5 3"/>
      <line x1="34" y1="24" x2="34" y2="72" stroke="#38BDF8" stroke-width="3.4"/>
      <line x1="34" y1="72" x2="80" y2="48" stroke="#38BDF8" stroke-width="3.4"/>
      <line x1="80" y1="48" x2="126" y2="24" stroke="#38BDF8" stroke-width="3.4"/>
      <line x1="80" y1="48" x2="126" y2="72" stroke="#38BDF8" stroke-width="3.4"/>
      <circle cx="34" cy="24" r="9.5" fill="#4F46E5"/><circle cx="34" cy="72" r="9.5" fill="#4F46E5"/>
      <circle cx="80" cy="48" r="10.5" fill="#0891B2"/><circle cx="126" cy="24" r="9.5" fill="#4F46E5"/>
      <circle cx="126" cy="72" r="9.5" fill="#4F46E5"/>
    </svg>`,
    distancia: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="20" y1="70" x2="38" y2="26" stroke="#818CF8" stroke-width="2.6"/>
      <line x1="38" y1="26" x2="56" y2="70" stroke="#2DD4BF" stroke-width="3"/>
      <circle cx="38" cy="26" r="8" fill="#4F46E5"/><circle cx="20" cy="70" r="8" fill="#4F46E5"/><circle cx="56" cy="70" r="8" fill="#4F46E5"/>
      <text x="80" y="53" text-anchor="middle" fill="#2DD4BF" font-size="11.5" font-weight="800" font-family="monospace">d(T1,T2)</text>
      <line x1="104" y1="70" x2="122" y2="26" stroke="#2DD4BF" stroke-width="3"/>
      <line x1="122" y1="26" x2="140" y2="70" stroke="#38BDF8" stroke-width="2.6"/>
      <circle cx="122" cy="26" r="8" fill="#0D9488"/><circle cx="104" cy="70" r="8" fill="#0D9488"/><circle cx="140" cy="70" r="8" fill="#0D9488"/>
    </svg>`,
    ordinal: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <path d="M40 48 H70 M90 48 H120" stroke="#818CF8" stroke-width="2.8"/>
      <circle cx="28" cy="48" r="13" fill="#4F46E5"/><circle cx="80" cy="48" r="13" fill="#6366F1"/><circle cx="132" cy="48" r="13" fill="#14B8A6"/>
      <text x="28" y="53" text-anchor="middle" fill="#FFF" font-size="13" font-weight="800" font-family="monospace">1</text>
      <text x="80" y="53" text-anchor="middle" fill="#FFF" font-size="13" font-weight="800" font-family="monospace">2</text>
      <text x="132" y="53" text-anchor="middle" fill="#FFF" font-size="13" font-weight="800" font-family="monospace">3</text>
    </svg>`,
    bellman: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <path d="M42 48 L80 24 L118 48" stroke="#38BDF8" stroke-width="3.4" fill="none"/>
      <path d="M42 48 L80 74 L118 48" stroke="#64748B" stroke-width="2.4" fill="none"/>
      <circle cx="32" cy="48" r="11.5" fill="#4F46E5"/><circle cx="80" cy="24" r="11.5" fill="#0891B2"/>
      <circle cx="80" cy="74" r="10.5" fill="#475569"/><circle cx="128" cy="48" r="11.5" fill="#14B8A6"/>
    </svg>`,
    dijkstra: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="32" y1="44" x2="128" y2="44" stroke="#2DD4BF" stroke-width="3.4"/>
      <circle cx="32" cy="44" r="11.5" fill="#14B8A6"/><circle cx="80" cy="44" r="11.5" fill="#0D9488"/><circle cx="128" cy="44" r="11.5" fill="#4F46E5"/>
      <text x="80" y="78" text-anchor="middle" fill="#2DD4BF" font-size="12.5" font-weight="800" font-family="monospace">[d, i]*</text>
    </svg>`,
    floyd: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="24" y="14" width="112" height="68" rx="8" fill="#1E2E4A" fill-opacity="0.35" stroke="#64748B" stroke-width="2.2"/>
      <line x1="24" y1="36" x2="136" y2="36" stroke="#64748B" stroke-width="1.6"/>
      <line x1="24" y1="60" x2="136" y2="60" stroke="#64748B" stroke-width="1.6"/>
      <line x1="60" y1="14" x2="60" y2="82" stroke="#64748B" stroke-width="1.6"/>
      <line x1="100" y1="14" x2="100" y2="82" stroke="#64748B" stroke-width="1.6"/>
      <rect x="61" y="37" width="38" height="22" fill="#14B8A6" fill-opacity="0.35"/>
      <text x="80" y="53" text-anchor="middle" fill="#5EEAD4" font-size="13" font-weight="800" font-family="monospace">Dᵢⱼ</text>
    </svg>`,
    mdc: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="18" y="16" width="64" height="64" rx="7" fill="#1E2E4A" fill-opacity="0.35" stroke="#64748B" stroke-width="2.2"/>
      <rect x="40" y="38" width="22" height="22" fill="#3B82F6" fill-opacity="0.4"/>
      <circle cx="120" cy="48" r="22" stroke="#38BDF8" stroke-width="2.8" stroke-dasharray="5 3"/>
      <circle cx="120" cy="26" r="7" fill="#6366F1"/><circle cx="101" cy="59" r="7" fill="#14B8A6"/><circle cx="139" cy="59" r="7" fill="#38BDF8"/>
    </svg>`,
    mia: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <rect x="24" y="14" width="112" height="68" rx="8" fill="#1E2E4A" fill-opacity="0.35" stroke="#64748B" stroke-width="2.2"/>
      <rect x="60" y="16" width="38" height="21" fill="#3B82F6" fill-opacity="0.35"/>
      <rect x="98" y="37" width="36" height="22" fill="#F43F5E" fill-opacity="0.35"/>
      <rect x="60" y="59" width="38" height="21" fill="#8B5CF6" fill-opacity="0.35"/>
      <text x="79" y="32" text-anchor="middle" fill="#93C5FD" font-size="13" font-weight="800" font-family="monospace">1</text>
      <text x="116" y="53" text-anchor="middle" fill="#FDA4AF" font-size="13" font-weight="800" font-family="monospace">-1</text>
      <text x="79" y="75" text-anchor="middle" fill="#DDD6FE" font-size="13" font-weight="800" font-family="monospace">±1</text>
    </svg>`,
    colVertices: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="42" y1="25" x2="118" y2="25" stroke="#94A3B8" stroke-width="2.6"/>
      <line x1="42" y1="25" x2="80" y2="72" stroke="#94A3B8" stroke-width="2.6"/>
      <line x1="118" y1="25" x2="80" y2="72" stroke="#94A3B8" stroke-width="2.6"/>
      <circle cx="42" cy="25" r="12.5" fill="#F43F5E"/>
      <circle cx="118" cy="25" r="12.5" fill="#14B8A6"/>
      <circle cx="80" cy="72" r="12.5" fill="#6366F1"/>
    </svg>`,
    colAristas: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="40" y1="25" x2="120" y2="25" stroke="#F43F5E" stroke-width="4.6"/>
      <line x1="40" y1="25" x2="80" y2="72" stroke="#14B8A6" stroke-width="4.6"/>
      <line x1="120" y1="25" x2="80" y2="72" stroke="#6366F1" stroke-width="4.6"/>
      <circle cx="40" cy="25" r="10.5" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
      <circle cx="120" cy="25" r="10.5" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
      <circle cx="80" cy="72" r="10.5" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    </svg>`,
    independencia: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="34" y1="24" x2="80" y2="48" stroke="#94A3B8" stroke-width="2.4"/>
      <line x1="34" y1="72" x2="80" y2="48" stroke="#94A3B8" stroke-width="2.4"/>
      <line x1="126" y1="24" x2="80" y2="48" stroke="#94A3B8" stroke-width="2.4"/>
      <line x1="126" y1="72" x2="80" y2="48" stroke="#94A3B8" stroke-width="2.4"/>
      <circle cx="80" cy="48" r="10.5" fill="#475569"/>
      <circle cx="34" cy="24" r="11.5" fill="#14B8A6"/><circle cx="34" cy="72" r="11.5" fill="#14B8A6"/>
      <circle cx="126" cy="24" r="11.5" fill="#14B8A6"/><circle cx="126" cy="72" r="11.5" fill="#14B8A6"/>
    </svg>`,
    dominancia: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="30" y1="48" x2="68" y2="26" stroke="#FBBF24" stroke-width="2.6"/>
      <line x1="30" y1="48" x2="68" y2="70" stroke="#FBBF24" stroke-width="2.6"/>
      <line x1="100" y1="48" x2="132" y2="48" stroke="#FBBF24" stroke-width="2.6"/>
      <circle cx="30" cy="48" r="12.5" fill="#14B8A6"/><circle cx="100" cy="48" r="12.5" fill="#14B8A6"/>
      <circle cx="68" cy="26" r="9.5" fill="#6366F1"/><circle cx="68" cy="70" r="9.5" fill="#6366F1"/><circle cx="132" cy="48" r="9.5" fill="#6366F1"/>
    </svg>`,
    pareamiento: `<svg viewBox="0 0 160 96" class="w-full h-full" fill="none">
      <line x1="40" y1="26" x2="120" y2="70" stroke="#94A3B8" stroke-width="2.2" stroke-dasharray="4 3"/>
      <line x1="40" y1="70" x2="120" y2="26" stroke="#94A3B8" stroke-width="2.2" stroke-dasharray="4 3"/>
      <line x1="40" y1="26" x2="120" y2="26" stroke="#FB7185" stroke-width="4.2"/>
      <line x1="40" y1="70" x2="120" y2="70" stroke="#FB7185" stroke-width="4.2"/>
      <circle cx="40" cy="26" r="10.5" fill="#14B8A6"/><circle cx="120" cy="26" r="10.5" fill="#14B8A6"/>
      <circle cx="40" cy="70" r="10.5" fill="#14B8A6"/><circle cx="120" cy="70" r="10.5" fill="#14B8A6"/>
    </svg>`
  };

  CC2.TREE_DATA = {
    busquedas: {
      id: 'busquedas',
      title: 'Búsquedas',
      accent: 'blue',
      gradient: 'from-indigo-600 to-blue-600',
      svg: SVG.busquedas,
      categories: {
        internas: {
          id: 'internas',
          title: 'Búsquedas Internas',
          svg: SVG.internas,
          subtopics: {
            secuencial: { id: 'secuencial', title: 'Búsqueda Secuencial', svg: SVG.secuencial },
            binaria:    { id: 'binaria',    title: 'Búsqueda Binaria',    svg: SVG.binaria },
            hash:       { id: 'hash',       title: 'Búsquedas Hash',      svg: SVG.hash },
            residuos:   { id: 'residuos',   title: 'Búsquedas por Residuos', svg: SVG.residuos }
          }
        },
        externas: {
          id: 'externas',
          title: 'Búsquedas Externas',
          svg: SVG.externas,
          subtopics: {
            secuencial: { id: 'secuencial', title: 'Búsqueda Secuencial', svg: SVG.secuencial },
            binaria:    { id: 'binaria',    title: 'Búsqueda Binaria',    svg: SVG.binaria },
            hash:       { id: 'hash',       title: 'Búsquedas Hash',      svg: SVG.hash },
            dinamicas:  { id: 'dinamicas',  title: 'Búsquedas Dinámicas', svg: SVG.dinamica }
          }
        },
        indices: {
          id: 'indices',
          title: 'Búsquedas por Índices',
          svg: SVG.indices,
          subtopics: {
            unNivel:    { id: 'unNivel',    title: 'Un Nivel',   svg: SVG.unNivel },
            multinivel: { id: 'multinivel', title: 'Multinivel', svg: SVG.multinivel }
          }
        }
      }
    },
    grafos: {
      id: 'grafos',
      title: 'Grafos',
      accent: 'emerald',
      gradient: 'from-teal-600 to-cyan-600',
      svg: SVG.grafos,
      categories: {
        operaciones: {
          id: 'operaciones',
          title: 'Operaciones',
          svg: SVG.unGrafo,
          subtopics: {
            unGrafo:   { id: 'unGrafo',   title: 'Un Grafo',   svg: SVG.unGrafo },
            dosGrafos: { id: 'dosGrafos', title: 'Dos Grafos', svg: SVG.dosGrafos }
          }
        },
        arboles: {
          id: 'arboles',
          title: 'Árboles como grafos',
          svg: SVG.mst,
          subtopics: {
            centro:    { id: 'centro',    title: 'Centro o bicentro',          svg: SVG.centro },
            mst:       { id: 'mst',       title: 'Árbol de expansión mín.',    svg: SVG.mst },
            distancia: { id: 'distancia', title: 'Distancia entre dos árboles', svg: SVG.distancia }
          }
        },
        algoritmos: {
          id: 'algoritmos',
          title: 'Algoritmos',
          svg: SVG.dijkstra,
          subtopics: {
            ordinal:  { id: 'ordinal',  title: 'Función Ordinal', svg: SVG.ordinal },
            bellman:  { id: 'bellman',  title: 'Bellman',         svg: SVG.bellman },
            dijkstra: { id: 'dijkstra', title: 'Dijkstra',        svg: SVG.dijkstra },
            floyd:    { id: 'floyd',    title: 'Floyd',           svg: SVG.floyd }
          }
        },
        matrices: {
          id: 'matrices',
          title: 'Matrices',
          svg: SVG.mia,
          subtopics: {
            mdc: { id: 'mdc', title: 'Matriz de distancia y circuitos',    svg: SVG.mdc },
            mia: { id: 'mia', title: 'Matriz de incidencia y adyacencia',  svg: SVG.mia }
          }
        },
        coloreado: {
          id: 'coloreado',
          title: 'Coloreado',
          svg: SVG.colVertices,
          subtopics: {
            vertices: { id: 'vertices', title: 'Vértices', svg: SVG.colVertices },
            aristas:  { id: 'aristas',  title: 'Aristas',  svg: SVG.colAristas }
          }
        },
        conjuntos: {
          id: 'conjuntos',
          title: 'Conjuntos',
          svg: SVG.independencia,
          subtopics: {
            independencia: { id: 'independencia', title: 'Independencia', svg: SVG.independencia },
            dominancia:    { id: 'dominancia',    title: 'Dominancia',    svg: SVG.dominancia },
            pareamiento:   { id: 'pareamiento',   title: 'Pareamiento',   svg: SVG.pareamiento }
          }
        }
      }
    }
  };
})(window.CC2);
