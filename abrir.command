#!/bin/bash
# ============================================================
#  Lanzador portable - Proyecto Final Ciencias de la Computacion II
#  Abre la aplicacion en el navegador predeterminado (macOS / Linux).
# ============================================================
cd "$(dirname "$0")"

open_url() {
  if command -v open >/dev/null 2>&1; then open "$1";        # macOS
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$1"; # Linux
  else echo "Abra manualmente: $1"; fi
}

if command -v python3 >/dev/null 2>&1; then
  echo "Iniciando servidor local en http://127.0.0.1:8099 ..."
  open_url "http://127.0.0.1:8099/index.html"
  python3 -m http.server 8099
elif command -v python >/dev/null 2>&1; then
  echo "Iniciando servidor local en http://127.0.0.1:8099 ..."
  open_url "http://127.0.0.1:8099/index.html"
  python -m http.server 8099
else
  echo "Python no encontrado. Abriendo el archivo directamente..."
  open_url "index.html"
fi
