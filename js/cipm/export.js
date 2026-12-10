import { sourceLinks } from "./render.js";

const headers = [
  "ID", "Demostración", "Documento", "Provisional", "Sesión CIPM", "Fecha reunión",
  "Medicamento", "Principio activo", "ATC", "CN", "Bloque", "Apartado",
  "Indicación objeto", "Indicación citada", "Indicación financiada (documento)",
  "Decisión (extracto)", "Texto recortado", "Página", "URL oficial", "URL copia local",
  "Formato copia local", "Base actualizada", "Corte documental"
];

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function resultsCsv(records, meta, baseUrl) {
  const dates = (Array.isArray(meta.documentos) ? meta.documentos : [])
    .map(doc => doc.fecha).filter(Boolean).sort();
  const cutoff = dates.at(-1);
  const rows = records.map(record => {
    const { official, local } = sourceLinks(record);
    return [
      record.id, record.demo ? "Sí" : "No",
      record.fuente === "nota" ? "Nota informativa" : record.fuente === "acuerdos" ? "Acuerdos CIPM" : "",
      record.provisional ? "Sí" : "No", record.cipm, record.fecha,
      record.nombreComercial, record.principioActivo, record.atc, record.codigoNacional.join(", "),
      record.bloque, record.apartado, record.indicacionObjeto, record.indicacion,
      record.indicacionFinanciada, record.decision, record.truncado ? "Sí" : "No",
      record.pagina, official, local ? new URL(local, baseUrl).href : "",
      local ? (/\.md$/i.test(record.archivo) ? "Transcripción Markdown" : "PDF") : "",
      meta.updated, cutoff
    ];
  });
  return "\uFEFF" + [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
