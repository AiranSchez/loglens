export type Format = 'csv' | 'jsonl' | 'text'
export type ProbeMode = 'normal' | 'retry' | 'growth' | 'allocation-failure'

export interface Filters {
  level: string
  service: string
  contains: string
  fromUtc: string
  toUtc: string
}

export type Command =
  | { type: 'init'; product: boolean }
  | { type: 'run'; files: ArrayBuffer[]; format: Format; repetitions: number; mode: ProbeMode; filters?: Partial<Filters> }
  | { type: 'close' }

export type Reply =
  | { type: 'ready'; worker: boolean }
  | { type: 'started' }
  | { type: 'result'; report: ProbeReport }
  | { type: 'error'; message: string }

export interface ProbeReport {
  results: unknown[]
  timings: { engineMs: number; executions: number }[]
  pages: number[]
  growth: boolean
  guarded: boolean
  capacities: number[]
  retrySizes: number[]
  outstanding: number
  allocationFailure: boolean
  freesAfterFailure: number
}
