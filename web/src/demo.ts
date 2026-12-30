// All names, timestamps, IDs and measurements below are synthetic.
const total = 55_000
const start = Date.UTC(2026, 0, 1, 9)
const duration = 6 * 60 * 60 * 1000
const stamp = (ms: number) => new Date(start + ms).toISOString()

type Event = {
  ms: number
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL'
  service: string
  message: string
  EventName?: string
  OperationId?: string
  Outcome?: string
  State?: Record<string, string>
}

const routine = [
  ['monitor', 'Heartbeat OK', 'heartbeat'],
  ['api', 'Health check completed', 'health'],
  ['gateway', 'Connection pool health check', 'pool'],
  ['cache', 'Cache health check completed', 'cache.sync'],
  ['database', 'Replica health check completed', 'replica'],
] as const

const activity = [
  ['api', 'Request accepted', 'request.accepted'],
  ['api', 'Request completed', 'request.completed'],
  ['gateway', 'Upstream request forwarded', 'gateway.forward'],
  ['worker', 'Job started', 'job.started'],
  ['worker', 'Job completed', 'job.completed'],
  ['database', 'Transaction committed', 'transaction.commit'],
  ['cache', 'Cache hit', 'cache.hit'],
  ['queue', 'Message acknowledged', 'message.ack'],
  ['billing', 'Invoice calculation completed', 'invoice.completed'],
  ['scheduler', 'Next execution scheduled', 'schedule.next'],
] as const

const incidents = [
  { at: 8 * 60_000, span: 30_000, count: 8, service: 'worker', warning: 'Queue response delayed', error: 'Connection timed out', recovered: true },
  { at: 83 * 60_000, span: 240_000, count: 46, service: 'database', warning: 'Connection pool exhausted', error: 'Database connection timed out', recovered: true },
  { at: 163 * 60_000, span: 180_000, count: 96, service: 'gateway', warning: 'Upstream response delayed', error: 'Upstream request failed', recovered: true },
  { at: 265 * 60_000, span: 300_000, count: 26, service: 'queue', warning: 'Message delivery delayed', error: 'Message delivery failed', recovered: false },
] as const

function events(): Event[] {
  const rows: Event[] = []
  for (const incident of incidents) {
    for (let i = 0; i < incident.count; i++) {
      const ms = incident.at + Math.floor(i * incident.span / incident.count)
      const OperationId = `demo-${incident.service}-${i + 1}`
      const add = (offset: number, level: Event['level'], service: string, message: string, EventName: string, Outcome?: string) =>
        rows.push({ ms: ms + offset, level, service, message, EventName, OperationId, Outcome })
      add(0, 'INFO', 'api', 'Operation accepted', 'operation.accepted')
      add(1000, 'WARN', incident.service, incident.warning, 'operation.delayed')
      add(3000, 'WARN', incident.service, incident.warning, 'operation.delayed')
      add(6000, 'ERROR', incident.service, incident.error, 'operation.failed')
      add(10_000, 'INFO', 'worker', 'Retry scheduled', 'retry.scheduled')
      if (incident.recovered || i % 3 !== 0)
        add(25_000, 'INFO', 'worker', 'Job completed after retry', 'job.completed', 'recovered')
      else if (i % 2 === 0)
        add(25_000, 'FATAL', 'queue', 'Retry budget exhausted', 'operation.aborted', 'failed')
    }
  }
  // Longer background jobs produce repeated warnings but eventually complete.
  for (let i = 0; i < 34; i++) {
    const ms = 10 * 60_000 + Math.floor(i * (duration - 20 * 60_000) / 34)
    const service = i % 3 === 0 ? 'cache' : 'api'
    const OperationId = `demo-background-${i + 1}`
    rows.push({ms, level:'INFO', service, message:'Background operation started', EventName:'background.started', OperationId})
    for (let j = 0; j < 20; j++)
      rows.push({ms:ms + (j + 1) * 2000, level:'WARN', service,
        message:service === 'cache' ? 'Cache refresh delayed' : 'Request approaching latency budget', EventName:'resource.warning', OperationId})
    rows.push({ms:ms + 42_000, level:'INFO', service, message:'Background operation completed', EventName:'background.completed', OperationId, Outcome:'recovered'})
  }
  for (const [service, message, name] of routine) {
    for (let i = 0; i < 1800; i++)
      rows.push({ ms: i * 12_000, level: 'INFO', service, message, EventName: name, State: {status:'ok'} })
  }
  const remaining = total - rows.length
  for (let i = 0; i < remaining; i++) {
    // A non-uniform workload with bursts during business hours.
    const position = i / (remaining - 1)
    const ms = Math.round((position + 0.075 * Math.sin(position * Math.PI * 4)) * duration)
    const [service, message, EventName] = activity[i % activity.length]
    rows.push({ ms, level: i % 11 === 0 ? 'DEBUG' : 'INFO', service, message, EventName })
  }
  return rows.sort((a, b) => a.ms - b.ms)
}

function serialize(row: Event, index: number): string {
  const {ms, ...event} = row
  const instance = index % 3 + 1
  const durationMs = row.level === 'ERROR' || row.level === 'FATAL' ? 5000 : row.level === 'WARN' ? 800 + index % 2000 : 12 + index % 145
  return JSON.stringify({
    timestamp: stamp(ms), ...event,
    resource: {
      service: {name: row.service, version: '2.8.4-demo', instance: `${row.service}-demo-${instance}`, namespace: 'example-commerce'},
      deployment: {environment: 'synthetic-production', region: 'example-region-1', zone: `zone-${instance}`},
      container: {name: row.service, image: `registry.example.invalid/commerce/${row.service}:2.8.4-demo`, runtime:'containerd'},
      host: {name: `compute-demo-${instance}`, architecture: 'arm64', os: {type:'linux', distribution:'alpine'}},
      telemetry: {sdk:'example-observability', schema:'example.logs.v1', exporter:'local-demo'},
    },
    attributes: {
      event_sequence: index + 1, elapsed_ms: durationMs,
      component: `${row.service}.runtime`, logger: `Example.Commerce.${row.service}.Operations`,
      thread: `pool-${index % 16 + 1}`, destination: `${row.service}.example.invalid`,
      transport: {protocol:'http/2', tls:true, port:443, connection_reused:index % 5 !== 0,
        peer_address:`192.0.2.${instance}`, server_address:`${row.service}.example.invalid`, connection_id:`connection-demo-${index % 64 + 1}`},
      request: {method: index % 3 === 0 ? 'GET' : 'POST', route: index % 3 === 0 ? '/v1/health' : '/v1/operations', content_type:'application/json', client:'example-web', payload_bytes: 128 + index % 4096},
      response: {status_code: row.level === 'ERROR' || row.level === 'FATAL' ? 503 : 200, payload_bytes:256 + index % 2048, retry_attempt:row.Outcome === 'recovered' ? 1 : 0},
      limits: {request_timeout_ms:5000, idle_timeout_ms:30000, max_connections:64, retry_budget:3, queue_capacity:2048, backoff_ms:500},
      runtime: {queue_depth:index % 80, active_connections:index % 48, memory_used_mb:96 + index % 160, cpu_percent:index % 37},
    },
  }) + '\n'
}

export function demoBytes(): ArrayBuffer {
  const rows = events()
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  let size = 0
  for (let offset = 0; offset < rows.length; offset += 500) {
    const chunk = encoder.encode(rows.slice(offset, offset + 500).map((row, i) => serialize(row, offset + i)).join(''))
    size += chunk.length
    chunks.push(chunk)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes.buffer
}

export function demoFile(): {file: File; bytes: ArrayBuffer} {
  const bytes = demoBytes()
  return {file: new File([bytes], 'loglens-demo.jsonl', {type:'application/x-ndjson'}), bytes}
}
