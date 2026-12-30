import { currentLanguage, t } from './i18n'

const messages: Record<string, string> = {
  'No se reconoce la extensión. Elige el formato para abrir el archivo.': 'Unknown extension. Choose the file format to open it.',
  'Motor listo. Selecciona un archivo.': 'Engine ready. Choose a file.',
  'No se pudo iniciar el Worker. Reinicia el motor para intentarlo de nuevo.': 'Could not start the Worker. Restart the engine to try again.',
  'No se pudo cargar el motor WASM. Reinicia el motor para intentarlo de nuevo.': 'Could not load the WASM engine. Restart to try again.',
  'El motor se quedó sin memoria. Reinícialo para intentarlo de nuevo.': 'The engine ran out of memory. Restart to try again.',
  'El motor falló al analizar el archivo. Reinícialo para intentarlo de nuevo.': 'The engine failed to analyze the file. Restart to try again.',
  'El motor tardó demasiado en iniciarse. Puedes reiniciarlo.': 'The engine took too long to start. You can restart it.',
  'Iniciando motor…': 'Starting engine…',
  'El análisis superó 60 segundos. Reinicia el motor para intentarlo de nuevo.': 'Analysis exceeded 60 seconds. Restart the engine to try again.',
  'Aplicando filtros…': 'Applying filters…',
  'Analizando archivo…': 'Analyzing file…',
  'Selecciona un solo archivo.': 'Choose only one file.',
  'El archivo supera el máximo de 100 MiB.': 'The file exceeds 100 MiB.',
  'Leyendo archivo…': 'Reading file…',
  'No se pudo leer el archivo. Comprueba el acceso o selecciona otro.': 'Could not read the file. Check access or choose another.',
  'El archivo no contiene registros.': 'The file contains no records.',
  'El archivo no está codificado en UTF-8.': 'The file is not UTF-8 encoded.',
  'Cabecera CSV inválida: revisa que haya una columna de mensaje y ningún nombre o alias repetido.': 'Invalid CSV header: check that a message column exists and no name or alias is repeated.',
  'Sintaxis CSV inválida: revisa las comillas.': 'Invalid CSV syntax: check the quotation marks.',
  'El archivo contiene registros, pero ninguno es válido.': 'The file contains records, but none are valid.',
  'Filtros no válidos. Usa fechas con zona y un inicio anterior al final.': 'Invalid filters. Use dates with a time zone and a start before the end.',
  'No se pudo analizar el archivo.': 'Could not analyze the file.',
  'Selecciona un archivo, no una carpeta.': 'Choose a file, not a folder.',
  'La búsqueda admite hasta 256 bytes UTF-8.': 'Search supports up to 256 UTF-8 bytes.',
  'Filtros sin aplicar.': 'Filters not applied.',
  'Vista limpia. Selecciona un archivo.': 'View cleared. Choose a file.',
  'Análisis cancelado. Selecciona otro archivo.': 'Analysis canceled. Choose another file.',
  'No se pudo preparar la descarga.': 'Could not prepare the download.',
}
const limits: Record<string, string> = {
  '4 KiB por consulta': '4 KiB per query', '256 bytes de búsqueda': '256 search bytes',
  '64 KiB por línea': '64 KiB per line', '100 MiB por archivo': '100 MiB per file', '500 000 registros': '500,000 records',
  '256 servicios': '256 services', '128 bytes por servicio': '128 bytes per service',
  '64 KiB por campo CSV': '64 KiB per CSV field', '128 columnas': '128 columns', 'entrada': 'input',
}

export function statusCopy(message: string): string {
  if (currentLanguage() === 'es') return message
  const result = /^(CSV|JSONL|Texto plano): (\d+) coincidencias? · (\d+) descartes?\.$/.exec(message)
  if (result) {
    const [, format, hits, rejects] = result
    if (currentLanguage() === 'ja') return (format === 'Texto plano' ? 'プレーンテキスト' : format) + '：' + hits + '件一致 · ' + rejects + '件除外。'
    return (format === 'Texto plano' ? 'Plain text' : format) + ': ' + hits + (hits === '1' ? ' match' : ' matches') +
      ' · ' + rejects + (rejects === '1' ? ' rejected record.' : ' rejected records.')
  }
  const line = /^(.*) Línea (\d+)\.$/.exec(message)
  if (line) return statusCopy(line[1]) + (currentLanguage() === 'ja' ? ' 行：' + line[2] : ' Line ' + line[2] + '.')
  const limit = /^Se superó el límite de (.*)\.$/.exec(message)
  if (limit) return currentLanguage() === 'ja' ? '上限を超えました：' + t(limit[1], limits[limit[1]] ?? limit[1]) : 'Exceeded the limit of ' + (limits[limit[1]] ?? limit[1]) + '.'
  return t(message, messages[message] ?? message)
}

export function investigationCopy(label: string): string {
  if (currentLanguage() === 'es') return label
  if (currentLanguage() === 'ja') return label.replace(/^Intervalo de la gráfica/, 'グラフの区間').replace(/^Contexto del evento \(todos los servicios y niveles\)/, 'イベント前後のログ（全サービス・レベル）').replace(' · inicio ', ' · 開始 ').replace(' → fin UTC', ' → 終了 UTC')
  return label.replace(/^Intervalo de la gráfica/, 'Chart interval')
    .replace(/^Contexto del evento \(todos los servicios y niveles\)/, 'Event context (all services and levels)')
    .replace(' · inicio ', ' · start ').replace(' → fin UTC', ' → end UTC')
}
