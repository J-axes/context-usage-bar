# c-u-bar

**c-u-bar** adds context & usage info above the Claude Code prompt in VS Code. Minimalism.

It shows:

1. **Context window**: how full the context window is, as a percentage of the autocompact limit.
2. **5-hour usage**: how much of your 5-hour usage window you have used, as a percentage. (full moon in red means 30 min before reset)
3. **Reset countdown**: an icon that indicates how long until the 5-hour window resets.

Limitations:

1. It updates only when a response arrives or `/autocompact` runs, not continuously.
2. The ▲ values are estimates, not billed tokens, and the usage ▲ counts usage from other places too.
3. The usage line shows only if your account reports a 5-hour limit.


![c-u-bar above the prompt, with a key to each element](screenshot.png)

## Install

```
/plugin install c-u-bar --marketplace J-axes/context-usage-bar
```
