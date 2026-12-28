# c-u-bar code flow

Render with any Mermaid viewer (GitHub shows it directly).

## Events

```mermaid
flowchart TD
  SS[session.start] --> R1[refresh]
  SS --> T["clock.every 60 s"] --> R2[refresh] --> INV[ui.invalidate]
  PS[prompt.submit] --> MARK[mark] --> N1[next]
  SM[session.measure] --> R3[refresh]
  TC[turn.complete] --> R4[refresh]
  AC["command.run /autocompact"] --> N2[next] --> R5[refresh]
  CP[session.compact] --> N3[next] --> D["clock.after 0.5 s, 2 s, 5 s"] --> R6[refresh]
```

## mark and refresh

```mermaid
flowchart TD
  M[mark] --> MU["session.usage"]
  MU --> MF["state fiveBase = five percentUsed"]
  MU --> MC["state ctxBase = totalTokens"]

  R[refresh] --> U["session.usage: breakdown, rateLimits"]
  U --> Q{breakdown present?}
  Q -- no --> STOP[return]
  Q -- yes --> RD["read snapshot, fiveBase, ctxBase"]
  RD --> G["grew = totalTokens - ctxBase"]
  RD --> OF["own five reading: five_hour, else previous snapshot"] --> LF["latest 'five'"]
  RD --> OW["own week reading: seven_day, else previous snapshot"] --> LW["latest 'week'"]
  G --> SN
  LF --> SN["build Snapshot: tokens, max, percent, left, lastTurn, five, fiveDelta, fiveReset, week, weekReset"]
  LW --> SN
  SN --> CH{changed?}
  CH -- yes --> SET["state.set snapshot"] --> RE[redraw]
  CH -- no --> DONE[nothing]
```

## latest and newer

```mermaid
flowchart TD
  L["latest(key, own)"] --> GET["store.get key"]
  GET --> NW["newer(own, saved)"]
  NW --> E{"either missing?"}
  E -- yes --> OTHER["the other one"]
  E -- no --> W{"reset times differ by more than 60 s?"}
  W -- yes --> LATER["later reset wins"]
  W -- no --> HIGH["higher percent wins"]
  OTHER --> SV
  LATER --> SV
  HIGH --> SV{"best differs from saved?"}
  SV -- yes --> SS2["store.set key"] --> OV
  SV -- no --> OV{"window already reset?"}
  OV -- yes --> ZERO["0 percent, no reset time"]
  OV -- no --> BEST["best reading"]
```

## ui.render on AbovePrompt

```mermaid
flowchart TD
  UR[ui.render AbovePrompt] --> RS[read snapshot]
  RS --> X{"none or survey showing?"}
  X -- yes --> NX[next, no band]
  X -- no --> F["f = elapsed(fiveReset, now), or 0 after a reset"]
  F --> C["tone(percentage), tone(five)"]
  C --> LEFT["Left: /context button, coinsSvg or glyphCoins, bold percent, ▲ fmt(lastTurn), left Nk"]
  C --> RIGHT["Right: /usage button, moonSvg or glyphClock, bold pct(five), ▲ pct2(fiveDelta), weekly if over 95"]
```

## Helpers

`elapsed`, `tone`, `fmt`, `pct`, `pct2`, `glyphCoins`, `glyphClock`, `coinsSvg` (1 to 4 coin outlines), `moonSvg` (10 stages of 30 minutes).
