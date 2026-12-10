// CIPM Finder — controlador del módulo.
// Se inicializa de forma diferida (la primera vez que se abre la pestaña) y
// no comparte estado con EvidenceGap Radar.
import { initCipmActivity } from "./activity.js";
import { loadCipmData } from "./data.js";
import { buildIndex, search, sortRecords, filterByType, typeOptions } from "./search.js";
import { renderResults, renderHistory, renderEmpty, renderIdle, renderFilteredOut, coverageText, renderCoverage, formatDate } from "./render.js";
import { groupByActive } from "./history.js";
import { resultsCsv } from "./export.js";
import { esc } from "../util.js";

let initPromise = null;

/** Inicializa el módulo una sola vez; llamadas posteriores son no-op. */
export function initCipmFinder() {
  if (!initPromise) initPromise = setup();
  return initPromise;
}

async function setup() {
  const $ = (id) => document.getElementById(id);
  const input      = $("cipmQuery");
  const btnSearch  = $("cipmSearch");
  const btnClear   = $("cipmClear");
  const typeSel    = $("cipmType");
  const orderSel   = $("cipmOrder");
  const viewSel    = $("cipmView");
  const scopeSel   = $("cipmScope");
  const sourceSel  = $("cipmSource");
  const yearSel    = $("cipmYear");
  const filterCount = $("cipmFilterCount");
  const exportBtn  = $("cipmExport");
  const out        = $("cipmResults");
  const countEl    = $("cipmCount");
  const statusEl   = $("cipmStatus");
  const demoBanner = $("cipmDemoBanner");
  const metaEl     = $("cipmMeta");
  if (!input || !out) return;

  const state = { data: null, index: [], query: "", tipo: "", order: "desc", view: "list" };

  statusEl.textContent = "Cargando base de datos local…";
  statusEl.classList.remove("hidden");

  try {
    state.data = await loadCipmData();
  } catch (e) {
    statusEl.classList.add("hidden");
    out.innerHTML = `<div class="error-box">No se ha podido cargar la base de datos local del CIPM Finder (${esc(e.message)}).</div>`;
    return;
  }
  statusEl.classList.add("hidden");
  state.index = buildIndex(state.data.records);

  demoBanner.classList.toggle("hidden", !state.data.hasDemo);
  const { meta } = state.data;
  const coverage = coverageText(meta.documentos);
  metaEl.innerHTML = `<p class="cipm-meta-summary">${esc(state.data.records.length.toLocaleString("es-ES"))} registros` +
    (coverage ? ` · ${esc(coverage)}` : "") +
    (meta.updated ? ` · Actualizada el ${esc(formatDate(meta.updated))}` : "") +
    `</p>${renderCoverage(meta.documentos)}`;

  // Tipos de acuerdo presentes en los datos (texto literal; no se presuponen categorías)
  typeSel.innerHTML = `<option value="">Todos los tipos</option>` +
    typeOptions(state.data.records)
      .map(o => `<option value="${esc(o.key)}">${esc(o.label)} (${o.count})</option>`).join("");

  const years = [...new Set(state.data.records.map(r => r.fecha?.slice(0, 4)).filter(Boolean))].sort().reverse();
  for (const year of years) yearSel.add(new Option(year, year));

  const hints = {
    medicine: "Principio activo, nombre comercial, CN o ATC",
    indication: "Ej. dermatitis atópica",
    session: "Ej. 271"
  };
  let hits = [];
  let selectedDocument = "";

  function selectDocument(archivo) {
    clearTimeout(timer);
    input.value = typeSel.value = sourceSel.value = yearSel.value = "";
    scopeSel.value = "medicine";
    selectedDocument = archivo;
    run();
    $("cipmResultsTitle").focus();
  }

  function run() {
    input.placeholder = hints[scopeSel.value];
    state.query = input.value;
    state.tipo = typeSel.value;
    state.order = orderSel.value;
    state.view = viewSel ? viewSel.value : "list";
    const activeFilters = [state.tipo, sourceSel.value, yearSel.value].filter(Boolean).length;
    filterCount.hidden = activeFilters === 0;
    filterCount.textContent = activeFilters ? `${activeFilters} ${activeFilters === 1 ? "activo" : "activos"}` : "";
    hits = [];
    exportBtn.disabled = true;
    if (!state.query.trim() && !activeFilters && !selectedDocument) {
      countEl.textContent = "";
      out.innerHTML = renderIdle(state.data.records.length);
      return;
    }
    const all = state.query.trim()
      ? search(state.index, state.query, scopeSel.value)
      : selectedDocument
        ? state.data.records.filter(record => record.archivo === selectedDocument)
        : state.data.records;
    const filtered = filterByType(all, state.tipo).filter(r =>
      (!sourceSel.value || r.fuente === sourceSel.value) &&
      (!yearSel.value || r.fecha?.startsWith(yearSel.value + "-")));
    hits = sortRecords(filtered, state.order);
    exportBtn.disabled = hits.length === 0;
    const hidden = all.length - hits.length;
    const groups = state.view === "history" && hits.length ? groupByActive(hits, state.order) : null;
    countEl.textContent = [
      selectedDocument ? (all[0]?.fuente === "nota"
        ? `Nota del ${formatDate(all[0].fecha)}` : `Acta CIPM ${all[0]?.cipm}`) : "",
      hits.length ? `${hits.length} ${hits.length === 1 ? "aparición" : "apariciones"}` : "",
      groups ? `${groups.length} principio${groups.length !== 1 ? "s" : ""} activo${groups.length !== 1 ? "s" : ""}` : "",
      hidden ? `${hidden} oculta${hidden !== 1 ? "s" : ""} por los filtros` : ""
    ].filter(Boolean).join(" · ");
    if (hits.length) out.innerHTML = groups ? renderHistory(groups) : renderResults(hits);
    else if (all.length) out.innerHTML = renderFilteredOut(all.length);
    else out.innerHTML = renderEmpty(coverage);
  }

  let timer;
  input.addEventListener("input", () => {
    selectedDocument = "";
    clearTimeout(timer);
    timer = setTimeout(run, 200);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); run(); }
  });
  btnSearch.addEventListener("click", () => { clearTimeout(timer); run(); });
  btnClear.addEventListener("click", () => {
    clearTimeout(timer);
    input.value = typeSel.value = sourceSel.value = yearSel.value = "";
    scopeSel.value = "medicine";
    selectedDocument = "";
    run();
    input.focus();
  });
  for (const select of [scopeSel, sourceSel, yearSel]) select.addEventListener("change", run);
  exportBtn.addEventListener("click", () => {
    clearTimeout(timer);
    run();
    if (!hits.length) return;
    const csv = resultsCsv(hits, meta, document.baseURI);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cipm-resultados.csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  typeSel.addEventListener("change", run);
  orderSel.addEventListener("change", run);
  if (viewSel) viewSel.addEventListener("change", run);

  initCipmActivity($("cipmActivity"), state.data.records, meta.documentos, selectDocument);
  run();
}
