import { readFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'

const [sizeArg = '8', countArg = '80000', format = 'text', wasmPath, density = 'space'] = process.argv.slice(2)
const mib = Number(sizeArg)
const count = Number(countArg)
if (!Number.isInteger(mib) || mib < 1 || mib > 100 || !Number.isInteger(count) || count < 1 || count > 500_000 ||
    !['text', 'csv', 'jsonl'].includes(format) || !['space', 'dense'].includes(density)) {
  throw new Error('Usage: node scripts/benchmark.mjs <MiB> <records> <text|csv|jsonl> [wasm path] [space|dense]')
}

const bytes = mib * 1024 * 1024
const file = Buffer.alloc(bytes, 32)
const header = format === 'csv' ? 'timestamp,level,service,message\n' : ''
let offset = file.write(header)
const rowSize = Math.floor((bytes - offset) / count)
const remainder = (bytes - offset) % count
if (rowSize < 100 || rowSize > 65536) throw new Error('Choose a record count yielding rows between 100 and 65,536 bytes.')

for (let i = 0; i < count; i++) {
  const size = rowSize + Number(i < remainder)
  const level = i % 53 === 0 ? 'ERROR' : i % 19 === 0 ? 'WARN' : 'INFO'
  const service = 'srv-' + i % 16
  const timestamp = '2026-01-01T10:00:00Z'
  const message = 'OperationId=op-' + Math.floor(i / 3) + ' Message ' + i
  let row = format === 'jsonl' ? JSON.stringify({ timestamp, level, service, message }) :
    format === 'csv' ? [timestamp, level, service, message].join(',') : timestamp + ' ' + level + ' [' + service + '] ' + message
  if (row.length >= size) throw new Error('Synthetic row too long. Increase the file size or reduce the record count.')
  if (density === 'dense') {
    const fill = 'x'.repeat(size - row.length - 1)
    row = format === 'jsonl' ? row.slice(0, -2) + fill + row.slice(-2) : row + fill
  }
  file.write(row, offset)
  file[offset + size - 1] = 10
  offset += size
}

const wasm = await readFile(wasmPath ?? new URL('../src/generated/loglens.wasm', import.meta.url))
const { instance: { exports: engine } } = await WebAssembly.instantiate(wasm)
engine.__wasm_call_ctors?.()
function reserve(buffer) {
  const ptr = engine.blood_alloc(buffer.length, 16) >>> 0
  if (!ptr) throw new Error('WASM allocation failed')
  new Uint8Array(engine.memory.buffer, ptr, buffer.length).set(buffer)
  return ptr
}

const filePtr = reserve(file)
const query = {
  version: 1, format, level: '', service: '', contains: '', fromUtc: '', toUtc: '',
  groupLine: 0, groupByCorrelation: false, groupByTrace: false, page: 0, detailLine: 0, storyPage: 0, storyMode: 'auto',
}
for (const request of [query, { ...query, contains: 'Message 1' }]) {
  const input = Buffer.from(JSON.stringify(request))
  const requestPtr = reserve(input)
  const capacity = 4 * 1024 * 1024
  const outputPtr = engine.blood_alloc(capacity, 16) >>> 0
  if (!outputPtr) throw new Error('WASM allocation failed')
  const start = performance.now()
  const written = engine.loglens_query(filePtr, file.length, requestPtr, input.length, outputPtr, capacity)
  const elapsed = performance.now() - start
  if (written <= 0 || written > capacity) throw new Error('Invalid WASM result size')
  const result = JSON.parse(Buffer.from(engine.memory.buffer, outputPtr, written).toString())
  console.log(JSON.stringify({
    mib, count, format, density, filter: request.contains || null, ok: result.ok, limit: result.limit,
    accepted: result.accepted, matched: result.matched, groups: result.groupCount,
    engineMs: Math.round(elapsed), wasmMiB: Math.round(engine.memory.buffer.byteLength / 1048576),
    recordsPerSecond: result.ok ? Math.round((result.accepted + result.rejected) * 1000 / elapsed) : null,
  }))
  engine.blood_free(outputPtr, capacity)
  engine.blood_free(requestPtr, input.length)
}
engine.blood_free(filePtr, file.length)
