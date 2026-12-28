import { atom, read } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Snapshot } from '../types'

const snapshot = atom({ plugin: 'c-u-bar', key: 'snapshot' } as const, null)
const fiveBase = atom({ plugin: 'c-u-bar', key: 'fiveBase' } as const, null)
const ctxBase = atom({ plugin: 'c-u-bar', key: 'ctxBase' } as const, null)

const WINDOW_MS = 5 * 60 * 60 * 1000

// How far through the 5-hour window it is, in milliseconds; null when the reset time is unknown.
const elapsed = (resetsAt: string | null, now: number) =>
  resetsAt === null ? null : Math.min(WINDOW_MS, Math.max(0, WINDOW_MS - (Date.parse(resetsAt) - now)))

// Text fallbacks for the terminal, which draws no SVG.
const glyphCoins = (p: number) => (p >= 75 ? '⛃' : p >= 50 ? '⛂' : p >= 25 ? '⛁' : '⛀')
const glyphClock = (f: number) => (f < 0.1 ? '○' : f < 0.375 ? '◔' : f < 0.625 ? '◑' : f < 0.875 ? '◕' : '●')

const HEX = { success: '#9BBCA0', warning: '#DCC194', error: '#EF8484' } as const

const ICON = 14

// A stack of one to four coins, taller as the context fills: outlines only.
function coinsSvg(p: number, color: string) {
  const n = p >= 75 ? 4 : p >= 50 ? 3 : p >= 25 ? 2 : 1
  const line = `fill="none" stroke="${color}" stroke-width="0.8" stroke-linejoin="round"`
  let body = ''

  for (let i = 0; i < n; i += 1) {
    const y = 10.4 - i * 2.6
    // Sides and the front of the bottom edge; the coin above hides the rest.
    body += `<path d="M2 ${y}V${y + 1.6}A5 1.6 0 0 0 12 ${y + 1.6}V${y}" ${line}/>`
  }
  // The top of the highest coin: one arc bending up, so the coin has one bending down.
  const top = 10.4 - (n - 1) * 2.6
  body += `<path d="M2 ${top}A5 1.6 0 0 1 12 ${top}" ${line}/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" width="${ICON}" height="${ICON}">${body}</svg>`
}

const STAGE_MS = 30 * 60 * 1000

// A waxing moon, one stage for each 30 minutes of the 5-hour window: an outline
// at the start, a full moon for the last half hour.
function moonSvg(elapsedMs: number, color: string) {
  const stage = Math.min(9, Math.max(0, Math.floor(elapsedMs / STAGE_MS)))
  const lit = stage / 9
  const r = 5.6
  const t = Math.round(r * Math.abs(1 - 2 * lit) * 100) / 100
  const ring = `<circle cx="7" cy="7" r="${r}" fill="none" stroke="${color}" stroke-width="1.1"/>`
  let body = ''

  if (stage === 9) {
    body = `<circle cx="7" cy="7" r="${r}" fill="${color}"/>`
  } else if (stage > 0) {
    // The lit side is the right half plus the terminator, bulging right for a crescent and left for a gibbous moon.
    body = `<path d="M7 ${7 - r}A${r} ${r} 0 0 1 7 ${7 + r}A${t} ${r} 0 0 ${lit < 0.5 ? 0 : 1} 7 ${7 - r}Z" fill="${color}"/>`
  }

  // Turned a quarter-eighth so the light grows from the bottom right.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" width="${ICON}" height="${ICON}">${ring}<g transform="rotate(45 7 7)">${body}</g></svg>`
}

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))
const pct = (n: number) => `${Math.round(n * 10) / 10}`
const pct2 = (n: number) => `${Math.round(n * 100) / 100}`

const tone = (p: number) => (p >= 85 ? 'error' : p >= 60 ? 'warning' : 'success')

async function mark($: EngineInterface) {
  const { context, rateLimits } = await $.session.usage({ breakdown: 'summary' })
  const five = rateLimits.find(r => r.kind === 'five_hour')
  const total = context.breakdown?.totalTokens

  if (five !== undefined) {
    await $.state.set({ plugin: 'c-u-bar', key: 'fiveBase' }, five.percentUsed, { lasts: 'transcript' })
  }
  if (total !== undefined) {
    await $.state.set({ plugin: 'c-u-bar', key: 'ctxBase' }, total, { lasts: 'transcript' })
  }
}

type Reading = { percent: number; resetsAt: string | null }

const resetTime = (r: Reading) => (r.resetsAt === null ? 0 : Date.parse(r.resetsAt))

// The newer of two readings: a later window wins; within one window usage only climbs.
function newer(a: Reading | undefined, b: Reading | undefined) {
  if (a === undefined || b === undefined) {
    return a ?? b
  }
  if (Math.abs(resetTime(a) - resetTime(b)) > 60000) {
    return resetTime(a) > resetTime(b) ? a : b
  }

  return a.percent >= b.percent ? a : b
}

// The newest reading of a window that this chat or any other has saved.
// Once its window has reset, it reads as unused.
async function latest($: EngineInterface, key: 'five' | 'week', own: Reading | undefined): Promise<Reading | undefined> {
  const saved = (await $.store.get(key)) as Reading | undefined
  const best = newer(own, saved)

  if (best === undefined) {
    return undefined
  }
  if (best !== saved) {
    await $.store.set(key, { percent: best.percent, resetsAt: best.resetsAt })
  }
  const isOver = best.resetsAt !== null && resetTime(best) <= (await $.clock.now())

  return isOver ? { percent: 0, resetsAt: null } : best
}

async function refresh($: EngineInterface) {
  const { context, rateLimits } = await $.session.usage({ breakdown: 'summary' })
  const b = context.breakdown
  const before = await read($, snapshot)

  // Match /context and /usage, whatever they read: no reading of ours to hold back.
  if (b === undefined) {
    return
  }
  const base = await read($, fiveBase)
  const start = await read($, ctxBase)
  const grew = start === null ? 0 : b.totalTokens - start
  const limit = rateLimits.find(r => r.kind === 'five_hour')
  const own =
    limit !== undefined
      ? { percent: limit.percentUsed, resetsAt: limit.resetsAt ?? null }
      : before?.five != null
        ? { percent: before.five, resetsAt: before.fiveReset }
        : undefined
  const reading = await latest($, 'five', own)
  const weekly = rateLimits.find(r => r.kind === 'seven_day')
  const ownWeek =
    weekly !== undefined
      ? { percent: weekly.percentUsed, resetsAt: weekly.resetsAt ?? null }
      : before?.week != null
        ? { percent: before.week, resetsAt: before.weekReset }
        : undefined
  const week = await latest($, 'week', ownWeek)
  const five = reading?.percent ?? null
  const snap: Snapshot = {
    totalTokens: b.totalTokens,
    maxTokens: b.rawMaxTokens,
    percentage: b.percentage,
    left: b.autoCompactThreshold === undefined ? null : Math.max(0, b.autoCompactThreshold - b.totalTokens),
    lastTurn: grew > 0 ? grew : (before?.lastTurn ?? null),
    five,
    fiveDelta: five !== null && base !== null ? (five >= base ? five - base : five) : (before?.fiveDelta ?? null),
    fiveReset: reading?.resetsAt ?? null,
    week: week?.percent ?? null,
    weekReset: week?.resetsAt ?? null,
  }
  if (JSON.stringify(snap) !== JSON.stringify(before)) {
    await $.state.set({ plugin: 'c-u-bar', key: 'snapshot' }, snap, { lasts: 'transcript' })
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await refresh($).catch(() => {})
    $.clock.every(60000, async () => {
      await refresh($).catch(() => {})
      $.ui.invalidate('ui.render')
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    await mark($).catch(() => {})

    return next(e)
  })

  // Live: the engine raises this as each response moves the figures.
  on('session.measure', async ($, e, next) => {
    await refresh($).catch(() => {})

    return next(e)
  })

  // A new /autocompact limit changes the window the percentage is measured against.
  on('command.run', { command: 'autocompact' }, async ($, e, next) => {
    const result = await next(e)
    await refresh($).catch(() => {})

    return result
  })

  // A compaction rewrites the conversation with no response to measure it by. The
  // new messages are in place only after this hook returns, so read again shortly after.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    for (const delay of [500, 2000, 5000]) {
      $.clock.after(delay, async () => {
        await refresh($).catch(() => {})
      })
    }

    return result
  })

  on('turn.complete', async ($, e, next) => {
    await refresh($).catch(() => {})

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const snap = await read($, snapshot)

    if (e.props.hasSurvey || snap === null) {
      return next(e)
    }
    const el = $.ui.resolve(e)
    const { Box, Button, Text } = el
    const Svg = 'Svg' in el ? el.Svg : undefined
    // A window that has reset and not started again shows the empty moon.
    const f = snap.five === 0 && snap.fiveReset === null ? 0 : elapsed(snap.fiveReset, await $.clock.now())

    const color = tone(snap.percentage)
    const fiveColor = snap.five === null ? 'success' : tone(snap.five)
    const delta =
      snap.fiveDelta == null ? '–' : `${pct2(snap.fiveDelta)}%`

    return (
      <Box flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={1} width="100%">
        <Box flexDirection="row" alignItems="center" gap="sm" flexGrow={1} flexShrink={0}>
          <Button key="context" onPress={() => $.prompt.fill({ text: '/context' })}>
            <Box alignItems="center" justifyContent="center">
              <Text size="caption" color={color}>•</Text>
            </Box>
          </Button>
          {Svg === undefined ? (
            <Text color={color}>{glyphCoins(snap.percentage)}</Text>
          ) : (
            <Svg source={coinsSvg(snap.percentage, HEX[color])} alt="context coins" width={ICON} height={ICON} />
          )}
          <Box mono>
            <Text bold mono color={color}>
              {snap.percentage}%
            </Text>
          </Box>
          <Text dimColor>{`▲ ${snap.lastTurn == null ? '–' : fmt(snap.lastTurn)}`}</Text>
          {snap.left == null ? null : (
            <Text color={snap.left < 10000 ? 'error' : undefined} dimColor={snap.left >= 10000}>{`left ${Math.round(snap.left / 1000)}k`}</Text>
          )}
        </Box>
        <Box flexDirection="row" alignItems="center" gap="sm" flexGrow={1} flexShrink={0}>
          {snap.five === null ? null : (
            <Box flexDirection="row" alignItems="center" gap="sm">
              <Button key="usage" onPress={() => $.prompt.fill({ text: '/usage' })}>
                <Box alignItems="center" justifyContent="center">
                  <Text size="caption" color={fiveColor}>•</Text>
                </Box>
              </Button>
              {f === null ? null : Svg === undefined ? (
                <Text color={tone((f / WINDOW_MS) * 100)}>{glyphClock(f / WINDOW_MS)}</Text>
              ) : (
                <Svg source={moonSvg(f, HEX[tone((f / WINDOW_MS) * 100)])} alt="5-hour window" width={ICON} height={ICON} />
              )}
              <Box mono>
                <Text bold mono color={fiveColor}>
                  {pct(snap.five)}%
                </Text>
              </Box>
              <Text dimColor>{`▲ ${delta}`}</Text>
              {(snap.week ?? 0) > 95 ? <Text color="error">{`weekly ${(snap.week ?? 0).toFixed(1)}%`}</Text> : null}
            </Box>
          )}
        </Box>
      </Box>
    )
  })
}
