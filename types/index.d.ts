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
    'context-bar': { snapshot: Snapshot | null; fiveBase: number | null }
  }
}
