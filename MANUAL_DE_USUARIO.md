# Manual de Usuario

**Proyecto Final — Ciencias de la Computación II**

Aplicación web interactiva para visualizar y simular estructuras de datos y algoritmos de **Búsquedas** y **Grafos**. Toda la interfaz está en español y funciona en el navegador, sin instalación.

---

## Índice

1. [Primeros pasos](#1-primeros-pasos)
2. [La interfaz y los controles comunes](#2-la-interfaz-y-los-controles-comunes)
3. [Rama: Búsquedas](#3-rama-búsquedas)
   - [3.1 Búsquedas Internas](#31-búsquedas-internas)
   - [3.2 Búsquedas Externas](#32-búsquedas-externas)
   - [3.3 Búsquedas por Índices](#33-búsquedas-por-índices)
4. [Rama: Grafos](#4-rama-grafos)
   - [4.1 Operaciones](#41-operaciones)
   - [4.2 Árboles como grafos](#42-árboles-como-grafos)
   - [4.3 Algoritmos](#43-algoritmos)
   - [4.4 Matrices](#44-matrices)
   - [4.5 Coloreado](#45-coloreado)
   - [4.6 Conjuntos](#46-conjuntos)
5. [Guardar y cargar (JSON y Biblioteca)](#5-guardar-y-cargar-json-y-biblioteca)
6. [Preguntas frecuentes](#6-preguntas-frecuentes)

---

## 1. Primeros pasos

1. Abra el archivo `index.html` en un navegador moderno (Chrome, Edge, Firefox). No requiere servidor ni instalación.
2. Verá la pantalla de **Inicio** con las dos ramas del curso: **Búsquedas** y **Grafos**.
3. Navegue así: **Rama → Categoría → Subtema**. Al elegir un subtema entra al **espacio de trabajo**, donde configura la estructura y ejecuta las operaciones.

> La aplicación no guarda nada en el servidor. Lo que usted construye vive en la pestaña del navegador; para conservarlo use **Guardar** (ver sección 5).

---

## 2. La interfaz y los controles comunes

Estos elementos aparecen en casi todas las pantallas.

### Barra superior
- **☰ (menú)**: abre el **árbol de temas** lateral para saltar a cualquier sección.
- **← Devolverse**: regresa al nivel anterior de navegación.
- **Miga de pan**: muestra su ubicación (`Inicio / Rama / Categoría / Subtema`).
- **Tema**: alterna entre **Grafito** (oscuro) y **Acero** (claro). Su elección se recuerda.

### Barra de subtemas
Píldoras horizontales para cambiar rápidamente entre los subtemas de la categoría actual.

### Panel de la derecha (espacio de trabajo)
- **Pestaña Visualización**: muestra el lienzo, la tabla o el diagrama de la estructura.
- **Pestaña Bitácora**: registro paso a paso de cada operación, con hora y tipo de evento. Incluye un contador y el botón **Limpiar bitácora**.
- **Control de velocidad**: botones **0.5× · 1× · 1.5× · 2× · 3×** que aceleran o ralentizan **todas** las animaciones.
- **Leyenda de colores** (siempre visible):
  - 🟠 **Evaluando** (ámbar): elemento que se está comparando.
  - 🟢 **Encontrado / Insertado** (teal): resultado exitoso.
  - 🔴 **Eliminado** (rosa): elemento que se quita.
  - Algunas pantallas añaden leyendas extra (p. ej. *Fase 1*, *Pareamiento*, *Bloqueada*).
- **Banner de estado**: mensajes de éxito, advertencia o error de la última acción.

### Botones de acción habituales
- **Crear estructura**: inicializa la estructura con los parámetros configurados.
- **Insertar**: agrega una clave/elemento (con animación).
- **Buscar**: localiza una clave mostrando el recorrido.
- **Eliminar**: quita una clave (pide confirmación).
- **Llenar**: rellena la estructura automáticamente con datos aleatorios válidos (en los módulos de búsquedas).
- **Limpiar / Reiniciar**: vacía la estructura (pide confirmación).
- **Guardar** / **Cargar / Biblioteca**: exporta o importa la estructura (ver sección 5).

### Comportamiento general
- Cambiar de sección **aborta** cualquier animación en curso, pero **no borra** sus datos (solo "Limpiar" lo hace).
- Vista compacta: en estructuras muy grandes, la aplicación muestra `•••` para resumir zonas sin resaltar y no saturar la pantalla.

---

## 3. Rama: Búsquedas

### 3.1 Búsquedas Internas

Trabajan sobre una estructura en memoria. Las claves son **numéricas** y deben tener **exactamente** la cantidad de dígitos configurada.

#### Búsqueda Secuencial y Búsqueda Binaria
Comparten la misma estructura ordenada (lo que inserte en una aparece en la otra).

- **Parámetros**: *Tamaño* (1 a 10.000.000) y *Dígitos clave* (1 a 20). Pulse **Crear estructura**.
- **Insertar**: anima el recorrido posición por posición hasta ubicar la clave en su lugar ordenado.
- **Buscar**:
  - *Secuencial*: recorre desde el inicio y se detiene al pasar la clave (datos ordenados).
  - *Binaria*: descarta mitades; las posiciones fuera de rango se atenúan.
- **Eliminar**: busca y quita la clave (confirma).
- **Llenar**: inserta claves aleatorias únicas (aprox. 60 % de la capacidad, máximo 50).
- No se permiten claves duplicadas ni insertar en una estructura llena.

#### Búsquedas Hash
- **Parámetros**: *Tamaño* (2 a 10.000.000) y *Dígitos clave* (1 a 15). Pulse **Crear estructura**.
- **Función Hash** (selector):
  - **Módulo** — `H(k) = (k mod n) + 1`.
  - **Cuadrado** — dígitos centrales de `k²`.
  - **Truncamiento** — dígitos en posiciones impares.
  - **Plegamiento** — divide en grupos, suma y aplica módulo.
- **Solución de Colisiones** (selector):
  - **Prueba Lineal**, **Prueba Cuadrática**, **Función Hash Doble** (direccionamiento abierto).
  - **Arreglos Anidados** (matriz n×n).
  - **Lista Enlazada** (encadenamiento).
- **Operaciones**: Insertar, Buscar, Eliminar, **Llenar**, Limpiar.
- 🔒 **Importante**: una vez que hay datos, los selectores de función hash y colisión se **bloquean**. Para cambiarlos debe pulsar **Limpiar** primero. Esto evita dejar la tabla en un estado incoherente.
- Al eliminar en direccionamiento abierto, la tabla **reorganiza** las claves que colisionaron para que ninguna quede inaccesible.

#### Búsquedas por Residuos (árboles)
Las letras **A–Z** se codifican en binario de 5 bits (A=1 … Z=26). En los árboles binarios, `0 → izquierda` y `1 → derecha`. Elija el método en el selector:

- **Árbol Digital**: inserta comparando bit a bit. Si hay **colisión**, muestra el binario de ambas letras alineado, resaltando en verde los bits comunes y en rojo el primer bit que difiere (donde se ramifica).
- **Tries (Simple)**: las letras van en las hojas; las colisiones extienden la rama paso a paso hasta divergir.
- **Árbol Múltiple**: primero configure el *Grado (m: 1–5)* y pulse **Crear árbol** (genera 2ᵐ hijos por nodo).
- **Huffman**: escriba una **palabra** (mínimo 2 letras distintas) y pulse **Construir**. Muestra la tabla de códigos (letra, frecuencia, binario, longitud) y el proceso de combinación. Puede buscar el código de una letra.

Operaciones por letra: **Insertar**, **Buscar**, **Eliminar** (Huffman solo construye y busca códigos), **Limpiar**.

---

### 3.2 Búsquedas Externas

Simulan almacenamiento en bloques (disco). Claves numéricas de longitud exacta.

#### Secuencial / Binaria por Bloques
- **Parámetros**: *Cantidad datos* (4 a 1.000.000) y *Dígitos clave* (1 a 20). El tamaño de bloque es ⌊√n⌋. Pulse **Crear estructura**.
- **Buscar** tiene dos fases:
  - *Fase 1*: compara el valor máximo de cada bloque (resaltado en morado) para hallar el bloque candidato.
  - *Fase 2*: busca dentro de ese bloque (secuencial o binaria según el subtema).
- Operaciones: Insertar, Buscar, Eliminar, **Llenar**, Limpiar.

#### Hash Externa por Bloques
- **Parámetros**: *Tamaño* (5 a 1.000.000) y *Dígitos clave*. Al crear, se genera una zona de **desbordamiento (overflow)** equivalente al 10 % del tamaño.
- **Función hash** (selector): Módulo, Cuadrado, Truncamiento, Plegamiento y **Conversión de Base** (esta última habilita un campo *Base (2–36)*, por defecto 7).
- **Solución de colisiones**: **Encadenamiento** (listas por posición) o **Área de Desbordamiento** (overflow secuencial).
- Operaciones: Insertar, Buscar, Eliminar, **Llenar**, Limpiar.
- 🔒 Igual que en Hash interna: no se puede cambiar función, base ni colisión si ya hay datos; **Limpie** primero.

#### Búsquedas Dinámicas
Función hash fija `H(k) = k mod (nº de cubetas)`. Cubetas base 0, registros base 1.

- **Parámetros de creación**:
  - *Cubetas*: número **par** ≥ 2.
  - *Registros* por cubeta ≥ 1, *Dígitos* ≥ 1.
  - *Umbral Expansión (%)*: 1 a 100 (por defecto 75).
  - *Umbral Reducción (%)*: 1 a 300 (por defecto 112).
  - *Modo*: **Total** o **Parcial (2 fases)**.
- **Densidad de Ocupación (D.O.)**: dos barras muestran el porcentaje actual con una marca en cada umbral.
  - Al **insertar**, si la D.O. de expansión alcanza su umbral, la estructura **se expande** sola y reinserta todas las claves (Total: duplica cubetas; Parcial: primero +50 %, luego al doble).
  - Al **eliminar**, si la D.O. de reducción baja de su umbral (y hay más de 2 cubetas), la estructura **se reduce**.
- La tabla muestra `Registros × Cubetas`, con filas `C1, C2…` para los desbordamientos por colisión.
- 🔒 Los parámetros y el modo se bloquean cuando hay datos; use **Limpiar/Reiniciar** para cambiarlos.
- Operaciones: Insertar, Buscar, Eliminar, **Llenar**, Limpiar.

---

### 3.3 Búsquedas por Índices

No almacenan claves: **calculan** el número de bloques y accesos, y **simulan** la búsqueda de un registro. En esta sección el **diagrama aparece arriba** y la **tabla de cálculo debajo**.

- **Parámetros**: `r` (registros), `B` (bytes por bloque), `R` (bytes por dato), `Ri` (bytes por índice). Todos enteros positivos.
- **Tipo**: *Primario (no denso)* o *Secundario (denso)*.
- **Validaciones**: `R` no puede ser mayor que `B`; `Ri` tampoco; el registro a buscar debe estar entre 1 y `r`.
- Pulse **Crear estructura** y luego, en *Simular búsqueda de registro*, escriba un número y pulse **Buscar**.

- **Un Nivel**: calcula `bfr`, `b` (bloques de datos), `bfri`, `ri`, `bi` (bloques de índice) y los accesos con y sin índice. La búsqueda es binaria sobre los bloques del índice. Diagrama de dos columnas: *Índice → Estructura de datos*, con conectores.
- **Multinivel**: construye niveles sucesivos (fanout `fo = bfri`) hasta llegar a un solo bloque. Accesos = número de niveles + 1. Diagrama por niveles (Raíz … Nivel 1 → Datos) con descenso animado.

---

## 4. Rama: Grafos

Todas las pantallas de grafos comparten un editor común:

- **Vértices**: escriba el nombre y pulse **Agregar** (o **Eliminar**).
- **Aristas**: indique inicio y fin (y, según el caso, nombre, peso o sentido) y pulse **Agregar arista**.
- **Lienzo interactivo**: puede **arrastrar** los nodos para reacomodarlos. Los grafos dirigidos muestran flechas. En grafos grandes (36+ vértices) se usa vista compacta.
- Botones: acción principal, **Limpiar**, **Guardar**, **Cargar / Biblioteca**.

> Los grafos son **interoperables**: un grafo guardado en la Biblioteca puede cargarse en cualquier otro módulo de grafos (ver sección 5).

### 4.1 Operaciones

**Un Grafo** — selector de **Operación** (7): *Fusión de vértices, Adición de vértices, Eliminación de vértice, Contracción de arista, Adición de arista, Eliminación de arista, Complemento*. Según la operación aparecen campos específicos. Pulse **Operar** para ver la animación y el grafo resultante. Puede **Usar como G** (promover el resultado a grafo de trabajo) o **Guardar res.** (guardar solo el resultado). No se permiten lazos ni aristas con nombre duplicado.

**Dos Grafos** — edite **Grafo 1** y **Grafo 2** por separado (conmutador con opción de importar entre ellos). Selector de **operación** (7): *Unión (∪), Intersección (∩), Suma anillo (⊕), Suma (+), Producto cartesiano (×), Producto tensorial (⊗), Composición (G1[G2])*. Pulse **Operar**. Se muestran tres lienzos: G1, G2 y el resultado.

### 4.2 Árboles como grafos

**Centro o bicentro** — árbol no ponderado (no se permiten ciclos; una arista que cierre ciclo se rechaza en rojo). **Hallar centro/bicentro** ejecuta la poda iterativa de hojas hasta quedar 1 vértice (centro) o 2 (bicentro).

**Árbol de expansión mínima (AEM)** — grafo **ponderado** (peso obligatorio en cada arista). **Hallar AEM (T)** ejecuta **Kruskal** animado y muestra tres lienzos: grafo original, árbol T y las cuerdas descartadas (T̄). Reporta rango, peso de T y nulidad.

**Distancia entre dos árboles** — edite **T1** y **T2** (ponderados, sin ciclos). **Hallar distancia** calcula `d(T1,T2) = (Peso(Unión) − Peso(Intersección)) / 2`, resaltando aristas comunes.

### 4.3 Algoritmos

Sobre grafos **dirigidos** (débilmente conexos). Las aristas tienen sentido (*Inicio → Fin* o *Fin → Inicio*) y, en los ponderados, *Peso (> 0)*. Pulse **Aplicar algoritmo**.

- **Función Ordinal**: etiqueta cada vértice con su ordinal topológico (avisa si hay circuitos).
- **Bellman**: camino mínimo procesando los vértices en orden ordinal; resalta la ruta fuente → destino y su costo.
- **Dijkstra**: etiquetas temporales `[d, i]` y definitivas `[d, i]*`; muestra distancia y camino.
- **Floyd**: matriz inicial y una matriz por iteración, resaltando las celdas que mejoran.

### 4.4 Matrices

Conmutador **Dirigidas / No dirigidas** y selector del tipo de matriz. Pulse **Calcular**.

- **Matriz de distancia y circuitos** (5 submodos): *distancias entre vértices* (Floyd, con diámetro, radio, centro/bicentro, mediana, cintura), *circuitos*, *circuitos fundamentales*, *conjuntos de corte* y *conjuntos de corte fundamentales*. Requiere pesos.
- **Matriz de incidencia y adyacencia** (sin peso): *incidencia* (dirigido: 1 salida / −1 entrada / 0; no dirigido: 1/0) y *adyacencia de vértices y de aristas*.

### 4.5 Coloreado

Las dos pantallas comparten el mismo grafo (no dirigido). Pulse **Calcular**.

- **Vértices**: número cromático **X(G)**, polinomio cromático y las clases de color, con animación del pintado de cada vértice.
- **Aristas**: índice cromático **X'(G)** (Teorema de Vizing, Δ o Δ+1), mostrando Δ y las clases de color de las aristas.

### 4.6 Conjuntos

Grafos no dirigidos. Tras pulsar **Calcular**, los conjuntos listados son **clicables** para resaltarlos en el grafo.

- **Independencia**: conjuntos independientes de vértices (α) y de aristas (pareamiento α').
- **Dominancia**: conjuntos dominantes, número de dominación γ, y variantes (mínimos, independientes, conexos, máximo).
- **Pareamiento**: pareamientos posibles, máximos, maximales y perfectos; marca vértices saturados y aristas bloqueadas.

> En grafos pequeños la enumeración es **exacta**; en grafos grandes se usa una heurística (se indica cuando el resultado está truncado).

---

## 5. Guardar y cargar (JSON y Biblioteca)

- **Guardar**: descarga un archivo `.json` con la estructura y además la deja disponible en la **Biblioteca** interna del navegador.
- **Cargar / Biblioteca**: abre un diálogo donde puede:
  - **Seleccionar un archivo `.json`** desde su equipo, o
  - Elegir uno de los **Guardados en Biblioteca** (lista filtrada por compatibilidad; cada entrada tiene **Cargar** y **✕** para borrar).
- La Biblioteca guarda hasta 40 entradas en el navegador. **Todos los módulos de grafos comparten biblioteca**, así que puede mover un grafo entre Operaciones, Árboles, Algoritmos, Matrices, Coloreado y Conjuntos.
- Los módulos de búsquedas usan grupos propios (Secuencial/Binaria, Hash, Dinámicas, Índices), de modo que el diálogo solo ofrece lo compatible con la pantalla actual.

> Como la Biblioteca vive en el navegador, se pierde si borra los datos del sitio. Para respaldo permanente, use siempre la descarga `.json`.

---

## 6. Preguntas frecuentes

**No puedo cambiar la función hash / el método de colisión / el modo.**
Es intencional: esos ajustes se bloquean cuando ya hay datos para no corromper la estructura. Pulse **Limpiar** y vuelva a elegirlos.

**Inserté una clave y dice que ya existe o que no tiene el formato correcto.**
Las claves son numéricas y deben tener **exactamente** la cantidad de dígitos configurada. No se permiten duplicados.

**Las animaciones van muy rápido o muy lento.**
Use el control de velocidad (**0.5×** a **3×**) en el panel derecho.

**¿Dónde veo el detalle de cada paso?**
En la pestaña **Bitácora**, que registra cada operación con su hora y resultado.

**Cambié de sección y se detuvo la animación.**
Navegar cancela las animaciones en curso, pero no borra sus datos. Vuelva a ejecutar la operación si desea verla de nuevo.

**¿Se guarda mi trabajo automáticamente?**
No en el servidor. Use **Guardar** para descargar un `.json` o conservarlo en la Biblioteca del navegador.

---

*Documento generado como manual de usuario del Proyecto Final de Ciencias de la Computación II.*
