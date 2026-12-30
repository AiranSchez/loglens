import probeUrl from '../../src/generated/probe.wasm?url&no-inline'
import productUrl from '../../src/generated/loglens.wasm?url&no-inline'
import { loadEngine, WasmSession, type EngineExports } from '../../src/wasm'
import type { Command, ProbeReport, Reply } from './probe-protocol'

const scope = self as unknown as DedicatedWorkerGlobalScope
const send = (reply: Reply) => scope.postMessage(reply)
let ready: Promise<EngineExports> | undefined
let product = false

scope.onmessage = async ({ data }: MessageEvent<Command>) => {
  if (data.type === 'init') {
    product = data.product
    ready = loadEngine(product ? productUrl : probeUrl)
    ready.then(() => {
      send({ type: 'ready', worker: self instanceof DedicatedWorkerGlobalScope })
    }, () => send({ type: 'error', message: 'No se pudo cargar el motor WASM.' }))
    return
  }
  if (data.type === 'close') {
    scope.close()
    return
  }
  if (!ready) return
  try {
    const engine = await ready
    send({ type: 'started' })
    send({ type: 'result', report: exercise(engine, data, product) })
    if (data.mode === 'allocation-failure') scope.close()
  } catch {
    send({ type: 'error', message: 'Falló el motor WASM. Reinicia para volver a intentarlo.' })
    scope.close()
  }
}

// Instrumentación exclusiva de P0; no se distribuirá con la aplicación.
function exercise(engine: EngineExports, command: Extract<Command, { type: 'run' }>, product: boolean): ProbeReport {
  const report: ProbeReport = {
    results: [], timings: [], pages: [], growth: false, guarded: true, capacities: [], retrySizes: [],
    outstanding: 0, allocationFailure: false, freesAfterFailure: 0,
  }
  const allocations = new Map<number, number>()
  const guard = command.mode === 'retry' ? 16 : 0
  let failNext = false
  let failure = false
  const tracked: EngineExports = {
    memory: engine.memory,
    blood_alloc(size, alignment) {
      if (failNext) {
        failure = true
        return 0
      }
      const before = engine.memory.buffer
      const base = engine.blood_alloc(size + guard * 2, alignment) >>> 0
      if (!base) return 0
      const ptr = base + guard
      if (guard) new Uint8Array(engine.memory.buffer, base, size + guard * 2).fill(0xa5)
      report.growth ||= before !== engine.memory.buffer
      allocations.set(ptr, size)
      return ptr
    },
    blood_free(ptr, size) {
      if (failure) report.freesAfterFailure++
      if (allocations.get(ptr) !== size) throw new Error('Reserva no balanceada')
      allocations.delete(ptr)
      engine.blood_free(ptr - guard, size + guard * 2)
    },
    loglens_query(file, length, request, requestLength, dest, capacity) {
      const required = engine.loglens_query(file, length, request, requestLength, dest, capacity)
      if (guard) {
        report.capacities.push(capacity)
        report.retrySizes.push(required)
        const memory = new Uint8Array(engine.memory.buffer)
        const untouched = (start: number, end: number) =>
          memory.subarray(start, end).every(byte => byte === 0xa5)
        report.guarded &&= untouched(dest - guard, dest) &&
          untouched(dest + capacity, dest + capacity + guard) &&
          (capacity >= required || untouched(dest, dest + capacity))
      }
      return required
    },
  }

  const session = new WasmSession(tracked, guard ? 8 : undefined)
  const base = { version: 1, format: command.format }
  const query = product ? {
    ...base, level: '', service: '', contains: '', fromUtc: '', toUtc: '', ...command.filters,
  } : base
  if (command.mode === 'allocation-failure') {
    session.open(new Uint8Array(command.files[0]))
    failNext = true
    try {
      session.query(query)
    } catch {
      report.allocationFailure = true
    }
    session.close()
  } else {
    for (let i = 0; i < command.repetitions; i++) {
      const file = new Uint8Array(command.files[i % command.files.length])
      if (i === 0 && command.mode === 'growth') {
        const oversized = new Uint8Array(engine.memory.buffer.byteLength + 65536)
        oversized.set(file)
        oversized[file.length] = 10
        session.open(oversized)
      } else if (i === 0 || command.files.length > 1) {
        session.open(file)
      }
      const result = session.query(query)
      const expectedLive = command.files[i % command.files.length].byteLength === 0 ? 0 : 1
      if (allocations.size !== expectedLive) throw new Error('Reserva temporal pendiente')
      report.results.push(result)
      report.timings.push(session.timing)
      report.pages.push(engine.memory.buffer.byteLength / 65536)
    }
    session.close()
  }
  report.outstanding = allocations.size
  return report
}
