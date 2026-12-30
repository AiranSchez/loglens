// Synthetic, intentionally vendor-neutral logs for a local interactive demo.
export function demoFile(): { file: File; bytes: ArrayBuffer } {
  const start = Date.UTC(2026, 0, 1, 9, 0)
  const stamp = (seconds: number) => new Date(start + seconds * 1000).toISOString()
  const rows: {timestamp: string; level: string; service: string; message: string; State?: Record<string,string>; EventName?: string; OperationId?: string; Outcome?: string}[] = Array.from({length: 48}, (_, i) => ({
    timestamp: stamp(i * 30), level: 'INFO', service: 'monitor', message: 'Heartbeat OK', State: {status: 'ok'},
  }))
  const event = (seconds: number, level: string, service: string, message: string, eventName: string, operationId: string) => ({
    timestamp: stamp(seconds), level, service, message, EventName: eventName, OperationId: operationId,
  })
  rows.push(
    event(150, 'INFO', 'api', 'Request accepted', 'request.accepted', 'demo-001'),
    event(151, 'INFO', 'api', 'Request completed', 'request.completed', 'demo-001'),
    event(480, 'INFO', 'worker', 'Job started', 'job.started', 'demo-002'),
    event(481, 'WARN', 'worker', 'Queue response delayed', 'queue.delayed', 'demo-002'),
    event(483, 'WARN', 'worker', 'Queue response delayed', 'queue.delayed', 'demo-002'),
    event(486, 'ERROR', 'worker', 'Connection timed out', 'connection.timeout', 'demo-002'),
    event(490, 'INFO', 'worker', 'Retry scheduled', 'retry.scheduled', 'demo-002'),
    {...event(505, 'INFO', 'worker', 'Job completed after retry', 'job.completed', 'demo-002'), Outcome:'recovered'},
    event(900, 'INFO', 'api', 'Request accepted', 'request.accepted', 'demo-003'),
    event(901, 'INFO', 'api', 'Request completed', 'request.completed', 'demo-003'),
  )
  rows.sort((a, b) => a.timestamp.localeCompare(b.timestamp))
  const bytes = new TextEncoder().encode(rows.map(row => JSON.stringify(row)).join('\n')).buffer
  return { file: new File([bytes], 'loglens-demo.jsonl', {type:'application/x-ndjson'}), bytes }
}
