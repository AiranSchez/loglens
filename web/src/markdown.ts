import { t } from './i18n'
import type { Query, Report } from './protocol'

export const formatName = { csv: 'CSV', jsonl: 'JSONL', text: 'Texto plano' }
export const diagnosisName = (): Record<string, string> => ({
  BAD_WIDTH: t("Anchura CSV distinta de la cabecera", "CSV row width differs from header"),
  EMPTY_MESSAGE: t("Mensaje vacío o no textual", "Empty or non-text message"),
  BAD_JSON: t("JSON inválido o demasiado anidado", "Invalid or excessively nested JSON"),
  BAD_JSON_OBJECT: t("Se esperaba un objeto JSON", "Expected a JSON object"),
  BAD_TIME: t("Fecha no válida", "Invalid date"),
  BAD_FIELD_TYPE: t("Campo opcional no textual", "Non-text optional field"),
})

// Los datos externos no pueden emitir sintaxis Markdown ni activar autovínculos.
function literal(value: string): string {
  return value.replace(/\r\n|[\r\n]/g, ' ⏎ ').replace(/\t/g, ' ')
    .replace(/[&<>"'\\`*_{}[\]()#+\-.!|~:/=@]/g, character => `&#${character.charCodeAt(0)};`)
}

const table = (headers: string[], rows: (string | number)[][]): string[] => [
  `| ${headers.join(' | ')} |`,
  `| ${headers.map(() => '---').join(' | ')} |`,
  ...rows.map(row => `| ${row.join(' | ')} |`),
]

export function markdown(report: Report, query: Query): string {
  const filters = [
    [t("Nivel", "Level"), query.level], [t("Servicio", "Service"), query.service], [t("Contiene", "Contains"), query.contains],
    [t("Desde UTC (incluido)", "From UTC (inclusive)"), query.fromUtc], [t("Hasta UTC (excluido)", "To UTC (exclusive)"), query.toUtc],
  ]
  return [
    t("# LogLens · Informe", "# LogLens · Report"), '',
    t("Las plantillas y los filtros pueden contener texto sensible. Revisa el informe antes de compartirlo.", "Templates and filters may contain sensitive text. Review the report before sharing."), '',
    `${t("Formato", "Format")}: ${report.format === "text" ? t("Texto plano", "Plain text") : formatName[report.format]}`, '',
    t("## Filtros aplicados", "## Applied filters"), '',
    ...filters.map(([label, value]) => `- ${label}: ${value === '' ? '—' : literal(value)}`), '',
    t("## Resumen", "## Summary"), '',
    `- ${t("Aceptados", "Accepted")}: ${report.accepted}`, `- ${t("Descartados", "Rejected")}: ${report.rejected}`,
    `- ${t("Avisos", "Notices")}: ${report.warningCount}`, `- ${t("Coincidencias", "Matches")}: ${report.matched}`,
    `- ${t("Sin fecha entre las coincidencias", "Undated matches")}: ${report.undated}`, '',
    ...(report.matched === 0 ? [t("No hay coincidencias con estos filtros.", "No matches for these filters."), ''] : []),
    ...(report.httpDerived ? [t("Clasificación HTTP inferida: ", "Inferred HTTP classification: ") + report.httpDerived + t(" registros de acceso (1xx–3xx INFO, 4xx WARN, 5xx ERROR); no son niveles emitidos por la aplicación.", " access records (1xx–3xx INFO, 4xx WARN, 5xx ERROR); not application-emitted levels."), ''] : []),
    t("- Repeticiones adicionales: ", "- Additional repetitions: ") + (report.matched - report.groupCount), '',
    ...(report.routineCount ? [`- ${t("Rutina probable (agrupada, no descartada)", "Probable routine (grouped, not discarded)")}: ${report.routineCount} ${t("registros en", "records in")} ${report.routineGroupCount} ${t("patrones.", "patterns.")}`,
      `- ${t("Otros registros", "Other records")}: ${report.matched - report.routineCount}.`, ''] : []),
    t("## Hallazgos prioritarios", "## Priority findings"), '',
    ...(!report.findings.length ? [t("No hay errores ni advertencias reconocidos en la selección.", "No recognized errors or warnings in the selection.") + (report.levels.find(x => x.name === 'UNKNOWN')?.count ? t(" Hay registros de nivel desconocido; no se puede descartar que contengan incidencias.", " Some records have an unknown level; incidents cannot be ruled out.") : '')] :
      report.findings.map(({ group, sample }) =>
        `- ${group.level} · ${literal(group.service)} · ${group.count} ${t("registros", "records")}: ${literal(sample)}`)), '',
    ...(report.findingCount > report.findings.length ? [`${t("Se muestran", "Showing")} ${report.findings.length} ${t("de", "of")} ${report.findingCount} ${t("grupos de incidencias; aplica filtros para acotar el informe.", "incident groups; apply filters to narrow the report.")}`, ''] : []),
    ...(report.firstUtc && report.lastUtc ? [`${t("Periodo observado (UTC)", "Observed period (UTC)")}: ${report.firstUtc} – ${report.lastUtc}.`, ''] : []),
    ...(report.coverage ? [`${t("Cobertura de la exportación", "Export coverage")}: ${literal(report.coverage)}.`, ''] : []),
    ...(report.storyIncidentCount ? [
      t("## Correlación de incidencias", "## Incident correlation"), '',
      t("- Grupos vinculados: ", "- Linked groups: ") + report.storyCorrelatedIncidents,
      t("- Registros con ID sin pareja: ", "- Records with unmatched ID: ") + report.storySingleIdIncidents,
      t("- Registros sin identificador: ", "- Records without identifier: ") + report.storyUnlinkedIncidents,
      t("- Grupos con recuperación registrada: ", "- Groups with recovery recorded: ") + report.storyRecoveredCount, '',
      t("Recuentos de grupos, no incidentes físicos independientes. La recuperación se basa en una señal positiva explícita posterior a la última incidencia de la selección.", "Counts of groups, not independent physical incidents. Recovery is based on an explicit positive signal after the last incident in the selection."), '',
    ] : []),
    t("Las frecuencias cuentan registros, no operaciones únicas ni causas raíz demostradas.", "Counts represent records, not unique operations or proven root causes."), '',
    t("## Niveles", "## Levels"), '', ...table([t("Nivel", "Level"), t("Coincidencias", "Matches")], report.levels.map(x => [x.name, x.count])), '',
    t("## Servicios", "## Services"), '', ...table([t("Servicio", "Service"), t("Coincidencias", "Matches")], report.services.map(x => [literal(x.name), x.count])), '',
    `## ${t("Grupos", "Groups")} · ${report.groups.length} ${t("de", "of")} ${report.groupCount}`, '',
    ...(!report.groups.length ? [t("No hay grupos.", "No groups.")] : table(
      [t("Nivel", "Level"), t("Servicio", "Service"), t("Plantilla", "Template"), t("Coincidencias", "Matches"), t("Línea", "Line"), t("Primera UTC", "First UTC"), t("Última UTC", "Last UTC")],
      report.groups.map(g => [g.level, literal(g.service), literal(g.template) + (g.truncated ? t(" … (recortada)", " … (truncated)") : ''),
        g.count, g.sampleLine, g.firstUtc ?? '—', g.lastUtc ?? '—']),
    )), '',
    `## ${t("Cronología UTC · intervalos de", "UTC timeline · intervals of")} ${report.bucketMinutes} min`, '',
    ...(!report.timeline.length ? [t("No hay registros con fecha.", "No timestamped records.")] : table(
      [t("Inicio UTC", "UTC start"), t("Registros", "Records"), 'WARN', 'ERROR', 'FATAL'],
      report.timeline.map(b => [b.startUtc + (b.clipped ? t(" (borde recortado)", " (clipped edge)") : ''), b.count, b.warn, b.error, b.fatal]),
    )), '',
    ...(report.diagnostics.length ? [t("## Ejemplos de avisos y descartes", "## Examples of notices and rejected records"), '', ...table(
      [t("Diagnóstico", "Diagnostic"), t("Línea", "Line"), 'Byte'],
      report.diagnostics.map(d => [diagnosisName()[d.code], d.line ?? '—', d.byteOffset ?? '—']),
    ), ''] : []),
  ].join('\n')
}
