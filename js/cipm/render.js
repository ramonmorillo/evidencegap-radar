// CIPM Finder — renderizado de resultados (HTML escapado).
import { esc } from "../util.js";
import { blockKind } from "./history.js";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function formatDate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const NA = `<span class="cipm-na">No disponible</span>`;
const val = (v) => (v === null || v === undefined || v === "" ? NA : esc(v));

export function demoBadge() {
  return `<span class="cipm-demo-badge" title="Registro ficticio: no corresponde a ningún acuerdo real">Datos de demostración</span>`;
}

/** Etiqueta visual del bloque. El texto mostrado es siempre el literal del documento. */
function blockClass(r) {
  const k = blockKind(r);
  return k === "otro" ? "" : `is-${k}`;
}

function sourceLabel(r) {
  if (r.fuente === "nota") return "Nota informativa";
  return r.cipm ? `CIPM ${r.cipm}` : "CIPM";
}

export function sourceLinks(r) {
  const page = r.pagina ? `#page=${r.pagina}` : "";
  return {
    official: r.url ? (page ? r.url.split("#")[0] + page : r.url) : "",
    local: r.archivo ? r.archivo + (/\.md$/i.test(r.archivo) ? "" : page) : ""
  };
}

function docLink(r) {
  const markdown = /\.md$/i.test(r.archivo || "");
  const links = sourceLinks(r);
  const pTxt = r.pagina ? ` (p. ${r.pagina})` : "";
  // #page=N lo interpretan la mayoría de visores PDF de navegador
  if (r.url) {
    const local = r.archivo
      ? `<small class="cipm-muted"> · <a href="${esc(links.local)}" target="_blank" rel="noopener">copia local</a></small>`
      : "";
    return `<a href="${esc(links.official)}" target="_blank" rel="noopener noreferrer">Abrir documento oficial${pTxt}</a>${local}`;
  }
  if (r.archivo) {
    return `<a href="${esc(links.local)}" target="_blank" rel="noopener">${markdown ? "Abrir fuente Markdown" : "Abrir PDF"}${pTxt}</a>
      <small class="cipm-muted"> · ${markdown ? "transcripción aportada en Markdown; cotejar con el documento oficial" : "copia local del documento publicado por el Ministerio"}</small>`;
  }
  return r.demo
    ? `<span class="cipm-na">Sin documento (registro de demostración)</span>`
    : `<span class="cipm-na">Enlace no disponible</span>`;
}

/** Bloque de texto literal largo (conserva saltos de línea). */
function textBlock(label, text) {
  if (!text) return "";
  return `<div class="cipm-extract"><div class="cipm-extract-label">${esc(label)}</div><p>${esc(text)}</p></div>`;
}

export function resultCard(r) {
  const title = r.nombreComercial || r.principioActivo;
  const cn = r.codigoNacional.length ? r.codigoNacional.map(esc).join(", ") : null;
  const cls = blockClass(r);
  return `
  <details class="cipm-result ${cls}${r.demo ? " is-demo" : ""}">
    <summary>
      <div class="cipm-result-title">${val(title)}</div>
      ${r.principioActivo && r.nombreComercial ? `<div class="cipm-result-ingredient">${esc(r.principioActivo)}</div>` : ""}
      <div class="cipm-result-head">
        ${r.atc ? `<span class="cipm-atc">${esc(r.atc)}</span>` : ""}
        <span class="cipm-num">${esc(sourceLabel(r))}</span>
        <span class="cipm-date">${r.fecha ? esc(formatDate(r.fecha)) : NA}</span>
      </div>
      <div class="cipm-result-tags">
        ${r.bloque && r.fuente !== "nota" ? `<span class="cipm-block ${cls}">${esc(r.bloque)}</span>` : ""}
        ${r.apartado && r.fuente !== "nota" ? `<span class="cipm-type">${esc(r.apartado)}</span>` : ""}
        ${r.provisional ? `<span class="cipm-prov-badge" title="Las notas informativas solo recogen propuestas positivas y tienen carácter provisional">Provisional</span>` : ""}
        ${r.huerfano ? `<span class="cipm-type" title="Marcado con H* en la nota informativa">Huérfano</span>` : ""}
        ${r.demo ? demoBadge() : ""}
      </div>
      ${r.decision ? `<div class="cipm-result-decision">${esc(r.decision)}</div>` : ""}
    </summary>
    <div class="cipm-result-body">
      <div class="cipm-result-source"><strong>Documento fuente</strong> ${docLink(r)}</div>
      ${textBlock("Acuerdo (texto literal)", r.acuerdo) || textBlock("Decisión (extracto)", r.decision)}
      ${textBlock("Indicación objeto del expediente", r.indicacionObjeto)}
      ${textBlock(r.fuente === "nota" ? "Indicación" : "Indicación terapéutica autorizada", r.indicacion)}
      ${textBlock("Indicación terapéutica financiada", r.indicacionFinanciada)}
      <details class="cipm-record-data">
        <summary>Datos del expediente</summary>
        <dl class="cipm-dl">
          <dt>Documento</dt><dd>${r.fuente === "nota" ? "Nota informativa (provisional)" : r.cipm ? `Acuerdos CIPM, sesión ${esc(r.cipm)}` : NA}</dd>
          <dt>Fecha de la sesión</dt><dd>${r.fecha ? esc(formatDate(r.fecha)) + ` <small>(${esc(r.fecha)})</small>` : NA}</dd>
          <dt>Bloque</dt><dd>${val(r.bloque)}</dd>
          <dt>Apartado</dt><dd>${val(r.apartado)}</dd>
          <dt>Nombre comercial</dt><dd>${val(r.nombreComercial)}</dd>
          <dt>Principio activo</dt><dd>${val(r.principioActivo)}</dd>
          <dt>Código ATC</dt><dd>${val(r.atc)}</dd>
          <dt>Laboratorio</dt><dd>${val(r.laboratorio)}</dd>
          <dt>Código nacional</dt><dd>${cn ? cn : NA}</dd>
          <dt>Prescripción y dispensación</dt><dd>${val(r.condiciones)}</dd>
          <dt>Página</dt><dd>${r.pagina ? esc(r.pagina) : NA}</dd>
        </dl>
      </details>
      ${textBlock("Extracto", r.extracto)}
      ${r.truncado ? `<p class="cipm-muted cipm-trunc">Algún texto se ha recortado por su extensión ([…]). Consulta el documento fuente para el texto completo.</p>` : ""}
    </div>
  </details>`;
}

export function renderResults(records) {
  return `<div class="cipm-results-list">${records.map(resultCard).join("")}</div>`;
}

/** Vista histórico: un bloque por principio activo con su línea temporal. */
export function renderHistory(groups) {
  return `<div class="cipm-history">${groups.map(historyGroup).join("")}</div>`;
}

function historyGroup(g) {
  const n = g.records.length;
  const range = g.primera && g.ultima
    ? (g.primera === g.ultima ? formatDate(g.primera) : `${formatDate(g.primera)} – ${formatDate(g.ultima)}`)
    : "";
  const parts = [
    g.counts.pos ? `<span class="cipm-block is-pos">${g.counts.pos} en acuerdos de precio y financiación (aceptación)</span>` : "",
    g.counts.neg ? `<span class="cipm-block is-neg">${g.counts.neg} en acuerdos denegatorios</span>` : "",
    g.counts.nota ? `<span class="cipm-prov-badge">${g.counts.nota} en notas informativas</span>` : "",
    g.counts.otro ? `<span class="cipm-block">${g.counts.otro} en otros apartados</span>` : ""
  ].filter(Boolean).join(" ");
  const timeline = g.records.map((r, i) => {
    const year = r.fecha?.slice(0, 4) || "Sin fecha";
    const previousYear = g.records[i - 1]?.fecha?.slice(0, 4) || "Sin fecha";
    const heading = i === 0 || year !== previousYear ? `<h4 class="cipm-timeline-year">${esc(year)}</h4>` : "";
    return `<li class="cipm-tl-item ${blockClass(r)}">${heading}<div class="cipm-timeline-entry"><span class="cipm-tl-dot" aria-hidden="true"></span>${resultCard(r)}</div></li>`;
  }).join("");
  return `
  <section class="cipm-hgroup">
    <div class="cipm-hgroup-head">
      <h3 class="cipm-hgroup-title">${g.principios.map(esc).join(" / ") || "Principio activo no disponible"}
        ${g.atc.map(a => `<span class="cipm-atc">${esc(a)}</span>`).join(" ")}</h3>
      <div class="cipm-hgroup-meta">${n} aparicion${n !== 1 ? "es" : ""}${range ? ` · ${esc(range)}` : ""}
        ${g.marcas.length ? ` · ${g.marcas.map(esc).join(", ")}` : ""}</div>
      <div class="cipm-hgroup-counts">${parts}</div>
    </div>
    <ol class="cipm-timeline">
      ${timeline}
    </ol>
  </section>`;
}

export function renderEmpty(coverage) {
  return `<div class="empty-state cipm-empty"><p><b>Sin resultados</b></p>
    <p>La búsqueda no tiene coincidencias en la base de datos disponible.</p>
    ${coverage ? `<p class="cipm-muted cipm-coverage-note">Documentos incorporados: ${esc(coverage)}. Que no aparezca no implica que el medicamento no haya pasado por la CIPM fuera de esos documentos.</p>` : ""}</div>`;
}

export function renderFilteredOut(n) {
  return `<div class="empty-state cipm-empty"><p><b>Sin resultados con este filtro</b></p>
    <p>Hay ${n} registro${n !== 1 ? "s" : ""} antes de aplicar los filtros. Ajusta el tipo de acuerdo, el documento o el año.</p></div>`;
}

export function renderIdle(total) {
  return `<div class="cipm-idle">Introduce un término o selecciona un filtro para explorar la base documental.
    <span class="cipm-idle-count">${total} registro${total !== 1 ? "s" : ""} en la base de datos local.</span></div>`;
}

/** Resumen breve, también para los estados sin resultados. */
export function coverageText(docs) {
  if (!Array.isArray(docs) || !docs.length) return "";
  return [["acuerdos", "Actas"], ["nota", "Notas provisionales"]]
    .map(([type, label]) => {
      const entries = docs.filter(doc => doc.tipo === type);
      if (!entries.length) return "";
      const dates = entries.map(doc => doc.fecha).filter(Boolean).sort();
      const first = dates[0];
      const last = dates.at(-1);
      const range = first === last ? formatDate(first) : `${formatDate(first)}–${formatDate(last)}`;
      return `${label}: ${entries.length}${range ? ` (${range})` : ""}`;
    }).filter(Boolean).join(" · ");
}

/** Cobertura agrupada por año, visible solo cuando se solicita. */
export function renderCoverage(docs) {
  if (!Array.isArray(docs) || !docs.length) return "";
  const years = new Map();
  for (const doc of docs) {
    const year = doc.fecha?.slice(0, 4) || "Sin fecha";
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(doc);
  }
  const rows = [...years.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([year, entries]) => {
    const sessions = entries.filter(d => d.tipo === "acuerdos").map(d => d.cipm)
      .sort((a, b) => String(a).localeCompare(String(b), "es", { numeric: true }));
    const notes = entries.filter(d => d.tipo === "nota").map(d => formatDate(d.fecha));
    const text = [sessions.length ? `Sesiones ${sessions.join(", ")}` : "",
      notes.length ? `Notas informativas: ${notes.join(", ")}` : ""].filter(Boolean).join(". ");
    return `<li><strong>${esc(year)}</strong><span>${esc(text)}</span></li>`;
  }).join("");
  return `<details class="cipm-coverage"><summary>Ver cobertura documental</summary>
    <ul>${rows}</ul><p>La cobertura se limita a los documentos incorporados; no representa un histórico completo.</p></details>`;
}
