---
name: update-skill-gaps
description: Recompute the numeric priority rank of every tracked skill gap and regenerate the suggested project ideas, from the documented job evaluations plus a live web search — without re-pasting a job. Use when the user asks to refresh/re-rank the skill gaps, update the project ideas, prioritize what to learn next, or clicks "Refresh gaps & ideas". Writes via the gap-upsert script; does not touch content/ or the site.
---

# Refresh skill-gap ranks + project ideas

This skill re-prioritizes the rolling skill-gap tracker and regenerates the buildable **project
ideas**, using what's already been documented (`skill-gaps.json` runs + gaps) plus a light web
search for current market signal — so the user can re-rank **without** pasting a new job. It is the
on-demand, token-spending counterpart to the always-free Skill Gaps viewer in `/admin/`: the
expensive reasoning lives here and gets written into `skill-gaps.json`; the viewer only reads it.

It is **read-only over `content/*.json`** (it reads the candidate's skills/projects to judge
complementarity, but never edits the portfolio). The only write is through the shared bookkeeping
script (step 4), which also regenerates `SKILL_GAPS.md`.

## 1. Read the current state

- `skill-gaps.json` — the tracked `gaps[]` (each has `skill`, `category`, `priority`,
  `demandCount`, `roles`, `source`, `status`, `rank`, `resources`, `certifications`), the
  `projectIdeas[]`, and the `runs[]` history (which roles have been evaluated, with scores).
- `content/skills.json`, `content/projects.json`, `content/experiences.json`,
  `content/resume-profiles.json` — what the candidate **already has** and has shipped. You need this
  to judge *complementarity* (step 2) and to pick `usesExistingSkills` for project ideas (step 3).

Skip gaps whose `status` is `done` when ranking urgency (they're closed), but keep them in the file.

## 2. Recompute each gap's `rank` (0–100)

`rank` is **agent judgment**, not a formula. Weigh two things the user asked for:

- **Job relevance** — how much the documented roles want it: `demandCount` (how many tracked roles
  named it), `priority` tier, `source` (`jd` = written in a posting outranks `inferred`), and how
  recently it appeared (`roles`/`runs`). A skill demanded by several target roles ranks high.
- **Complementarity** — how much it *builds on and rounds out* the skills the candidate already has,
  turning a near-miss into a strong hit. Example: they have PyTorch/CV, so **MLOps** and
  **TensorFlow** complete a deployable-ML story; they have React/Node, so **distributed systems** /
  **Kafka** extend their backend depth. A gap that unlocks a whole category they're adjacent to
  ranks above an isolated one.

Use a **live web search** (WebSearch) for current signal on what their target roles/companies are
hiring for right now, to catch gaps the documented JDs missed or to adjust a rank. If you surface a
genuinely new, broadly-demanded gap, add it (with `resources`/`certifications` per the
`evaluate-job-accuracy` conventions). Keep ranks spread out — don't cluster everything at one value;
the point is a sortable order.

## 3. Regenerate the project ideas

Produce `projectIdeas[]` — concrete, buildable projects, each one chosen to **close several gaps at
once** and to **exercise skills the candidate already has but hasn't shipped much**. Each idea:

```jsonc
{ "id": "kebab-slug", "title": "...", "summary": "one sentence on what it is",
  "closesGaps": ["<exact gap skill names>"], "usesExistingSkills": ["React", "Node.js"],
  "stack": ["Go", "Postgres", "Docker"], "difficulty": "starter|intermediate|ambitious",
  "rank": 0-100 }
```

Rules: every `closesGaps` entry must be an **exact** `skill` string from `gaps[]` (the viewer and md
link on it). Bundle 3–6 gaps per idea where they naturally co-occur in one project. Rank ideas by
how many high-rank gaps they close × how buildable they are. Aim for ~8–12 ideas spanning the top
gaps. Keep `id` stable across runs so a re-run updates an idea rather than duplicating it.

## 4. Write via the bookkeeping script

Write a payload JSON to a temp file, then run the shared upsert (zero-dep, CRLF-safe, preserves
user-edited `status`/`resources`, regenerates `SKILL_GAPS.md`):

```
node .claude/skills/evaluate-job-accuracy/scripts/gap-upsert.mjs <payload.json>
```

To re-rank the **creative / game-dev** tracker instead, add `--track game` (reads/writes
`skill-gaps-game.json` / `SKILL_GAPS-GAME.md`). Run it as a separate pass from the SWE one.

Payload shape — **omit `run`**. A payload with no `run` is a *refresh*: the script patches gap
fields in place and upserts ideas, but does **not** bump `demandCount`, touch `roles`, or add a row
to the evaluations table (re-ranking must never inflate the data — only a real scored job is a run):

```json
{
  "gaps": [
    { "skill": "Advanced DSA (segment trees, graphs, DP)", "rank": 88 }
  ],
  "projectIdeas": [
    { "id": "distributed-job-queue", "title": "Distributed job queue", "summary": "...",
      "closesGaps": ["Distributed systems & high-availability design at scale", "Kafka (message queueing)"],
      "usesExistingSkills": ["Node.js", "Docker"], "stack": ["Go", "Redis", "Postgres"],
      "difficulty": "ambitious", "rank": 90 }
  ]
}
```

The script **upserts gaps by name** (so sending `{ skill, rank }` just updates that gap's rank;
everything else is preserved) and **upserts ideas by `id`**. To add a brand-new gap surfaced by your
search, include its full fields (`category`, `priority`, `rank`, `source`, `note`, `resources`,
`certifications`) as in `evaluate-job-accuracy` — in refresh mode a new gap starts at `demandCount: 0`.

## 5. Report

Tell the user: how many gaps were re-ranked, the new **top 5 by rank**, any new gaps surfaced by the
search, and how many project ideas were (re)generated — then point them at the **Skill Gaps** tab in
`/admin/` to view and sort them (and mark gaps `learning`/`done`). Note that `SKILL_GAPS.md` was
regenerated.
