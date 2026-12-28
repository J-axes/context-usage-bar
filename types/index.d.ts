export type Snapshot = {
  totalTokens: number
  maxTokens: number
  percentage: number
  left: number | null
  lastTurn: number | null
  five: number | null
  fiveDelta: number | null
  fiveReset: string | null
  week: number | null
  weekReset: string | null
}

declare module 'claude-code' {
  interface PluginState {
    'c-u-bar': { snapshot: Snapshot | null; fiveBase: number | null; ctxBase: number | null }
  }
}
