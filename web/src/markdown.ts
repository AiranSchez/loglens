import type { Query, Report } from './protocol'

export const formatName = { csv: 'CSV', jsonl: 'JSONL', text: 'Texto plano' }
export const diagnosisName: Record<string, string> = {
  BAD_WIDTH: 'Anchura CSV distinta de la cabecera',
  EMPTY_MESSAGE: 'Mensaje vacío o no textual',
  BAD_JSON: 'JSON inválido o demasiado anidado',
  BAD_JSON_OBJECT: 'Se esperaba un objeto JSON',
  BAD_TIME: 'Fecha no válida',
  BAD_FIELD_TYPE: 'Campo opcional no textual',
}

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
    ['Nivel', query.level], ['Servicio', query.service], ['Contiene', query.contains],
    ['Desde UTC (incluido)', query.fromUtc], ['Hasta UTC (excluido)', query.toUtc],
  ]
  return [
    '# LogLens · Informe', '',
    'Las plantillas y los filtros pueden contener texto sensible. Revisa el informe antes de compartirlo.', '',
    `Formato: ${formatName[report.format]}`, '',
    '## Filtros aplicados', '',
    ...filters.map(([label, value]) => `- ${label}: ${value === '' ? '—' : literal(value)}`), '',
    '## Resumen', '',
    `- Aceptados: ${report.accepted}`, `- Descartados: ${report.rejected}`,
    `- Avisos: ${report.warningCount}`, `- Coincidencias: ${report.matched}`,
    `- Sin fecha entre las coincidencias: ${report.undated}`, '',
    ...(report.matched === 0 ? ['No hay coincidencias con estos filtros.', ''] : []),
    '- Repeticiones adicionales: ' + (report.matched - report.groupCount), '',
    ...(report.routineCount ? [`- Rutina probable (agrupada, no descartada): ${report.routineCount} registros en ${report.routineGroupCount} patrones.`,
      `- Otros registros: ${report.matched - report.routineCount}.`, ''] : []),
    '## Hallazgos prioritarios', '',
    ...(!report.findings.length ? ['No hay errores ni advertencias reconocidos en la selección.' + (report.levels.find(x => x.name === 'UNKNOWN')?.count ? ' Hay registros de nivel desconocido; no se puede descartar que contengan incidencias.' : '')] :
      report.findings.map(({ group, sample }) =>
        `- ${group.level} · ${literal(group.service)} · ${group.count} registros: ${literal(sample)}`)), '',
    ...(report.findingCount > report.findings.length ? [`Se muestran ${report.findings.length} de ${report.findingCount} grupos de incidencias; aplica filtros para acotar el informe.`, ''] : []),
    ...(report.firstUtc && report.lastUtc ? [`Periodo observado (UTC): ${report.firstUtc} – ${report.lastUtc}.`, ''] : []),
    ...(report.coverage ? [`Cobertura de la exportación: ${literal(report.coverage)}.`, ''] : []),
    'Las frecuencias cuentan registros, no operaciones únicas ni causas raíz demostradas.', '',
    '## Niveles', '', ...table(['Nivel', 'Coincidencias'], report.levels.map(x => [x.name, x.count])), '',
    '## Servicios', '', ...table(['Servicio', 'Coincidencias'], report.services.map(x => [literal(x.name), x.count])), '',
    `## Grupos · ${report.groups.length} de ${report.groupCount}`, '',
    ...(!report.groups.length ? ['No hay grupos.'] : table(
      ['Nivel', 'Servicio', 'Plantilla', 'Coincidencias', 'Línea', 'Primera UTC', 'Última UTC'],
      report.groups.map(g => [g.level, literal(g.service), literal(g.template) + (g.truncated ? ' … (recortada)' : ''),
        g.count, g.sampleLine, g.firstUtc ?? '—', g.lastUtc ?? '—']),
    )), '',
    `## Cronología UTC · intervalos de ${report.bucketMinutes} min`, '',
    ...(!report.timeline.length ? ['No hay registros con fecha.'] : table(
      ['Inicio UTC', 'Registros', 'WARN', 'ERROR', 'FATAL'],
      report.timeline.map(b => [b.startUtc + (b.clipped ? ' (borde recortado)' : ''), b.count, b.warn, b.error, b.fatal]),
    )), '',
    ...(report.diagnostics.length ? ['## Ejemplos de avisos y descartes', '', ...table(
      ['Diagnóstico', 'Línea', 'Byte'],
      report.diagnostics.map(d => [diagnosisName[d.code], d.line ?? '—', d.byteOffset ?? '—']),
    ), ''] : []),
  ].join('\n')
}
