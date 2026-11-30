@echo off
REM ============================================================
REM  Lanzador portable - Proyecto Final Ciencias de la Computacion II
REM  Abre la aplicacion en el navegador predeterminado.
REM ============================================================
cd /d "%~dp0"

REM Si hay Python disponible, levanta un servidor local (mejor compatibilidad
REM con las fuentes). Si no, abre el archivo directamente.
where python >nul 2>nul
if %errorlevel%==0 (
    echo Iniciando servidor local en http://127.0.0.1:8099 ...
    start "" http://127.0.0.1:8099/index.html
    python -m http.server 8099
    goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
    echo Iniciando servidor local en http://127.0.0.1:8099 ...
    start "" http://127.0.0.1:8099/index.html
    py -m http.server 8099
    goto :eof
)

REM Sin Python: abrir el archivo directamente.
echo Python no encontrado. Abriendo el archivo directamente...
start "" "index.html"
