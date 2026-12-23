---
name: retrospective
description: Turn the friction of a finished task into lasting improvements to this repository's checks, scripts, docs and agent instructions. Use on your own initiative, before the final answer, after any long or complex task - one that needed throwaway scripts, repeated failed commands, a surprising discovery, a correction from the user, or edits across many files. Also use when the user asks to reflect, look back or improve the agent setup. Skip after questions, small edits and tasks that went smoothly.
---

# Retrospective

Make the next similar task faster and safer. Run once per task, after its own
checks pass and before the final answer. Do not run it on its own changes, or as a
subagent.

## 1. Collect what actually happened

Look through this conversation, including any summary of earlier parts, for:

- commands that failed, and wrong guesses about names, arguments or paths
- scripts written and thrown away, especially for the second time
- facts that took several steps to find, or that the docs stated wrongly
- bugs that a check could have caught earlier
- slow steps that could have run in parallel or been avoided
- corrections and preferences from the user

Use only events you can point to. Do not invent problems to have a result.

## 2. Keep only what pays off

Keep an item if it is likely to happen again **and** the fix costs less than the
repetition. Drop one-off mistakes, general programming knowledge and anything the
code already makes obvious. Usually zero to three items remain. "Nothing worth
adding" is a good result.

## 3. Choose the strongest form that fits

Prefer the earliest that works:

1. **A check** that fails by itself: a test, a lint rule in `.oxlintrc.json`, or a
   step in `scripts/verify.ts`. Keep `verify` fast.
2. **A script** in `scripts/` with a `package.json` command, replacing a throwaway
   one. It must never change a real database.
3. **A correction or short addition** to the document that covers the topic. See the
   table in `AGENTS.md`.
4. **A line in `AGENTS.md`**, only if most tasks need it: every session loads it.
5. **A new skill** in `.claude/skills/`, only for a workflow with several steps that
   recurs.

Search for existing text first. Correct or merge instead of adding a second version,
and delete what turned out to be wrong or is now enforced by a check.

## 4. Apply and prove

- Make the changes directly. Ask first if one would change product behavior, add a
  dependency, slow down `verify` noticeably, or touch files outside the repository.
- Unfinished technical work goes in `docs/roadmap.md`. Product decisions are the
  user's; never record a guess in `docs/concepts.md`.
- Run each new script. Make each new check fail once on purpose, then restore.
- Run `bun run verify`.

## 5. Report

End the final answer with a short "Improved for next time" section: each change and
the event that caused it, one line each. If nothing was worth adding, say so in one
line.
