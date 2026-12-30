export const maxFile = 100 * 1024 * 1024
export const maxRecords = 500_000
export const maxPage = Math.ceil(maxRecords / 20)
export const levels = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL', 'UNKNOWN'] as const
export type Format = 'csv' | 'jsonl' | 'text'
export interface Filters {
  level: string
  service: string
  contains: string
  fromUtc: string
  toUtc: string
}
export type StoryMode = "all" | "incidents" | "auto"
export interface Query extends Filters { version: 1; format: Format; groupLine: number; groupByCorrelation: boolean; groupByTrace: boolean; page: number; detailLine: number; storyPage: number; storyMode: StoryMode }
export interface Count { name: string; count: number }
export interface ServiceDistribution extends Count { warn: number; error: number; fatal: number }
export interface Group {
  level: string; service: string; template: string; truncated: boolean
  count: number; sampleLine: number; firstUtc: string | null; lastUtc: string | null
}
export interface LogRow {
  line: number; timeUtc: string | null; level: string; service: string; message: string; truncated: boolean
}
export interface StoryStep { row: LogRow; eventName: string; outcome: string; trace: string; correlationField: string; correlationSource: "structured" | "message" | "" }
export interface StoryEntry { correlation: string; notable: boolean; peakLevel: string; incidentUtc: string | null; count: number; firstUtc: string | null; lastUtc: string | null; serviceCount: number; services: string[]; correlationFields: string[]; warnCount: number; errorCount: number; fatalCount: number; recovery: StoryStep | null; steps: StoryStep[] }
export interface RoutineReview { group: Group; reason: string }
export interface RoutineGroup { group: Group; maxGapSeconds: number; maxLatencyMs: number }
export interface Finding { group: Group; sample: string }
export interface Bucket {
  startUtc: string; endUtc: string | null; clipped: boolean; count: number; warn: number; error: number; fatal: number
}
export interface DurationReview { row: LogRow; medianMs: number; durationMs: number; comparable: number; firstUtc: string; lastUtc: string }
export interface InvestigationWindow { fromUtc: string; toUtc: string; label: string; allServices?: boolean }
export interface Diagnosis { code: string; line: number | null; byteOffset: number | null }
export interface Report {
  version: 1; ok: true; format: Format
  accepted: number; rejected: number; matched: number; undated: number; httpDerived: number
  levels: Count[]; services: ServiceDistribution[]; groups: Group[]; groupCount: number
  timeline: Bucket[]; bucketMinutes: number; volumeMedian: number; volumePeakCount: number; volumePeaks: Bucket[]; durationReviewCount: number; durationReviews: DurationReview[]; diagnostics: Diagnosis[]; warningCount: number
  rows: LogRow[]; rowCount: number; page: number; groupLine: number; groupByCorrelation: boolean; groupByTrace: boolean; detail: LogRow | null; detailRaw: string | null; detailRawTruncated: boolean
  coverage: string | null; firstUtc: string | null; lastUtc: string | null; findings: Finding[]; findingCount: number
  routineCount: number; routineGroupCount: number; routines: RoutineGroup[]; routineReviewCount: number; routineReviews: RoutineReview[]
  storyCount: number; storyNotableCount: number; storyIncidentCount: number; storyCorrelatedIncidents: number; storySingleIdIncidents: number; storyUnlinkedIncidents: number; storyRecoveredCount: number; storyScope: "all" | "incidents"; storyPage: number; story: StoryEntry[]
}
export interface DomainFailure extends Diagnosis {
  version: 1; ok: false; limit: string | null
}
export type Result = Report | DomainFailure

export interface Ids { version: 1; sessionId: number; requestId: number }
export type Command = Ids & (
  { type: 'init' | 'close' } |
  { type: 'open'; bytes: ArrayBuffer; query: Query } |
  { type: 'query'; query: Query }
)
export interface EngineTiming { engineMs: number; executions: number }

export type Reply = Ids & (
  { type: 'ready' } |
  { type: 'progress'; stage: 'copy' | 'analyze' | 'validate' } |
  { type: 'result'; result: Result; timing: EngineTiming } |
  { type: 'error'; error: 'load' | 'abi' | 'memory' }
)

const problems = new Set(['EMPTY', 'INVALID_UTF8', 'BAD_HEADER', 'BAD_CSV', 'NO_VALID_ROWS', 'BAD_QUERY', 'LIMIT'])
const diagnostics = new Set(['BAD_WIDTH', 'EMPTY_MESSAGE', 'BAD_JSON', 'BAD_JSON_OBJECT', 'BAD_TIME', 'BAD_FIELD_TYPE'])
const limits = new Set(['queryBytes', 'containsBytes', 'lineBytes', 'fileBytes', 'records', 'services',
  'serviceBytes', 'fieldBytes', 'columns'])

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const uint = (value: unknown, max = maxRecords, min = 0): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
const position = (line: unknown, byteOffset: unknown) =>
  (line === null || uint(line, maxFile + 1, 1)) && (byteOffset === null || uint(byteOffset, maxFile))
const text = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && new TextEncoder().encode(value).byteLength <= limit
const utc = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(value)
const level = (value: unknown) => typeof value === 'string' && (levels as readonly string[]).includes(value)
const member = (set: Set<string>, value: unknown): value is string => typeof value === 'string' && set.has(value)
export const isFormat = (value: string): value is Format => value === 'csv' || value === 'jsonl' || value === 'text'
const sum = (counts: Count[]) => counts.reduce((total, { count }) => total + count, 0)

export function parseResult(value: unknown, format: Format): Result {
  const bad = () => new Error('Contrato WASM inválido')
  if (!record(value) || value.version !== 1) throw bad()
  if (value.ok === false) {
    if (!member(problems, value.code) || !position(value.line, value.byteOffset) ||
        (value.code === 'LIMIT' ? !member(limits, value.limit) : value.limit !== null)) throw bad()
    return value as unknown as DomainFailure
  }
  const { accepted, rejected, matched, undated, groupCount, bucketMinutes, warningCount } = value
  if (value.ok !== true || value.format !== format || !uint(accepted, maxRecords, 1) || !uint(rejected) ||
      accepted + rejected > maxRecords || !uint(matched, accepted) || !uint(undated, matched) || !uint(value.httpDerived, matched) ||
      !uint(groupCount, matched) || (matched > 0 && groupCount === 0) ||
      !uint(bucketMinutes, 20_000_000, 1) || (bucketMinutes & (bucketMinutes - 1)) !== 0 ||
      !uint(warningCount, accepted * 3)) throw bad()

  const counts = (items: unknown, max: number): items is Count[] =>
    Array.isArray(items) && items.length <= max && items.every(item =>
      record(item) && text(item.name, 128) && item.name !== '' && uint(item.count, matched))

  if (!counts(value.levels, levels.length) || value.levels.length !== levels.length ||
      value.levels.some(({ name }, i) => name !== levels[i]) || sum(value.levels) !== matched ||
      !counts(value.services, 256) || value.services.length < 1 ||
      new Set(value.services.map(({ name }) => name)).size !== value.services.length ||
      sum(value.services) !== matched) throw bad()
  const services = value.services as unknown as Record<string, unknown>[]
  const levelCounts = value.levels
  const serviceLevels = ["warn", "error", "fatal"] as const
  if (!services.every(s => serviceLevels.every(key => uint(s[key], Number(s.count))) &&
      serviceLevels.reduce((total, key) => total + Number(s[key]), 0) <= Number(s.count)) ||
      serviceLevels.some((key, i) => services.reduce((total, s) => total + Number(s[key]), 0) !== levelCounts[i + 3].count)) throw bad()

  if (!Array.isArray(value.groups) || value.groups.length !== Math.min(20, groupCount) ||
      !value.groups.every(group => record(group) && level(group.level) &&
        text(group.service, 128) && text(group.template, 240) && typeof group.truncated === 'boolean' &&
        uint(group.count, matched, 1) && uint(group.sampleLine, maxFile + 1, 1) &&
        ((group.firstUtc === null && group.lastUtc === null) || (utc(group.firstUtc) && utc(group.lastUtc)))) ||
      sum(value.groups) > matched) throw bad()

  if (!Array.isArray(value.timeline) || value.timeline.length > 120 ||
      !value.timeline.every(bucket => record(bucket) && utc(bucket.startUtc) && (bucket.endUtc === null || utc(bucket.endUtc)) &&
        typeof bucket.clipped === 'boolean' && uint(bucket.count, matched, 1) &&
        uint(bucket.warn, matched) && uint(bucket.error, matched) && uint(bucket.fatal, matched) &&
        bucket.warn + bucket.error + bucket.fatal <= bucket.count)) throw bad()
  const dated = sum(value.timeline)
  const datedIncidents = value.timeline.reduce((total, b) => total + b.warn + b.error + b.fatal, 0)
  const incidents = sum(value.levels.slice(3, 6))
  if (dated !== matched - undated || datedIncidents > incidents || datedIncidents < incidents - undated ||
      datedIncidents > matched - undated || (value.timeline.length === 0 && bucketMinutes !== 1)) throw bad()

  if (!Array.isArray(value.diagnostics) || value.diagnostics.length > Math.min(10, warningCount + rejected) ||
      !value.diagnostics.every(item => record(item) && member(diagnostics, item.code) &&
        position(item.line, item.byteOffset))) throw bad()
  const row = (item: unknown, max: number): item is LogRow => record(item) &&
    uint(item.line, maxFile + 1, 1) && (item.timeUtc === null || utc(item.timeUtc)) &&
    level(item.level) && text(item.service, 128) && text(item.message, max) && typeof item.truncated === 'boolean'
  if (!uint(value.rowCount, matched) || !uint(value.page, maxPage) || !uint(value.groupLine, maxFile + 1) || typeof value.groupByCorrelation !== "boolean" || typeof value.groupByTrace !== "boolean" ||
      !Array.isArray(value.rows) || value.rows.length !== Math.max(0, Math.min(20, value.rowCount - value.page * 20)) ||
      !value.rows.every(item => row(item, 2048)) || (value.detail !== null && !row(value.detail, 65536)) ||
      typeof value.detailRawTruncated !== 'boolean' ||
      (value.detail === null ? value.detailRaw !== null || value.detailRawTruncated : !text(value.detailRaw, 32768))) throw bad()
  const findingGroup = (group: unknown) => record(group) && level(group.level) &&
    text(group.service, 128) && text(group.template, 240) && typeof group.truncated === 'boolean' &&
    uint(group.count, matched, 1) && uint(group.sampleLine, maxFile + 1, 1) &&
    ((group.firstUtc === null && group.lastUtc === null) || (utc(group.firstUtc) && utc(group.lastUtc)))
  if ((value.coverage !== null && !text(value.coverage, 512)) ||
      !((value.firstUtc === null && value.lastUtc === null) || (utc(value.firstUtc) && utc(value.lastUtc))) ||
      !uint(value.findingCount, groupCount) || !Array.isArray(value.findings) || value.findings.length > 150 || value.findings.length > value.findingCount || !value.findings.every(f =>
        record(f) && findingGroup(f.group) && text(f.sample, 512))) throw bad()
  const step = (item: unknown): item is StoryStep => record(item) && row(item.row, 512) &&
    text(item.eventName, 128) && text(item.outcome, 128) && text(item.trace, 128) &&
    text(item.correlationField, 32) && ['', 'structured', 'message'].includes(String(item.correlationSource))
  if (!uint(value.routineCount, matched - incidents - value.levels[6].count) || !uint(value.routineGroupCount, groupCount) ||
      !Array.isArray(value.routines) || value.routines.length !== Math.min(50, value.routineGroupCount) ||
      !value.routines.every(r => record(r) && findingGroup(r.group) && uint(r.maxGapSeconds, 20_000_000_000) && uint(r.maxLatencyMs, 1000)) ||
      !uint(value.routineReviewCount, groupCount) || !Array.isArray(value.routineReviews) || value.routineReviews.length !== Math.min(20, value.routineReviewCount) ||
      !value.routineReviews.every(r => record(r) && findingGroup(r.group) && ["missing_time","failure_signal","unpaired","slow_pair","varying_state","irregular_gap"].includes(String(r.reason))) ||
      !uint(value.storyCount, matched - value.routineCount) || !uint(value.storyNotableCount, value.storyCount) || !uint(value.storyIncidentCount, value.storyNotableCount) || !uint(value.storyCorrelatedIncidents, value.storyIncidentCount) || !uint(value.storySingleIdIncidents, value.storyIncidentCount) || !uint(value.storyUnlinkedIncidents, value.storyIncidentCount) || value.storyCorrelatedIncidents + value.storySingleIdIncidents + value.storyUnlinkedIncidents !== value.storyIncidentCount || !uint(value.storyRecoveredCount, value.storyCorrelatedIncidents) || (value.storyScope !== "all" && value.storyScope !== "incidents") || !uint(value.storyPage, maxPage) ||
      !Array.isArray(value.story) || value.story.length !== Math.max(0, Math.min(20, (value.storyScope === "incidents" ? value.storyIncidentCount : value.storyCount) - value.storyPage * 20)) ||
      !value.story.every(entry => record(entry) && text(entry.correlation, 160) && typeof entry.notable === "boolean" && level(entry.peakLevel) && (entry.incidentUtc === null || utc(entry.incidentUtc)) && uint(entry.count, matched, 1) &&
        (entry.firstUtc === null || utc(entry.firstUtc)) && (entry.lastUtc === null || utc(entry.lastUtc)) &&
        uint(entry.serviceCount, Math.min(256, entry.count), 1) && Array.isArray(entry.services) &&
        entry.services.length === Math.min(8, entry.serviceCount) && entry.services.every(name => text(name,128)) && new Set(entry.services).size === entry.services.length &&
        Array.isArray(entry.correlationFields) && entry.correlationFields.length <= 10 && entry.correlationFields.every(field => text(field,32)) &&
        uint(entry.warnCount, entry.count) && uint(entry.errorCount, entry.count) && uint(entry.fatalCount, entry.count) && entry.warnCount + entry.errorCount + entry.fatalCount <= entry.count &&
        Array.isArray(entry.steps) && entry.steps.length === Math.min(20, entry.count) && entry.steps.every(step) &&
        (entry.recovery === null || (entry.correlation !== '' && step(entry.recovery) && entry.recovery.row.timeUtc !== null &&
          ['TRACE','DEBUG','INFO'].includes(entry.recovery.row.level) && entry.steps.some(s => s.row.line === (entry.recovery as StoryStep).row.line))))) throw bad()
  if (!uint(value.volumeMedian, matched) || !uint(value.volumePeakCount, value.timeline.length) || !Array.isArray(value.volumePeaks) || value.volumePeaks.length !== Math.min(5, value.volumePeakCount) ||
      !value.volumePeaks.every(b => record(b) && (value.timeline as Bucket[]).some(t => t.startUtc === b.startUtc && t.count === b.count && t.endUtc === b.endUtc)) ||
      !uint(value.durationReviewCount, value.storyCount) || !Array.isArray(value.durationReviews) || value.durationReviews.length !== Math.min(10, value.durationReviewCount) ||
      !value.durationReviews.every(d => record(d) && row(d.row,512) && uint(d.medianMs, 20_000_000_000_000,1) && uint(d.durationMs,20_000_000_000_000,1) && uint(d.comparable, matched,5) && utc(d.firstUtc) && utc(d.lastUtc))) throw bad()
  return value as unknown as Report
}
