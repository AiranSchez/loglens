import type { EngineTiming } from './protocol'

export interface EngineExports {
  memory: WebAssembly.Memory
  blood_alloc(size: number, alignment: number): number
  blood_free(ptr: number, size: number): void
  loglens_query(file: number, length: number, request: number, requestLength: number,
    dest: number, capacity: number): number
}

type Region = { ptr: number; size: number }

const empty: Region = { ptr: 0, size: 0 }
const maxResponse = 4 * 1024 * 1024

export async function loadEngine(url: string): Promise<EngineExports> {
  const response = await fetch(url)
  if (!response.ok || response.headers.get('content-type') !== 'application/wasm') {
    throw new Error('Carga WASM')
  }
  const bytes = await response.arrayBuffer()
  if (!WebAssembly.validate(bytes)) throw new Error('Binario WASM inválido')
  const module = await WebAssembly.compile(bytes)
  if (WebAssembly.Module.imports(module).length !== 0) throw new Error('Imports WASM')
  const names = new Map(WebAssembly.Module.exports(module).map(({ name, kind }) => [name, kind]))
  if (names.get('memory') !== 'memory' ||
      ['blood_alloc', 'blood_free', 'loglens_query'].some(name => names.get(name) !== 'function')) {
    throw new Error('Exportaciones WASM')
  }
  const { exports } = await WebAssembly.instantiate(module)
  if (typeof exports.__wasm_call_ctors === 'function') exports.__wasm_call_ctors()
  return exports as unknown as EngineExports
}

export class WasmSession {
  private file = empty
  private closed = false
  private engineMs = 0
  private executions = 0

  get timing(): EngineTiming {
    return { engineMs: this.engineMs, executions: this.executions }
  }

  constructor(private readonly engine: EngineExports, private readonly outputSize = 512 * 1024) {}

  open(bytes: Uint8Array<ArrayBuffer>): void {
    this.run(() => {
      this.release(this.file)
      this.file = this.reserve(bytes.length)
      if (bytes.length !== 0) this.view(this.file).set(bytes)
    })
  }

  query(request: object): unknown {
    this.engineMs = 0
    this.executions = 0
    return this.run(() => {
      const encoded = new TextEncoder().encode(JSON.stringify(request))
      const input = this.reserve(encoded.length)
      this.view(input).set(encoded)
      let output = this.reserve(this.outputSize)
      const required = this.execute(input, output)
      if (required > output.size) {
        this.release(output)
        output = this.reserve(required)
        if (this.execute(input, output) !== required) throw new Error('Longitud WASM inestable')
      }
      const written = this.view(output).slice(0, required)
      const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(written))
      this.release(output)
      this.release(input)
      return value
    })
  }

  close(): void {
    if (this.closed) return
    this.run(() => this.release(this.file))
    this.file = empty
    this.closed = true
  }

  private run<T>(operation: () => T): T {
    if (this.closed) throw new Error('Instancia WASM descartada')
    try {
      return operation()
    } catch (error) {
      // Tras un fallo del ABI no se vuelve a llamar ni siquiera al liberador.
      this.file = empty
      this.closed = true
      throw error
    }
  }

  private execute(input: Region, output: Region): number {
    const start = performance.now()
    const length = this.engine.loglens_query(this.file.ptr, this.file.size, input.ptr,
      input.size, output.ptr, output.size)
    this.engineMs += performance.now() - start
    this.executions++
    if (!Number.isInteger(length) || length <= 0 || length > maxResponse) {
      throw new Error('Longitud WASM inválida')
    }
    return length
  }

  private reserve(size: number): Region {
    if (size === 0) return empty
    const ptr = this.engine.blood_alloc(size, 16) >>> 0
    const region = { ptr, size }
    this.view(region)
    return region
  }

  private view({ ptr, size }: Region): Uint8Array<ArrayBuffer> {
    const { buffer } = this.engine.memory
    if (ptr === 0 || ptr % 16 !== 0 || ptr + size > buffer.byteLength) {
      throw new Error('Memoria WASM inválida')
    }
    return new Uint8Array(buffer, ptr, size)
  }

  private release({ ptr, size }: Region): void {
    if (ptr !== 0) this.engine.blood_free(ptr, size)
  }
}
