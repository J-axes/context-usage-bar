# c-u-bar

**c-u-bar** adds context & usage info above the Claude Code prompt in VS Code. Minimalism.

> **Works well in VS Code only.** It is not designed for the Claude desktop app.

It shows:

1. **Context window**: how full the context window is, as a percentage of the autocompact limit, and, in red, how many tokens are left before autocompact runs once fewer than 100k remain.
2. **5-hour usage**: how much of your 5-hour usage window you have used, as a percentage. (full moon in red means 30 min before reset)
3. **Reset countdown**: an icon that indicates how long until the 5-hour window resets.
4. **Weekly usage**: appended in red when it passes 95%.

Limitations:

1. It updates when a response arrives, after `/autocompact` or a compaction, and once a minute, not continuously.
2. The ▲ values are estimates, not billed tokens, and the usage ▲ counts usage from other places too.
3. The usage line shows only if your account reports a 5-hour limit.


![c-u-bar above the prompt, with a key to each element](screenshot.png)

## Install

```
/plugin install c-u-bar --marketplace J-axes/context-usage-bar
```
