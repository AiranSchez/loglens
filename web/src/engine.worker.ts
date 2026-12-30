import url from './generated/loglens.wasm?url&no-inline'
import { parseResult, type Command, type Ids, type Reply } from './protocol'
import { loadEngine, WasmSession } from './wasm'

const scope = self as unknown as DedicatedWorkerGlobalScope
let session: WasmSession | undefined
let sessionId: number | undefined
let requestId = 0
let format: 'csv' | 'jsonl' | 'text' | undefined

const ids = (message: Command): Ids => ({
  version: 1, sessionId: message.sessionId, requestId: message.requestId,
})
const send = (message: Reply) => scope.postMessage(message)

scope.onmessage = async ({ data }: MessageEvent<Command>) => {
  if (data.version !== 1) return
  if (data.type === 'init') {
    if (sessionId !== undefined || data.requestId !== 0) return
    sessionId = data.sessionId
    try {
      session = new WasmSession(await loadEngine(url))
      send({ ...ids(data), type: 'ready' })
    } catch {
      send({ ...ids(data), type: 'error', error: 'load' })
      scope.close()
    }
    return
  }
  if (!session || data.sessionId !== sessionId || data.requestId <= requestId) return
  requestId = data.requestId
  if (data.type === 'close') {
    try { session.close() } finally { scope.close() }
    return
  }
  try {
    if (data.type === 'open') {
      if (format !== undefined) throw new Error('Archivo ya abierto')
      format = data.query.format
      send({ ...ids(data), type: 'progress', stage: 'copy' })
      session.open(new Uint8Array(data.bytes))
    }
    if (data.type !== 'open' && data.type !== 'query') return
    if (format === undefined || data.query.format !== format) throw new Error('Formato de sesión inválido')
    send({ ...ids(data), type: 'progress', stage: 'analyze' })
    const value = session.query(data.query)
    send({ ...ids(data), type: 'progress', stage: 'validate' })
    const result = parseResult(value, format)
    send({ ...ids(data), type: 'result', result, timing: session.timing })
  } catch (error) {
    const memory = error instanceof Error && error.message === 'Memoria WASM inválida'
    send({ ...ids(data), type: 'error', error: memory ? 'memory' : 'abi' })
    scope.close()
  }
}
