import { t, locale, currentLanguage, setLanguage } from './i18n'
import { statusCopy, investigationCopy } from './status-copy'
import { demoFile, demoBytes } from './demo'
import './styles.css'
import './pulse-workbench.css'
import './pulse-motion.css'
import { preference, savePreference, applyPalette } from './preferences'
import { formatName, markdown } from './markdown'
import { buildBrief, renderBrief, briefText, briefHtml, type Brief } from './brief'
import { renderBriefImage, briefPng } from './brief-image'
import { isFormat, levels, maxFile, type Command, type DomainFailure, type Format,
  type Query, type Reply, type Report, type StoryMode, type EngineTiming, type Filters, type InvestigationWindow } from './protocol'
import { disposeActivityCharts, renderReport } from './render'

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const file = byId<HTMLInputElement>('file')
const format = byId<HTMLSelectElement>('format')
const status = byId('status')
const drop = byId('drop')
const theme = byId<HTMLButtonElement>('theme')
const demo = byId<HTMLButtonElement>('demo')
const language = byId<HTMLSelectElement>('language')
const palette = byId<HTMLSelectElement>('palette')
const filtersPanel = byId<HTMLDetailsElement>('filters-panel')
const filters = byId<HTMLFormElement>('filters')
const level = byId<HTMLSelectElement>('level')
const service = byId<HTMLSelectElement>('service')
const contains = byId<HTMLInputElement>('contains')
const from = byId<HTMLInputElement>('from')
const to = byId<HTMLInputElement>('to')
const apply = byId<HTMLButtonElement>('apply')
const resetFilters = byId<HTMLButtonElement>('reset-filters')
const clear = byId<HTMLButtonElement>('clear')
const cancel = byId<HTMLButtonElement>('cancel')
const retry = byId<HTMLButtonElement>('retry')
const download = byId<HTMLButtonElement>('download')
const briefOpen = byId<HTMLButtonElement>('brief-open')
const briefDialog = byId<HTMLDialogElement>('brief-dialog')
const briefDetails = byId<HTMLInputElement>('brief-details')
const briefPreview = byId('brief-preview')
const briefCanvas = byId<HTMLCanvasElement>('brief-image')
const briefTextual = byId<HTMLDetailsElement>('brief-textual')
const briefPngButton = byId<HTMLButtonElement>('brief-png')
const briefWarning = byId('brief-warning')
const briefStatus = byId('brief-status')
let currentBrief: Brief | undefined
const results = byId('results')
const view = byId('report')
const previousResult = byId('previous-result')
const metrics = byId('import-metrics')
const engineTime = byId('engine-time')
const throughput = byId('engine-throughput')
const progressPanel = byId('analysis-progress')
const progressLabel = byId('progress-stage')
const progressBar = byId<HTMLProgressElement>('progress-bar')
const engineCalls = byId('engine-calls')
const fileSize = byId('file-size')
const fileName = byId('file-name')
const lastQueryTime = byId('last-query-time')
const investigationPanel = byId('investigation')
const investigationLabel = byId('investigation-label')
const restoreInvestigation = byId<HTMLButtonElement>('restore-investigation')

interface Session {
  worker: Worker
  id: number
  sequence: number
  ready: boolean
  reading: boolean
  reader?: FileReader
  stage?: "read" | "copy" | "analyze" | "validate"
  readPercent?: number
  opened?: Format
  pending?: number
  query?: Query
  timer: number
  firstTiming?: EngineTiming
  firstRecords?: number
}

const levelName = (name: string) => name === 'UNKNOWN' ? t('Desconocido','Unknown') : name
const encoder = new TextEncoder()
const unknownFormat = 'No se reconoce la extensión. Elige el formato para abrir el archivo.'
let session: Session | undefined
let lastSession = 0
let source: File | undefined
const demoFiles = new WeakSet<File>()
const pendingDemoBytes = new WeakMap<File, ArrayBuffer>()
let report: Report | undefined
let applied: Query | undefined
let failed = false
let downloadError = false
let waitingFormat = false
let groupLine = 0
let groupByCorrelation = false
let groupByTrace = false
let investigation: { filters: Filters; mode: StoryMode; label: string; target: string } | undefined
let scrollInvestigation = false
let storyDetail = false
let restoreStoryFocus = 0
let page = 0
let detailLine = 0
let storyPage = 0
let storyMode: StoryMode = "auto"
let downloadURL: string | undefined
let lastTiming: EngineTiming | undefined

let lastStatus = 'Iniciando motor…'
function announce(message: string, error = false): void {
  lastStatus = message
  status.textContent = statusCopy(message)
  status.toggleAttribute('data-error', error)
}

function selectOptions(select: HTMLSelectElement, items: readonly string[], label: (s: string) => string): void {
  const old = select.value
  select.replaceChildren(new Option(t('Todos','All'), ''), ...items.map(name => new Option(label(name), name)))
  if (items.includes(old)) select.value = old
}
selectOptions(level, levels, levelName)
selectOptions(service, [], name => name)

function queryFor(chosen: Format): Query {
  return {
    version: 1, format: chosen, level: level.value, service: service.value,
    contains: contains.value, fromUtc: from.value.trim(), toUtc: to.value.trim(), groupLine, groupByCorrelation, groupByTrace, page, detailLine, storyPage, storyMode,
  }
}

function busy(): boolean {
  return Boolean(session && (!session.ready || session.reading || session.pending !== undefined))
}

function filtersChanged(): boolean {
  return applied === undefined || JSON.stringify(applied) !== JSON.stringify(queryFor(applied.format))
}

function paintProgress(): void {
  const working = session
  progressPanel.hidden = !working || !working.stage || !busy()
  if (!working?.stage || progressPanel.hidden) return
  const labels = {
    read: t('Lectura del archivo', 'Reading file'),
    copy: t('Preparando memoria WASM', 'Preparing WASM memory'),
    analyze: t('Motor Blood en ejecución', 'Blood engine running'),
    validate: t('Validando el resultado', 'Validating result'),
  }
  if (working.stage === 'read' && working.readPercent !== undefined) {
    progressBar.value = working.readPercent
    progressLabel.textContent = labels.read + ' · ' + Math.floor(working.readPercent) + '%'
  } else {
    progressBar.removeAttribute('value')
    progressLabel.textContent = labels[working.stage]
  }
}

function updateControls(): void {
  const working = busy()
  paintProgress()
  file.disabled = !session?.ready
  demo.disabled = !session?.ready || working
  byId('picker-caption').textContent = source ? t('Cambiar archivo','Change file') : t('Seleccionar archivo','Choose file')
  drop.classList.toggle('has-report', Boolean(report))
  byId('sample-indicator').hidden = !report || !source || !demoFiles.has(source)
  cancel.hidden = !working
  clear.hidden = !source && !report
  retry.hidden = session !== undefined
  apply.disabled = working || !session?.opened
  resetFilters.disabled = apply.disabled
  restoreInvestigation.disabled = working
  const stale = working || failed || filtersChanged()
  previousResult.hidden = !report || !stale
  download.disabled = !report || stale || downloadError
  briefOpen.disabled = !report || stale
  if (briefOpen.disabled && briefDialog.open) briefDialog.close()
  view.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('[data-explorer]').forEach(button => {
    button.disabled = working || stale || failed || button.dataset.boundary === 'true'
  })
}

function releaseDownload(): void {
  if (!downloadURL) return
  URL.revokeObjectURL(downloadURL)
  downloadURL = undefined
}

function discard(keepAlive = false): void {
  const current = session
  const graceful = keepAlive && current?.ready && !current.reading && current.pending === undefined
  session = undefined
  if (current) {
    clearTimeout(current.timer)
    current.reader?.abort()
    if (graceful) {
      const message: Command = { version: 1, sessionId: current.id,
        requestId: current.sequence + 1, type: 'close' }
      current.worker.postMessage(message)
      window.setTimeout(() => current.worker.terminate(), 250)
    } else {
      current.worker.terminate()
    }
  }
  source = undefined
  file.value = ''
  waitingFormat = false
  clearReport()
}

function clearReport(): void {
  if (briefDialog.open) briefDialog.close()
  currentBrief = undefined
  briefPreview.replaceChildren()
  clearBriefImage()
  lastTiming = undefined
  metrics.hidden = true
  investigation = undefined
  scrollInvestigation = false
  investigationPanel.hidden = true
  lastQueryTime.hidden = true
  engineTime.textContent = fileSize.textContent = fileName.textContent = engineCalls.textContent = lastQueryTime.textContent = ""
  throughput.textContent = ""
  delete throughput.dataset.rate
  delete engineTime.dataset.ms
  delete engineTime.dataset.executions
  delete fileSize.dataset.bytes
  report = undefined
  applied = undefined
  failed = false
  downloadError = false
  filters.reset()
  groupLine = page = detailLine = storyPage = 0
  storyMode = "auto"
  groupByTrace = groupByCorrelation = storyDetail = false
  restoreStoryFocus = 0
  selectOptions(service, [], name => name)
  filtersPanel.hidden = true
  filtersPanel.open = false
  results.hidden = true
  disposeActivityCharts()
  delete view.dataset.reportTarget
  view.replaceChildren()
  releaseDownload()
}

const metricNumber = () => new Intl.NumberFormat(locale(), {maximumFractionDigits: 2})
const timeLabel = (ms: number) => ms < 1 ? "< 1 ms" : metricNumber().format(ms) + " ms"
function sizeLabel(bytes: number): string {
  if (bytes < 1024) return bytes + " B"
  if (bytes < 1024 * 1024) return metricNumber().format(bytes / 1024) + " KiB"
  return metricNumber().format(bytes / (1024 * 1024)) + " MiB"
}

function showMetrics(current: Session, timing: EngineTiming, first: boolean): void {
  if (!source || !Number.isFinite(timing.engineMs) || timing.engineMs < 0 || ![1, 2].includes(timing.executions)) return
  lastTiming = timing
  current.firstTiming ??= timing
  current.firstRecords ??= report ? report.accepted + report.rejected : 0
  const initial = current.firstTiming
  engineTime.textContent = timeLabel(initial.engineMs)
  engineTime.dataset.ms = String(initial.engineMs)
  engineTime.dataset.executions = String(initial.executions)
  engineCalls.hidden = initial.executions === 1
  engineCalls.textContent = initial.executions === 1 ? t("1 ejecución de Blood", "1 Blood execution") : initial.executions + t(" ejecuciones (ajuste del búfer de salida)", " executions (output buffer resize)")
  const rate = initial.engineMs > 0 ? current.firstRecords * 1000 / initial.engineMs : 0
  throughput.textContent = rate > 0 ? Math.round(rate).toLocaleString(locale()) : "—"
  throughput.dataset.rate = String(rate)
  fileSize.textContent = sizeLabel(source.size)
  fileSize.dataset.bytes = String(source.size)
  fileSize.title = source.size.toLocaleString(locale()) + " bytes"
  fileName.textContent = source.name
  fileName.title = source.name
  lastQueryTime.hidden = first
  lastQueryTime.textContent = first ? "" : t("Última consulta: ", "Last query: ") + timeLabel(timing.engineMs)
  metrics.hidden = false
}

function renderCurrentReport(): void {
  if (!report || !applied) return
  renderReport(view, report, applied, storyDetail, selection => {
    if (busy() || filtersChanged() || !session?.opened) return
    if (selection.resetQuick) {
      filters.reset()
      investigation = undefined
      investigationPanel.hidden = true
      resetSelection()
      storyMode = "auto"
      send(session, queryFor(session.opened))
      return
    }
    if (selection.quick) {
      if (selection.quick.level !== undefined) level.value = selection.quick.level
      if (selection.quick.service !== undefined) service.value = selection.quick.service
      resetSelection()
      storyMode = "auto"
      send(session, queryFor(session.opened))
      return
    }
    if (selection.group !== undefined || selection.page !== undefined || selection.detail !== undefined || selection.correlation !== undefined || selection.trace !== undefined) view.dataset.reportTarget = 'explorer-panel'
    if (selection.storyDetail !== undefined || selection.storyMode !== undefined || selection.storyPage !== undefined) view.dataset.reportTarget = 'story'
    if (selection.group !== undefined) { groupLine = selection.group; groupByTrace = groupByCorrelation = false; page = 0; detailLine = 0; storyDetail = false }
    if (selection.correlation !== undefined) { groupLine = selection.correlation; groupByTrace = false; groupByCorrelation = true; page = detailLine = 0; storyDetail = false }
    if (selection.trace !== undefined) { groupLine = selection.trace; groupByTrace = true; groupByCorrelation = false; page = detailLine = 0; storyDetail = false }
    if (selection.window !== undefined) { investigateWindow(selection.window); return }
    if (selection.page !== undefined) { page = selection.page; detailLine = 0; storyDetail = false }
    if (selection.detail !== undefined) { detailLine = selection.detail; storyDetail = false }
    if (selection.storyDetail !== undefined) {
      restoreStoryFocus = selection.storyDetail === 0 ? detailLine : 0
      storyDetail = selection.storyDetail !== 0; detailLine = selection.storyDetail; groupLine = page = 0; groupByTrace = groupByCorrelation = false
    }
    if (selection.storyMode !== undefined) { storyMode = selection.storyMode; storyPage = groupLine = page = detailLine = 0; groupByTrace = groupByCorrelation = storyDetail = false }
    if (selection.storyPage !== undefined) { storyPage = selection.storyPage; groupLine = page = detailLine = 0; groupByTrace = groupByCorrelation = storyDetail = false }
    send(session, queryFor(session.opened))
  })
}

function fatal(message: string): void {
  discard()
  announce(message, true)
  updateControls()
}

function boot(queued?: { file: File; format: Format }, readyMessage = 'Motor listo. Selecciona un archivo.', readyError = false): void {
  let worker: Worker
  try {
    worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    fatal('No se pudo iniciar el Worker. Reinicia el motor para intentarlo de nuevo.')
    return
  }
  const current: Session = {
    worker, id: ++lastSession, sequence: 0, timer: 0, ready: false, reading: false,
  }
  session = current
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (session !== current || data.version !== 1 || data.sessionId !== current.id) return
    if (!current.ready) {
      if (data.requestId !== 0) return
      clearTimeout(current.timer)
      if (data.type !== 'ready') {
        fatal('No se pudo cargar el motor WASM. Reinicia el motor para intentarlo de nuevo.')
        return
      }
      current.ready = true
      announce(waitingFormat ? unknownFormat : readyMessage, waitingFormat || readyError)
      if (queued) {
        const next = queued
        queued = undefined
        void open(current, next.file, next.format)
      }
      updateControls()
      return
    }
    if (data.requestId !== current.pending) return
    if (data.type === "progress") {
      current.stage = data.stage
      paintProgress()
      return
    }
    clearTimeout(current.timer)
    current.stage = undefined
    current.pending = undefined
    if (data.type === 'error') {
      fatal(data.error === 'memory' ? 'El motor se quedó sin memoria. Reinícialo para intentarlo de nuevo.'
        : 'El motor falló al analizar el archivo. Reinícialo para intentarlo de nuevo.')
      return
    }
    if (data.type !== 'result' || current.query === undefined) return
    const dataResult = data.result
    failed = !dataResult.ok
    downloadError = false
    if (dataResult.ok) {
      const firstResult = !report
      const storyChanged = report?.storyPage !== dataResult.storyPage || report?.storyScope !== dataResult.storyScope
      report = dataResult
      applied = current.query
      selectOptions(service, report.services.map(item => item.name), name => name)
      filtersPanel.hidden = false
      results.hidden = false
      showMetrics(current, data.timing, firstResult)
      groupLine = report.groupLine
      groupByCorrelation = report.groupByCorrelation
      groupByTrace = report.groupByTrace
      page = report.page
      storyPage = report.storyPage
      detailLine = report.detail?.line ?? 0
      renderCurrentReport()
      if (storyDetail && report.detail) {
        const panel = view.querySelector<HTMLElement>("#story .log-detail")
        panel?.scrollIntoView({block:"nearest"}); panel?.focus({preventScroll:true})
      } else if (restoreStoryFocus) {
        view.querySelector<HTMLButtonElement>("[data-story-original=" + JSON.stringify(String(restoreStoryFocus)) + "]")?.focus({preventScroll:true})
        restoreStoryFocus = 0
      } else if (current.query.groupLine || current.query.page || current.query.detailLine) {
        const target = current.query.detailLine ? view.querySelector<HTMLElement>('#explorer-panel .log-detail') : view.querySelector<HTMLElement>('#log-explorer')
        if (view.dataset.reportTarget === 'explorer-panel') { target?.scrollIntoView({ block: 'start' }); if (current.query.detailLine) target?.focus({preventScroll:true}) }
      }
      investigationPanel.hidden = !investigation
      investigationLabel.textContent = investigationCopy(investigation?.label ?? "")
      if (scrollInvestigation) { scrollInvestigation = false; results.scrollIntoView({block:"start"}) }
      else if (firstResult) results.scrollIntoView({ block: 'start' })
      else if (storyChanged && view.dataset.reportTarget === 'story' && !current.query.detailLine && !current.query.groupLine) byId('story').scrollIntoView({block:'start'})
      const hits = report.matched === 1 ? '1 coincidencia' : `${report.matched} coincidencias`
      const rejected = report.rejected === 1 ? '1 descarte' : `${report.rejected} descartes`
      announce(`${formatName[report.format]}: ${hits} · ${rejected}.`)
    } else {
      announce(explain(dataResult), true)
    }
    updateControls()
  }
  worker.onerror = () => {
    if (session === current) fatal('No se pudo iniciar el Worker. Reinicia el motor para intentarlo de nuevo.')
  }
  current.timer = window.setTimeout(() => {
    if (session === current && !current.ready) fatal('El motor tardó demasiado en iniciarse. Puedes reiniciarlo.')
  }, 10_000)
  worker.postMessage({ version: 1, sessionId: current.id, requestId: 0, type: 'init' } satisfies Command)
  announce('Iniciando motor…')
  updateControls()
}

function send(current: Session, query: Query, bytes?: ArrayBuffer): void {
  if (session !== current || current.pending !== undefined) return
  const requestId = ++current.sequence
  current.pending = requestId
  current.query = query
  current.stage = bytes === undefined ? "analyze" : "copy"
  const ids = { version: 1 as const, sessionId: current.id, requestId }
  const command: Command = bytes === undefined ? { ...ids, type: 'query', query }
    : { ...ids, type: 'open', query, bytes }
  current.timer = window.setTimeout(() => {
    if (session === current && current.pending === requestId) {
      fatal('El análisis superó 60 segundos. Reinicia el motor para intentarlo de nuevo.')
    }
  }, 60_000)
  announce(bytes === undefined ? 'Aplicando filtros…' : 'Analizando archivo…')
  current.worker.postMessage(command, bytes === undefined ? [] : [bytes])
  updateControls()
}

function detect(name: string): Format | undefined {
  const unrotated = name.replace(/\.\d+$/, '')
  const dot = unrotated.lastIndexOf('.')
  if (dot < 1) return undefined
  const extension = unrotated.slice(dot + 1).toLowerCase()
  if (extension === 'csv') return 'csv'
  if (extension === 'jsonl' || extension === 'ndjson') return 'jsonl'
  if (extension === 'txt' || extension === 'log' || extension === 'out' || extension === 'err') return 'text'
  return undefined
}

function choose(files: File[]): void {
  if (files.length !== 1) {
    if (files.length > 1) rejectSelection('Selecciona un solo archivo.')
    return
  }
  const next = files[0]
  if (next.size > maxFile) {
    rejectSelection('El archivo supera el máximo de 100 MiB.')
    return
  }
  const explicit = format.value
  const chosen = isFormat(explicit) ? explicit : detect(next.name)
  const current = session
  if (!current?.ready && !current?.reading) return
  if (!chosen) {
    if (current?.opened || current?.reading) {
      discard(true)
      boot()
    }
    clearReport()
    source = next
    waitingFormat = true
    announce(unknownFormat, true)
    updateControls()
    return
  }
  if (current?.opened || current?.reading) {
    discard(true)
    boot({ file: next, format: chosen })
  } else if (current?.ready) {
    void open(current, next, chosen)
  }
}

function rejectSelection(message: string): void {
  if (source || report || busy()) {
    discard(true)
    boot(undefined, message, true)
  } else {
    announce(message, true)
    updateControls()
  }
}

function readFile(current: Session, data: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    current.reader = reader
    reader.onprogress = event => {
      if (session !== current || !event.lengthComputable || event.total === 0) return
      current.readPercent = event.loaded * 100 / event.total
      paintProgress()
    }
    reader.onload = () => {
      current.reader = undefined
      if (reader.result instanceof ArrayBuffer) resolve(reader.result)
      else reject(new Error('Invalid file data'))
    }
    reader.onerror = reader.onabort = () => {
      current.reader = undefined
      reject(new Error('File read interrupted'))
    }
    reader.readAsArrayBuffer(data)
  })
}

async function open(current: Session, data: File, chosen: Format): Promise<void> {
  clearReport()
  source = data
  waitingFormat = false
  current.reading = true
  current.stage = "read"
  current.readPercent = 0
  announce('Leyendo archivo…')
  updateControls()
  try {
    // WebKit can reject FileReader for generated blobs while offline.
    const bytes = demoFiles.has(data) ? pendingDemoBytes.get(data) ?? demoBytes() : await readFile(current, data)
    pendingDemoBytes.delete(data)
    if (session !== current) return
    current.reading = false
    current.opened = chosen
    send(current, queryFor(chosen), bytes)
  } catch {
    if (session === current) fatal('No se pudo leer el archivo. Comprueba el acceso o selecciona otro.')
  }
}

const errorLabels: Record<string, string> = {
  EMPTY: 'El archivo no contiene registros.',
  INVALID_UTF8: 'El archivo no está codificado en UTF-8.',
  BAD_HEADER: 'Cabecera CSV inválida: revisa que haya una columna de mensaje y ningún nombre o alias repetido.',
  BAD_CSV: 'Sintaxis CSV inválida: revisa las comillas.',
  NO_VALID_ROWS: 'El archivo contiene registros, pero ninguno es válido.',
  BAD_QUERY: 'Filtros no válidos. Usa fechas con zona y un inicio anterior al final.',
}
const limitLabels: Record<string, string> = {
  queryBytes: '4 KiB por consulta', containsBytes: '256 bytes de búsqueda',
  lineBytes: '64 KiB por línea', fileBytes: '100 MiB por archivo', records: '500 000 registros',
  services: '256 servicios', serviceBytes: '128 bytes por servicio',
  fieldBytes: '64 KiB por campo CSV', columns: '128 columnas',
}

function explain(problem: DomainFailure): string {
  const message = problem.code === 'LIMIT'
    ? `Se superó el límite de ${limitLabels[problem.limit ?? ''] ?? 'entrada'}.`
    : errorLabels[problem.code] ?? 'No se pudo analizar el archivo.'
  return problem.line === null ? message : `${message} Línea ${problem.line}.`
}

demo.addEventListener('click', () => {
  format.value = ''
  const {file: sample, bytes} = demoFile()
  demoFiles.add(sample)
  pendingDemoBytes.set(sample, bytes)
  choose([sample])
})
file.addEventListener('change', () => {
  const files = Array.from(file.files ?? [])
  file.value = ''
  choose(files)
})
format.addEventListener('change', () => {
  if (source && (waitingFormat || session?.opened) && session?.ready) choose([source])
})
for (const event of ['dragenter', 'dragover']) {
  drop.addEventListener(event, e => {
    e.preventDefault()
    drop.setAttribute('data-active', '')
  })
}
drop.addEventListener('dragleave', e => {
  if (!(e.relatedTarget instanceof Node) || !drop.contains(e.relatedTarget)) drop.removeAttribute('data-active')
})
drop.addEventListener('drop', e => {
  e.preventDefault()
  drop.removeAttribute('data-active')
  if (e.dataTransfer?.items && Array.from(e.dataTransfer.items).some(item =>
    item.webkitGetAsEntry?.()?.isDirectory)) {
    rejectSelection('Selecciona un archivo, no una carpeta.')
    return
  }
  choose(Array.from(e.dataTransfer?.files ?? []))
})

function resetSelection(): void {
  groupLine = page = detailLine = storyPage = 0
  groupByTrace = groupByCorrelation = storyDetail = false
  restoreStoryFocus = 0
}

function investigateWindow(window: InvestigationWindow): void {
  if (!session?.opened || !report || busy() || !applied) return
  investigation ??= {filters: {...applied}, mode: storyMode, label: "", target: view.dataset.reportTarget ?? "activity-graph"}
  view.dataset.reportTarget = window.allServices ? "story" : "priority-panel"
  if (window.allServices) { level.value = service.value = contains.value = "" }
  const lower = from.value.trim()
  const upper = to.value.trim()
  from.value = !window.allServices && lower && Date.parse(lower) >= Date.parse(window.fromUtc) ? lower : window.fromUtc
  to.value = !window.allServices && upper && (!window.toUtc || Date.parse(upper) <= Date.parse(window.toUtc)) ? upper : window.toUtc
  investigation.label = window.label + " · " + (from.value || "inicio") + " → " + (to.value || "fin") + " UTC"
  resetSelection()
  storyMode = window.allServices ? "all" : "auto"
  scrollInvestigation = true
  send(session,queryFor(session.opened))
}

restoreInvestigation.addEventListener("click", () => {
  if (!investigation || !session?.opened || busy()) return
  const saved = investigation
  investigation = undefined
  const original = saved.filters
  level.value = original.level; service.value = original.service; contains.value = original.contains; from.value = original.fromUtc; to.value = original.toUtc
  resetSelection(); storyMode = saved.mode; view.dataset.reportTarget = saved.target; scrollInvestigation = true
  send(session,queryFor(session.opened))
})

function applyFilters(): void {
  const current = session
  if (!current?.opened || !report || busy()) return
  investigation = undefined
  investigationPanel.hidden = true
  groupLine = page = detailLine = storyPage = 0
  storyMode = "auto"
  groupByTrace = groupByCorrelation = storyDetail = false
  restoreStoryFocus = 0
  const query = queryFor(current.opened)
  if (encoder.encode(query.contains).length > 256) {
    failed = true
    announce('La búsqueda admite hasta 256 bytes UTF-8.', true)
    updateControls()
    return
  }
  send(current, query)
}
filters.addEventListener('submit', e => {
  e.preventDefault()
  applyFilters()
})
filters.addEventListener('input', () => {
  if (report && !busy() && filtersChanged()) announce('Filtros sin aplicar.')
  updateControls()
})
resetFilters.addEventListener('click', () => {
  filters.reset()
  applyFilters()
})

function reset(message: string, graceful: boolean): void {
  discard(graceful)
  boot(undefined, message)
}
clear.addEventListener('click', () => reset('Vista limpia. Selecciona un archivo.', true))
cancel.addEventListener('click', () => reset('Análisis cancelado. Selecciona otro archivo.', false))
retry.addEventListener('click', () => reset('Motor listo. Selecciona un archivo.', false))

function downloadFile(contents: string, mime: string, name: string): void {
  downloadBlob(new Blob([contents], { type: mime }), name)
}

function downloadBlob(blob: Blob, name: string): void {
  releaseDownload()
  const url = URL.createObjectURL(blob)
  downloadURL = url
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => { if (downloadURL === url) releaseDownload() }, 1000)
}

download.addEventListener('click', () => {
  if (download.disabled || !report || !applied) return
  try {
    downloadFile(markdown(report, applied), 'text/markdown;charset=utf-8', 'loglens.md')
  } catch {
    releaseDownload()
    downloadError = true
    announce('No se pudo preparar la descarga.', true)
    updateControls()
  }
})

function clearBriefImage(): void {
  briefCanvas.width = briefCanvas.height = 1
  briefCanvas.hidden = true
  briefPngButton.disabled = true
}

function refreshBrief(): void {
  if (!report || !applied || briefOpen.disabled) return
  currentBrief = buildBrief(report, applied, briefDetails.checked, source !== undefined && demoFiles.has(source))
  briefWarning.hidden = !briefDetails.checked
  briefPreview.dataset.context = String(briefDetails.checked)
  briefStatus.textContent = ''
  renderBrief(briefPreview, currentBrief)
  try {
    renderBriefImage(briefCanvas, currentBrief)
    briefCanvas.hidden = false
    briefPngButton.disabled = false
  } catch {
    clearBriefImage()
    briefTextual.open = true
    briefStatus.textContent = t('No se pudo preparar la imagen. Puedes descargar el informe HTML.', 'Could not prepare the image. You can download the HTML report.')
  }
}

briefOpen.addEventListener('click', () => {
  if (briefOpen.disabled) return
  briefDetails.checked = false
  briefTextual.open = false
  refreshBrief()
  briefDialog.showModal()
})
briefDetails.addEventListener('change', refreshBrief)
byId('brief-close').addEventListener('click', () => briefDialog.close())
briefDialog.addEventListener('close', () => {
  if (briefDialog.open) return
  currentBrief = undefined
  briefPreview.replaceChildren()
  clearBriefImage()
  briefStatus.textContent = ''
})
byId('brief-copy').addEventListener('click', async () => {
  const brief = currentBrief
  if (!brief || !briefDialog.open) return
  try {
    await navigator.clipboard.writeText(briefText(brief))
    if (currentBrief === brief) briefStatus.textContent = t('Copiado.', 'Copied.')
  } catch {
    if (currentBrief !== brief) return
    briefTextual.open = true
    const range = document.createRange()
    range.selectNodeContents(briefPreview)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    briefStatus.textContent = t('No se pudo copiar. El informe se ha seleccionado para copiarlo manualmente.', 'Could not copy. The report is selected for manual copying.')
  }
})
byId('brief-download').addEventListener('click', () => {
  if (!currentBrief || !briefDialog.open) return
  try {
    downloadFile(briefHtml(currentBrief), 'text/html;charset=utf-8', 'loglens-resumen.html')
    briefStatus.textContent = t('Informe preparado.', 'Report prepared.')
  } catch {
    releaseDownload()
    briefStatus.textContent = t('No se pudo preparar la descarga.', 'Could not prepare the download.')
  }
})

briefPngButton.addEventListener('click', async () => {
  const brief = currentBrief
  if (!brief || !briefDialog.open || briefPngButton.disabled) return
  briefPngButton.disabled = true
  try {
    const blob = await briefPng(briefCanvas)
    if (currentBrief !== brief || !briefDialog.open) return
    downloadBlob(blob, 'loglens-resumen.png')
    briefStatus.textContent = t('Imagen preparada.', 'Image prepared.')
  } catch {
    if (currentBrief === brief) briefStatus.textContent = t('No se pudo preparar la imagen.', 'Could not prepare the image.')
  } finally {
    if (currentBrief === brief && briefDialog.open) briefPngButton.disabled = false
  }
})

const prefersDark = matchMedia('(prefers-color-scheme: dark)')
let themeOverride = preference('theme') === 'dark' ? true : preference('theme') === 'light' ? false : undefined
function paintTheme(): void {
  const dark = themeOverride ?? prefersDark.matches
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  theme.setAttribute('aria-pressed', String(dark))
  theme.textContent = dark ? t('Modo claro','Light mode') : t('Modo oscuro','Dark mode')
}
theme.addEventListener('click', () => {
  themeOverride = document.documentElement.dataset.theme !== 'dark'
  savePreference('theme', themeOverride ? 'dark' : 'light')
  paintTheme()
})
function paintLanguage(): void {
  const selected = language.value
  setLanguage(selected === 'en' || selected === 'ja' ? selected : 'es')
  paintTheme()
  selectOptions(level, levels, levelName)
  selectOptions(service, report?.services.map(item => item.name) ?? [], name => name)
  status.textContent = statusCopy(lastStatus)
  investigationLabel.textContent = investigationCopy(investigation?.label ?? '')
  if (report) renderCurrentReport()
  if (session && lastTiming && !metrics.hidden) showMetrics(session, lastTiming, Boolean(lastQueryTime.hidden))
  if (briefDialog.open) refreshBrief()
  updateControls()
}
language.addEventListener('change', () => { paintLanguage(); savePreference('language', currentLanguage()) })
palette.addEventListener('change', () => savePreference('palette', applyPalette(palette.value)))
const savedLanguage = preference('language')
const linkedLanguage = new URLSearchParams(location.search).get('lang')
const initialLanguage = savedLanguage ?? linkedLanguage
language.value = initialLanguage === 'en' || initialLanguage === 'ja' ? initialLanguage : 'es'
palette.value = applyPalette(preference('palette'))
paintLanguage()
prefersDark.addEventListener('change', paintTheme)
window.addEventListener('pagehide', releaseDownload)
paintTheme()
boot()
