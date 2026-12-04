---
name: feasibility-check
description: Check whether a game-studio request can actually be delivered well BEFORE writing code, and if not, stop and offer the user concrete fixes. Use this at the start of any non-trivial request in this repo — a new game, a new screen, casting/TV/display questions, player-phone features, sound/music, images, research on social media, hosting, accounts or hardware — and any time you notice you're guessing, working around a limit, or are under ~80% confident the user will be happy with the result. Also use it when the user asks "can you…", "is it possible…", or reports that something didn't work on their phone or TV.
---

# Feasibility check

The user asked for this rule: **flag the gap before writing code they'll be unhappy with.** A two-minute "here's the problem, here are your options" is worth far more to them than an hour of work that misses. That doesn't mean refusing. Most gaps have a fix that the user can make (buy a cheap device, create a free account, paste a link, narrow the scope).

## When to run it
- At the start of a new game, feature or screen.
- When a request touches anything in the limits table below.
- Mid-task, the moment you realize you're improvising around something.

## How
1. Restate the request in one line: what the user will *see and do* in the room.
2. Go through `references/known-limits.md`. For each row that applies, note it.
3. Rate your confidence that the result will match what they picture: **high** (just do it), **medium** (do it, mention the risk in one line), **low / blocked** (stop and use the reply format below).
4. Things that push confidence down: the user's devices (iPhone, Apple TV, Fire TV/Silk), venue noise and Wi-Fi, needing an account or key you don't have, needing assets you can't legally or practically make, subjective "make it look like X" without a reference, and anything that can't be checked with a screenshot or test here.

## Reply format when blocked or low confidence
Keep it short and plain-language:

```
⚠️ Before I build this: <one-sentence problem, in terms of what they'd see>

Why: <one or two sentences, no jargon>

Options:
1. <fix> — <cost/effort for them> — <what they get>  (recommended)
2. <fix> — …
3. <smaller scope that works today> — …

Which would you like?
```

Use the AskUserQuestion tool for the options when it's available. Don't start coding the risky part until they choose. You *can* keep building parts that don't depend on the answer.

## After they choose
Record the decision where future sessions will see it: `CLAUDE.md` for project-wide choices, `docs/architecture.md` for technical ones, and the game's `manifest.ts` comments for game-specific ones. If a new limit came up, add a row to `references/known-limits.md`.
