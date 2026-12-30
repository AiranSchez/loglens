import type { Command, Filters, Format, ProbeMode, ProbeReport, Reply } from './probe-protocol'

interface Pending {
  resolve(report: ProbeReport): void
  reject(error: Error): void
  onStarted?: () => void
}

const status = document.querySelector<HTMLElement>('#status')!
let worker: Worker
let pending: Pending | undefined
let ready = false

function restart(): void {
  worker?.terminate()
  pending?.reject(new Error('Análisis cancelado'))
  pending = undefined
  ready = false
  status.textContent = 'Iniciando motor…'
  const current = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
  worker = current
  current.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (current !== worker) return
    switch (data.type) {
      case 'ready':
        ready = data.worker
        status.textContent = ready ? 'Motor listo en Worker' : 'Motor fuera del Worker'
        break
      case 'started':
        pending?.onStarted?.()
        break
      case 'result':
        pending?.resolve(data.report)
        pending = undefined
        break
      case 'error':
        status.textContent = data.message
        pending?.reject(new Error(data.message))
        pending = undefined
        ready = false
        current.terminate()
        break
    }
  }
  current.onerror = () => {
    if (current !== worker) return
    status.textContent = 'No se pudo iniciar el Worker.'
    pending?.reject(new Error('No se pudo iniciar el Worker'))
    pending = undefined
    ready = false
    current.terminate()
  }
  const init: Command = { type: 'init', product: new URLSearchParams(location.search).get('engine') === 'v1' }
  current.postMessage(init)
}

function run(files: ArrayBuffer[], format: Format, repetitions = 1, mode: ProbeMode = 'normal',
  onStarted?: () => void, filters?: Partial<Filters>): Promise<ProbeReport> {
  if (!ready || pending) return Promise.reject(new Error('Motor ocupado o no disponible'))
  return new Promise((resolve, reject) => {
    pending = { resolve, reject, onStarted }
    const command: Command = { type: 'run', files, format, repetitions, mode, filters }
    worker.postMessage(command, files)
  })
}

declare global {
  interface Window { probe: { run: typeof run; restart: typeof restart } }
}
window.probe = { run, restart }
document.querySelector('#reset')!.addEventListener('click', restart)
restart()
