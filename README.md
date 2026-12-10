# EvidenceGap Radar

Herramienta de exploración rápida del "paisaje de evidencia" para preguntas PICO-lite, combinando señales de **PubMed** y **ClinicalTrials.gov**.

Creado por Ramón Morillo · Febrero 2026

---

## Arquitectura

| Capa | Tecnología |
|------|-----------|
| Frontend | Vanilla JS (ES6 modules), CSS puro, SVG |
| Hosting | GitHub Pages (estático) |
| Proxy API | Cloudflare Worker |
| APIs externas | PubMed E-utilities, ClinicalTrials.gov, NLM MeSH Lookup |

**Sin dependencias externas**: no hay `package.json`, bundlers ni frameworks. Todo corre directamente en el navegador.

---

## Fuentes de datos

| Fuente | Endpoint | Qué aporta |
|--------|----------|-----------|
| **PubMed** (E-utilities) | esearch + esummary | Conteos, publicaciones recientes, tipos, SR/MA |
| **ClinicalTrials.gov** v2 | /studies | Ensayos registrados, estados, fases |
| **NLM MeSH Lookup** | id.nlm.nih.gov/mesh/lookup | Autocompletado de descriptores MeSH (CORS nativo) |

Las llamadas a PubMed y ClinicalTrials.gov pasan por un **Cloudflare Worker** (proxy CORS). Las llamadas MeSH van directamente al API de NLM (soporta CORS).

---

## Iteraciones implementadas

### Iteración 1 — Robustez y UX

- **Caché localStorage** con TTL 15 min (clave = hash djb2 de query + filtros).
- **AbortController**: cada búsqueda cancela la anterior.
- **Debounce** 400 ms en botón Analizar y Enter.
- **Estados UI**: loading (spinner), empty (sugerencias), error (clasificados por tipo).
- **Persistencia**: última búsqueda se restaura al recargar.

### Iteración 2 — Query Builder reproducible

- **Sinónimos** como chips por campo PICO (OR dentro del campo, AND entre campos).
- **Query editable** en textarea con vista previa en tiempo real.
- **Copiar** query al portapapeles.
- **5 ejemplos docentes** precargados que rellenan y auto-ejecutan.
- **Estrategia humana**: visualización de la estructura PICO con etiquetas.

### Iteración 3 — Radar Dashboard

- **3 tarjetas**: PubMed (recientes + histórico), ClinicalTrials (total + activos + completados), Síntesis (SR/MA + clasificación).
- **Gráfico temporal**: barras verticales con publicaciones por año (últimos 5 + actual).
- **Tipos de publicación**: barras horizontales de la muestra.
- **Cuadrante**: scatter SVG posicionando pub recientes vs ensayos activos.
- **Pie de fuentes**: donut SVG con PubMed, ClinicalTrials, SR/MA.
- Datos derivados de **consultas paralelas** (Promise.all, 2 batches).

### Iteración 4 — Resultados accionables + Export + Print

- **Tabla Top 20**: PMID, título (link), año, journal, tipo con tags (SR/MA/RCT/OBS/Review/Other).
- **Filtros por tipo**: botones dinámicos para filtrar la tabla.
- **Export CSV**: descarga con columnas PMID, Title, Authors, Journal, Year, PubDate, PublicationType.
- **Export RIS**: formato compatible con gestores de referencia (Zotero, Mendeley).
- **Print layout**: estilos optimizados para impresión / guardar como PDF.

### Iteración 5 — Modo MeSH-only (estricto)

- **Toggle MeSH-only** en el formulario PICO.
- **Autocomplete** contra NLM MeSH Lookup API (Descriptors + Supplementary Concepts).
- **Chips MeSH** con botones Explode ON/OFF y Major Topic ON/OFF.
- **Query MeSH**: genera `[MeSH Terms]`, `[Majr]`, `:noexp` según opciones.
- **Panel de estrategia MeSH** en resultados mostrando términos, UI, tipo y flags.
- **Caché dedicado 24h** para resoluciones MeSH (prefijo `egr_mesh_`).
- **Persistencia** del estado MeSH (modo + términos seleccionados).

---

## Privacidad

- **No se almacena nada en servidor**. Todo se procesa en el navegador.
- El caché usa `localStorage` del navegador (solo local).
- Las consultas pasan por el Cloudflare Worker (proxy) que no registra datos personales.
- Las consultas MeSH van directamente a NLM (API pública).

---

## Caché

| Tipo | Prefijo | TTL | Contenido |
|------|---------|-----|-----------|
| Resultados | `egr_` | 15 min | HTML renderizado del dashboard |
| MeSH | `egr_mesh_` | 24 h | Arrays de descriptores MeSH |
| Persistencia | `egr_lastSearch` | permanente | Última búsqueda (campos + sinónimos + MeSH) |

Botón **"Limpiar caché"** borra solo entradas `egr_*`.

---

## Límites conocidos

- **PubMed**: máximo 20 publicaciones recientes por consulta (retmax=20).
- **ClinicalTrials.gov**: máximo 25 ensayos por consulta.
- **Año por año**: conteos derivados de `reldate` acumulativo (aproximación).
- **Tipos de publicación**: basados en la muestra de top 20 (no son del total).
- **MeSH-only**: puede perder artículos aún no indexados con MeSH (publicaciones muy recientes).
- **Caché HTML**: un cambio en la lógica de renderizado requiere limpiar caché manualmente.
- **Sin offline**: requiere conexión a internet para las APIs.

---

## CIPM Finder (segunda pestaña)

Módulo independiente para buscar apariciones de un medicamento en los acuerdos publicados de la **Comisión Interministerial de Precios de los Medicamentos (CIPM)**. No comparte estado, caché ni lógica con EvidenceGap Radar.

- **Navegación**: pestañas `EvidenceGap Radar | CIPM Finder` (`js/tabs.js`). El hash `#cipm` abre directamente CIPM Finder; los enlaces reproducibles de Radar (`#q=...`) siguen funcionando igual.
- **Carga diferida**: el módulo y su base de datos solo se cargan al abrir la pestaña por primera vez.
- **Búsqueda**: por principio activo, nombre comercial, código nacional o código ATC; insensible a mayúsculas/acentos; varios términos se combinan con AND; el CN admite puntos o espacios (`000.001`).
- **Resultados**: orden cronológico (más reciente primero por defecto), filtro por tipo de acuerdo (generado a partir de los datos) y ficha desplegable con todos los campos.

### Base de datos local: `data/cipm.json`

**Se genera automáticamente** con `scripts/cipm_extract.py` a partir de los PDF oficiales y las transcripciones Markdown guardadas en `fuentes/`. No se edita a mano.

| Fuente | Unidad de registro | Carácter |
|---|---|---|
| `Acuerdos CIPM <n>` (fuente principal) | Un registro por **expediente** (cada «i) Nombre®» del documento) | Acuerdos de la sesión (incluye denegatorios) |
| `Nota informativa CIPM <mes>` (complementaria) | Un registro por medicamento citado | **Provisional**; solo propuestas positivas |

Campos (schemaVersion 2): `id`, `fuente` (`acuerdos`/`nota`), `provisional`, `cipm`, `fecha`, `bloque`, `apartado`, `tipo` (= bloque · apartado), `nombreComercial`, `principioActivo`, `atc`, `laboratorio`, `codigoNacional` (lista), `huerfano` (solo notas, marca «H*»), `indicacion`, `indicacionObjeto`, `indicacionFinanciada`, `condiciones`, `decision` (primera frase del acuerdo), `acuerdo` (texto completo), `truncado`, `pagina`, `archivo`, `url`.

Criterios:
- **Texto literal**: bloque, apartado, indicaciones y acuerdo se copian del PDF; solo se unen líneas y se quitan cabeceras/pies de página. Textos de más de 4.000 caracteres se recortan (`truncado: true`) y se remite al PDF.
- **Sin precio** (decisión explícita; no se extrae).
- `meta.documentos` lista los PDF procesados; la interfaz lo muestra como «Cobertura». Un «sin resultados» solo es válido dentro de esa cobertura.

### Actualizar los datos

1. Copiar los PDF descargados de sanidad.gob.es a `fuentes/` (nombre libre; el tipo se detecta por el contenido).
2. Opcional: añadir el enlace oficial de cada PDF en `fuentes/fuentes.json` (si falta, la interfaz enlaza la copia local).
3. Ejecutar `python3 scripts/cipm_extract.py` (requiere `pdftotext`, paquete *poppler-utils*). Con `--check` solo valida.

Validaciones del script:
- **Acuerdos**: los expedientes extraídos (bloque, apartado, nombre y página) deben coincidir exactamente con el **índice del propio PDF**; si no, termina con error y no escribe el JSON.
- **Notas**: se comparan los recuentos extraídos con las cifras del primer párrafo («N nuevos medicamentos…», «N nuevas indicaciones de M medicamentos»); las discrepancias se muestran como aviso.
- Un documento de formato no reconocido detiene la extracción (no se generan datos parciales silenciosamente).

### Histórico importado desde Markdown (2020–2024)

Se conservan en `fuentes/` los **69 Markdown aportados**. El generador incorpora
**50 sesiones adicionales** y omite **19 representaciones Markdown de sesiones ya
cubiertas por PDF**, sin duplicar expedientes. La base resultante contiene
**2.216 registros de 71 documentos**; los 595 registros anteriores se conservan.
La cobertura comienza el **4 de febrero de 2020** y mantiene los documentos de
2025–2026 existentes. **No es un histórico completo**: entre las sesiones 198 y
271 faltan las **201, 202, 204, 207 y 220** en las fuentes disponibles.

- Se usa el número y la **fecha de reunión del contenido**, no la fecha del nombre
  de archivo (que puede corresponder a su publicación). Se admite la sesión
  extraordinaria 216.
- `scripts/cipm_markdown.py` reconoce encabezados antiguos, tablas Markdown y
  numeración romana con punto o paréntesis. Contrasta los expedientes con el
  índice cuando existe y comprueba que no se pierdan líneas de principio activo.
  Un fallo impide escribir una base parcial.
- Los PDF tienen preferencia por sesión; una fecha contradictoria detiene la
  importación. Los Markdown originales se conservan también cuando se omiten.
- En los Markdown no se infieren **páginas PDF ni laboratorios** de tablas sin
  alineación fiable. Los campos ausentes se dejan vacíos y los avisos constan en
  `meta.documentos[].avisos`. En la sesión 215, Orkambi y Symkevi no tienen una
  decisión individual extraíble; no se les atribuye la de otro expediente.
- Los enlaces nuevos se identifican como **fuente Markdown aportada**, sin
  presentarlos como PDF oficial. Las fuentes actuales no incluyen sus URL
  oficiales; pueden añadirse en `fuentes/fuentes.json`, sin inventar enlaces.
- La sesión extraordinaria 239 no declara un bloque de aceptación/denegación;
  se muestra «Sin bloque en el documento» y no se clasifica como favorable.

Para actualizar o validar, desde la raíz del repositorio:

```bash
python3 -B scripts/cipm_extract.py --check
python3 -B scripts/cipm_extract.py
python3 -B -m unittest discover -s scripts -p 'test_*.py' -v
```

No se necesita instalar paquetes Python. `pdftotext` sigue siendo necesario para
las fuentes PDF. La importación es local y no consulta las APIs de Radar.

### Vista «Histórico por principio activo»

Agrupa los resultados de la búsqueda por principio activo y muestra cada grupo como una línea temporal de expedientes (orden según el selector).
- Clave de agrupación: **código ATC completo** (7 caracteres) cuando existe, de modo que se reúnen marcas, biosimilares y genéricos de la misma sustancia; si no hay ATC (notas informativas), se une por principio activo normalizado.
- Cabecera del grupo: principio activo, ATC, marcas, rango de fechas y recuento por **bloque literal** del documento (aceptación / denegatorios / notas provisionales). No se interpreta el contenido del acuerdo.
- Color: verde = bloque de precio y financiación o «Acuerdos favorables»; rojo = «Acuerdos denegatorios»; ámbar = nota informativa (provisional).

### Módulos

```
js/tabs.js          Navegación por pestañas (solo muestra/oculta paneles)
js/cipm/index.js    Controlador del módulo (eventos, estado)
js/cipm/data.js     Carga y normalización de data/cipm.json
js/cipm/search.js   Normalización de texto, búsqueda, orden y filtros (funciones puras)
js/cipm/history.js  Agrupación por principio activo para la vista histórico (funciones puras)
js/cipm/render.js   Renderizado HTML escapado de resultados
css/cipm.css        Estilos de pestañas y del módulo (prefijos .app-tab / .cipm-)
data/cipm.json      Base de datos local (generada)
fuentes/            PDF oficiales de la CIPM + fuentes.json (enlaces oficiales, opcional)
scripts/cipm_extract.py  Extracción PDF → data/cipm.json con validación
```

### Búsqueda documental y exportación

El selector «Buscar por» permite consultar el medicamento (incluidos CN y ATC),
las indicaciones documentadas o el número exacto de sesión. En indicaciones,
todos los términos deben coincidir en un mismo campo: indicación objeto,
indicación citada o indicación financiada según el documento. Se puede explorar
por tipo, clase de documento o año de reunión sin escribir una consulta.

El CSV contiene todos los resultados filtrados en el orden seleccionado. Incluye
identificador, origen, provisionalidad, página, enlace oficial y copia local
cuando constan, fecha de actualización de la base y fecha de reunión más reciente
incorporada. La transcripción Markdown se identifica como tal; se conservan los
campos ausentes. Para comprobar la financiación vigente se enlaza al buscador
oficial BIFIMED. La indicación financiada en un expediente describe ese documento.

### Extensiones previstas

Filtros por decisión normalizada y rango de fechas, histórico completo por medicamento, informes públicos de financiación y consulta integrada de financiación vigente. La separación `data` / `search` / `render` permite añadirlas sin tocar EvidenceGap Radar; la actualización automática solo tendría que regenerar `data/cipm.json` con el mismo esquema.

---

## Estructura de archivos

```
index.html          Página principal
styles.css          Todos los estilos (incluyendo print)
js/
  app.js            Lógica principal, estado, eventos
  api.js            Capa HTTP con AbortController
  cache.js          Utilidades de caché localStorage
  report.js         Renderizado del dashboard y tabla
  charts.js         Gráficos CSS/SVG puros
  export.js         Exportación CSV y RIS
  examples.js       5 ejemplos docentes
  mesh.js           Resolución MeSH, autocomplete, query builder MeSH
```

## Comprobación automática de novedades CIPM

El workflow `.github/workflows/cipm-monitor.yml` comprueba diariamente el índice
oficial de Sanidad a las **06:23 UTC** (07:23 en invierno y 08:23 en verano en
España peninsular). GitHub puede retrasar las ejecuciones programadas. También
admite ejecución manual desde **Actions → Novedades CIPM → Run workflow**.

El monitor `scripts/cipm_monitor.py`:

1. Descubre enlaces PDF en el índice de acuerdos y sus páginas de archivo dentro
   del mismo directorio oficial. Si desaparecen los enlaces reconocibles, avisa;
   no interpreta ese cambio como «sin novedades».
2. Descarga los acuerdos nuevos y las notas recientes. Evita una importación
   masiva del histórico: los acuerdos anteriores a la última sesión cargada y
   las notas anteriores a la última fecha cargada no se incorporan por defecto.
3. Guarda huellas SHA-256 en `data/cipm-monitor.json` y vuelve a comprobar las URL
   registradas para detectar revisiones, aunque posteriormente haya sesiones más
   recientes. No puede detectar cambios de documentos históricos que todavía
   no estén registrados. Una nueva URL con contenido idéntico no duplica el PDF.
4. Prepara las fuentes en un directorio temporal y ejecuta el extractor completo.
   Solo aplica el lote al checkout si la validación termina correctamente.
5. Procesa primero las notas nuevas con fecha posterior a la última incorporada.
   Para publicarlas automáticamente, el extractor debe recuperar registros sin
   avisos y deben pasar las pruebas. GitHub guarda las fuentes y el JSON en la
   rama principal y solicita la publicación en GitHub Pages.
6. Los acuerdos, revisiones y otros cambios documentales siguen el circuito de
   revisión. El monitor abre o actualiza un único PR desde
   `automation/cipm-novedades`, una rama reservada para este flujo.

Un formato no reconocido, una discrepancia del índice o un error del proceso
abre o actualiza la incidencia **«CIPM: actualización automática pendiente»**.
Cuando se conoce el documento que falló, incluye su URL oficial. Tras una
comprobación correcta, la incidencia se cierra. La primera ejecución también
puede proponer un PR para inicializar el seguimiento y completar enlaces oficiales,
antes de que aparezcan documentos nuevos.

### Activación y avisos

- Fusionar el PR de esta automatización en la rama predeterminada del repositorio.
  Las tareas programadas solo se ejecutan desde esa rama.
- En **Settings → Actions → General → Workflow permissions**, permitir que GitHub
  Actions cree pull requests. El workflow declara permisos de escritura para
  contenidos, PR e incidencias y usa el `GITHUB_TOKEN` del repositorio; no necesita
  claves personales. Las políticas de la organización pueden limitarlo.
- Habilitar **Issues** en el repositorio y suscribirse desde **Watch → Custom →
  Issues / Pull requests** para recibir los avisos según las preferencias de
  notificación de GitHub. Un fallo de permisos también queda visible en Actions.
- Ejecutar manualmente **Novedades CIPM** una primera vez y revisar el resultado.
  La prueba real contra Sanidad no ha podido realizarse desde el entorno de
  desarrollo por su política de red; los tests cubren el flujo con PDF reales
  existentes y respuestas HTTP simuladas. La URL del índice debe confirmarse en
  esa primera ejecución; si Sanidad la cambia, puede ajustarse `INDEX` en el script.

Para una comprobación local (modifica fuentes y datos si hay un lote válido):

```bash
python3 -B scripts/cipm_monitor.py --report /tmp/cipm-monitor-report.json
```

Requiere acceso HTTPS a `www.sanidad.gob.es`, Python 3 y `pdftotext`; mantiene la
verificación TLS. No recurre a Markdown generado automáticamente ni a servicios
externos de IA. Los límites de descarga y de recorrido del índice impiden que un
cambio de estructura provoque una importación sin límite.
