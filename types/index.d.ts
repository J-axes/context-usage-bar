export type Snapshot = {
  totalTokens: number
  maxTokens: number
  percentage: number
  lastTurn: number | null
  five: number | null
  fiveDelta: number | null
  fiveReset: string | null
}

declare module 'claude-code' {
  interface PluginState {
    'c-u-bar': { snapshot: Snapshot | null; fiveBase: number | null; ctxBase: number | null }
  }
}
