---
name: process-jobs
description: Batch-process the jobs queued in applications.json — for each, run the full pipeline (research → tailor résumé → score → gaps → project ideas) and record every artifact so the admin Jobs tab shows a card per job. Use when the user asks to process/run the queued jobs, batch-tailor résumés, "run the pipeline on these jobs", or clicks a Process button. Reuses the resume-from-jd + evaluate-job-accuracy skills.
---

# Process queued job applications (batch)

This skill drives the whole application pipeline over the jobs the user queued in the **Jobs** tab
of `/admin/`. It's the batch runner on top of the two single-job skills — it does not reinvent them:

- `resume-from-jd` — builds the tailored profile in `content/resume-profiles.json`.
- `evaluate-job-accuracy` — scores the fit and records gaps in `skill-gaps.json`.

It persists the result of each run into `applications.json` (career meta at the repo root, **not**
site content) so every artifact for a job — score, tailored résumé, matched gaps, suggested
projects, and a research summary — lives on one card. Runs fine from local Claude Code **or** from
claude.ai/code in a browser (both read the committed queue).

## 1. Read the queue

Read `applications.json`. Work the entries with `status: "queued"` (each has `jobKey`, `url`, and
`jd` — the pasted text). If there are none, tell the user and stop. **Cap the first pass at 5** jobs
so the output can be sanity-checked before a long list runs; mention how many remain.

## 2. For each queued job — run the pipeline

Sequential, one job at a time. **Fit-gate to save effort:** score first, and only build a full
tailored profile when the fit is worth it.

1. **Research + score** — run `evaluate-job-accuracy` on the JD (it already does the company/role
   web research and the 5-dimension rubric). Capture the score, the breakdown, the top gaps, and a
   2–4 sentence **research summary** (what the role really wants, the implicit bar). This research
   summary is normally discarded — here you must keep it for the card.
2. **If fit ≥ 70** — run `resume-from-jd` to build the tailored profile; record its `profileId` and
   set `status: "tailored"`. **If fit < 70** — skip the profile, set `status: "scored"` (flagged
   "low fit — tailor on request").
3. **Gaps + ideas** — `evaluate-job-accuracy` already upserts the job's gaps (with `rank`). If this
   batch surfaces enough new signal, you may also refresh project ideas via `update-skill-gaps`, but
   that's optional — don't do it per-job.

Collect one result object per job (see step 3).

## 3. Record the results

Write a payload JSON to a temp file, then run the registry bookkeeping (zero-dep, CRLF-safe,
upserts by `jobKey`, appends score history, regenerates `APPLICATIONS.md`, stamps `lastProcessed`):

```
node .claude/skills/process-jobs/scripts/app-registry.mjs <payload.json>
```

**Creative / game-dev jobs use a separate track.** For art/creative postings, add
`--track game` so results land in `applications-game.json` / `APPLICATIONS-GAME.md`
and keep the SWE registry clean. Pass the same `--track game` through to
`gap-upsert.mjs` for that job's gaps (see the evaluate-job-accuracy skill), and
read from the game portfolio (`content/game-assets.json` + game skill categories)
rather than the SWE content. The admin Jobs/Skill-Gaps tabs have a Software |
Creative toggle that reads these per-track files.

```
node .claude/skills/process-jobs/scripts/app-registry.mjs <payload.json> --track game
```

Payload shape:

```json
{
  "date": "YYYY-MM-DD",
  "results": [
    {
      "jobKey": "<copied from the queued record>",
      "company": "Acme", "role": "Software Engineering Intern",
      "profileId": "acme-software-engineering-intern",
      "status": "tailored",
      "fit": 82,
      "breakdown": { "stack": 24, "impact": 24, "domain": 11, "ats": 15, "education": 8 },
      "matchedGaps": ["Advanced DSA (segment trees, graphs, DP)", "AWS cloud services (Lambda/DynamoDB/S3/EC2)"],
      "projectIdeaIds": ["aws-serverless-analytics"],
      "research": "Acme's SWE intern loop is DSA-heavy with an AWS-native backend; they value ownership and shipped side projects."
    }
  ]
}
```

- Copy each `jobKey` from the queued record so the result replaces the queued entry (not a
  duplicate). `status` moves `queued → scored` (low fit) or `queued → tailored` (built a profile).
- `matchedGaps` = the gap skill-names this job surfaced; `projectIdeaIds` = ids from
  `skill-gaps.json` `projectIdeas` that would close this job's gaps (link the card to study plans).
- `research` = the short summary from step 2.

## 4. Report

Tell the user: how many jobs were processed, a one-line scoreboard (role — score — status) sorted by
fit, how many were low-fit/skipped, how many remain queued, and that `APPLICATIONS.md` + the **Jobs**
tab are updated. Point them at the Jobs tab to see the cards and at `/resume/?profile=<id>` for each
tailored résumé.
