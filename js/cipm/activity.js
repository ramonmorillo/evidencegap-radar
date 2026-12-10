import { esc } from "../util.js";
import { blockKind } from "./history.js";
import { formatDate, sourceLinks } from "./render.js";

const GROUPS = [
  ["pos", "Precio y financiación / favorables"],
  ["neg", "Bloque denegatorio"],
  ["otro", "Otros bloques"]
];

export function initCipmActivity(panel, records, documents, showDocument) {
  const sources = new Map();
  for (const record of records) {
    if (record.demo || !record.archivo) continue;
    if (!sources.has(record.archivo)) sources.set(record.archivo, []);
    sources.get(record.archivo).push(record);
  }

  const docs = (Array.isArray(documents) ? documents : []).flatMap(doc => {
    const matches = sources.get(`fuentes/${doc.archivo}`);
    if (!matches?.length || !matches[0].fecha) return [];
    const record = matches[0];
    const counts = { pos: 0, neg: 0, otro: 0 };
    if (record.fuente === "acuerdos") {
      for (const item of matches) counts[blockKind(item)]++;
    }
    return [{ record, counts, total: matches.length }];
  }).sort((a, b) => b.record.fecha.localeCompare(a.record.fecha));

  const meetings = docs.filter(d => d.record.fuente === "acuerdos");
  const latest = [docs.find(d => d.record.fuente === "nota"), meetings[0]].filter(Boolean);
  if (!latest.length) return;

  const recent = panel.querySelector(".cipm-recent");
  recent.innerHTML = latest.map(({ record, total }) => {
    const note = record.fuente === "nota";
    const links = sourceLinks({ ...record, pagina: null });
    const label = note ? "Nota informativa" : `Acta · sesión ${record.cipm}`;
    return `<article class="cipm-recent-doc">
      <h3>${esc(label)}</h3>
      <p>${esc(formatDate(record.fecha))}${note ? ' · <span class="cipm-prov-badge">Provisional</span>' : ""}</p>
      <button type="button" class="secondary" data-document="${esc(record.archivo)}">
        ${note ? "Ver menciones" : "Ver registros"} (${total})
      </button>
      ${links.official || links.local ? `<a href="${esc(links.official || links.local)}" target="_blank" rel="noopener noreferrer">${links.official ? "Fuente oficial" : "Copia local"}</a>` : ""}
    </article>`;
  }).join("");

  const yearSelect = panel.querySelector("#cipmActivityYear");
  const chart = panel.querySelector(".cipm-meetings");
  const years = [...new Set(meetings.map(d => d.record.fecha.slice(0, 4)))];
  for (const year of years) yearSelect.add(new Option(year, year));

  function renderChart() {
    const rows = meetings.filter(d => d.record.fecha.startsWith(`${yearSelect.value}-`));
    const max = Math.max(1, ...rows.map(d => d.total));
    const total = rows.reduce((acc, d) => acc + d.total, 0);
    panel.querySelector(".cipm-activity-total").textContent =
      `${total} registros de ${rows.length} ${rows.length === 1 ? "acta incorporada" : "actas incorporadas"}`;
    chart.innerHTML = rows.map(({ record, counts, total }) => {
      const description = GROUPS.map(([key, label]) => `${label}: ${counts[key]}`).join(" · ");
      return `<li><button type="button" class="cipm-meeting" data-document="${esc(record.archivo)}">
        <span class="cipm-meeting-date"><strong>CIPM ${esc(record.cipm)}</strong> · ${esc(formatDate(record.fecha))}</span>
        <span class="cipm-meeting-count">${total} registros</span>
        <span class="cipm-meeting-bar" aria-hidden="true">${GROUPS.map(([key]) =>
          `<span class="cipm-segment is-${key}" style="width:${100 * counts[key] / max}%"></span>`).join("")}</span>
        <span class="cipm-meeting-breakdown">${esc(description)}</span>
      </button></li>`;
    }).join("");
  }

  panel.querySelector(".cipm-activity-chart").hidden = !years.length;
  panel.querySelector(".cipm-activity-legend").innerHTML = GROUPS.map(([key, label]) =>
    `<li><span class="cipm-segment is-${key}" aria-hidden="true"></span>${esc(label)}</li>`).join("");
  yearSelect.addEventListener("change", renderChart);
  panel.addEventListener("click", event => {
    const button = event.target.closest("button[data-document]");
    if (button) showDocument(button.dataset.document);
  });
  renderChart();
  panel.hidden = false;
}
