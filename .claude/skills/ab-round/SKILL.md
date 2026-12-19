---
name: ab-round
description: Run one A/B round on The Flesh. Research, kit design, parallel builders, an independent playtest and production review, then a decision sheet for the designer.
argument-hint: [what to compare this round]
disable-model-invocation: true
---

Run one A/B round. You are the orchestrator: you brief the other agents, integrate their work and report to the designer. Do not design or build yourself, except for fixes under about ten lines.

This round: $ARGUMENTS

## Steps

1. **Orient.** Read `CLAUDE.md`, the newest release folder and its `notes/`. If this round differs a lot from the last, create the next numbered folder; otherwise work in the current one.
2. **Write the test list.** For each comparison: an id, the one question it answers, the variants (two, three at most), which room, and what is held equal. Show it to the designer in ten lines or fewer. If he is there, wait for his yes. If he is not, go on and say so in the final report.
3. **Paper work, in parallel.** Start only the ones this round needs:
   - `metrics-researcher`, if a size is missing or disputed.
   - `kit-designer`, if the part list or part sizes are in question.
   - `production-reviewer`, on the current concept.
4. **Foundation.** If the round's harness does not exist, one `variant-builder` builds it together with the first test and writes `BUILDING.md`. Check it yourself, then commit before fanning out, so every builder starts from the same files.
5. **Fan out.** One `variant-builder` per test, in parallel. Each owns `tests/<id>.js` and nothing else.
6. **Integrate.** Register the tests, apply the shared-file changes the builders asked for, and run `node tools/shot.mjs` on every variant.
7. **Independent checks, in parallel.** `playtester` on everything; `production-reviewer` to fill the cost cards. Give them file paths only, never a builder's explanation.
8. **Fix.** Send defects back to the builder that owns the file. Two loops at most; after that, list what is still wrong.
9. **Publish.** Update the root `index.html` and `README.md`. Commit.
10. **Report to the designer.** For each test: the question, each variant in one line, the reviewer's cost in one line, known defects. End with a numbered list of what he needs to decide. Give your own view only if he asks.

## How to brief a subagent

A subagent starts with no memory of this conversation. Every brief has five parts:

1. **Goal and why.** What the designer wants to learn from this piece of work.
2. **Read first.** The exact files.
3. **Deliverable.** What to produce and where it goes.
4. **Limits.** The files it owns, what it must not touch, and the reason for each limit.
5. **How it will be checked.** What the playtester and the reviewer will look for.

Never pass one agent's argument to a reviewer. A reviewer who has read the case for a design is no longer independent.

## When agents disagree

The designer's stated wishes come first, then the metrics, then the production review, then the 04 concept sheet. List every conflict in the report so he can overrule it.
