#!/usr/bin/env node
// Merges one evaluation run into the rolling skill-gap tracker:
//
//   node .claude/skills/evaluate-job-accuracy/scripts/gap-upsert.mjs <payload.json>
//
// The payload is produced by the evaluate-job-accuracy skill (the scoring is
// agent judgment; this script only does the deterministic bookkeeping). It
// carries one run record plus the gaps that run surfaced:
//
//   {
//     "run":  { "date","company","role","profileId","score",
//               "breakdown": { "stack","impact","domain","ats","education" },
//               "topGaps": ["RTOS","..."] },
//     "gaps": [ { "skill","category","priority","rank","source","note",
//                 "resources":      [ { "label","url","type" }, ... ],
//                 "certifications": [ { "label","url","provider" }, ... ] }, ... ],
//     "projectIdeas": [ { "id","title","summary","closesGaps":[],
//                         "usesExistingSkills":[],"stack":[],"difficulty","rank" }, ... ]
//   }
//
// `resources`/`certifications` are the "how to close this gap" links shown in
// the admin Skill Gaps tab (type ∈ course|docs|book|roadmap|tutorial|video).
// `rank` is a 0–100 priority number (sortable). `projectIdeas` are buildable
// projects that close several gaps at once; both feed the Skill Gaps tab.
//
// It upserts each gap into skill-gaps.json by normalized name (bumping a demand
// counter, unioning the roles that wanted it, keeping the earliest firstSeen,
// PRESERVING a status the user has edited, and filling in learning links only
// when none are set yet), appends the run, and regenerates the human-readable
// SKILL_GAPS.md. History is never overwritten.
//
// Both tracker files live at the repo root on purpose: they are personal career
// meta, not site content, so they stay out of content/ and out of ENTITIES.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { renderView, byRank } from "../../../../tools/skill-gaps-view.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

// Which portfolio's tracker to write. Default "swe" keeps the original file
// names so every existing caller is unchanged; "game" routes to a parallel pair
// so art/creative gaps never pollute the software learning plan.
const TRACK_FILES = {
  swe: { data: "skill-gaps.json", view: "SKILL_GAPS.md" },
  game: { data: "skill-gaps-game.json", view: "SKILL_GAPS-GAME.md" },
};

/* ------------------------------------------------------------------ args */

// Usage: gap-upsert.mjs <payload.json> [--track swe|game]
const argv = process.argv.slice(2);
let track = "swe";
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--track") track = argv[++i] || "swe";
  else if (a.startsWith("--track=")) track = a.slice("--track=".length) || "swe";
  else positional.push(a);
}
if (!TRACK_FILES[track]) {
  console.error(`unknown --track "${track}" (expected swe|game)`);
  process.exit(2);
}
const DATA = join(ROOT, TRACK_FILES[track].data);
const VIEW = join(ROOT, TRACK_FILES[track].view);

/* ------------------------------------------------------------------ payload */

const payloadPath = positional[0];
if (!payloadPath) {
  console.error("usage: gap-upsert.mjs <payload.json> [--track swe|game]");
  process.exit(2);
}
if (!existsSync(payloadPath)) {
  console.error(`no payload file at "${payloadPath}"`);
  process.exit(2);
}

let payload;
try {
  payload = JSON.parse(readFileSync(payloadPath, "utf8"));
} catch (e) {
  console.error(`payload isn't valid JSON: ${e.message}`);
  process.exit(2);
}

// Two modes. An *evaluation* carries a `run` (a real job was scored) → incoming
// gaps bump demand, union the role, and the run is appended. A *refresh* omits
// `run` (the update-skill-gaps skill just re-ranking / regenerating ideas) →
// incoming gaps only patch fields in place; nothing bumps demand or lands in the
// evaluations table, so re-ranking never inflates the data.
const run = payload.run;
const isRefresh = !run;
if (!isRefresh && (!run.company || !run.role)) {
  console.error("payload.run needs at least { company, role } — got none");
  process.exit(2);
}
const incomingGaps = Array.isArray(payload.gaps) ? payload.gaps : [];
const today = (run && run.date) || new Date().toISOString().slice(0, 10);
const roleLabel = run ? `${run.role} @ ${run.company}` : null;

/* ------------------------------------------------- existing data (CRLF-safe) */

let EOL = "\n";
let data = { version: 1, updated: today, runs: [], gaps: [] };
if (existsSync(DATA)) {
  const raw = readFileSync(DATA, "utf8");
  EOL = raw.includes("\r\n") ? "\r\n" : "\n";
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error(`skill-gaps.json exists but won't parse: ${e.message}`);
    process.exit(1);
  }
}
data.version ??= 1;
data.runs ??= [];
data.gaps ??= [];

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const norm = (s) => String(s || "").trim().toLowerCase();

/* ------------------------------------------------------------- upsert gaps */

const byName = new Map(data.gaps.map((g) => [norm(g.skill), g]));
let added = 0;
let bumped = 0;

for (const incoming of incomingGaps) {
  const key = norm(incoming.skill);
  if (!key) continue;
  const existing = byName.get(key);

  if (existing) {
    // Demand + roles only move on a real evaluation, never on a refresh.
    if (!isRefresh) {
      existing.demandCount = (existing.demandCount ?? 0) + 1;
      existing.lastSeen = today;
      existing.roles = [...new Set([...(existing.roles ?? []), roleLabel])];
    }
    // A sharper priority this time wins; a user-edited status is never reset.
    if (
      incoming.priority &&
      (PRIORITY_RANK[incoming.priority] ?? 9) < (PRIORITY_RANK[existing.priority] ?? 9)
    ) {
      existing.priority = incoming.priority;
    }
    if (incoming.category && !existing.category) existing.category = incoming.category;
    if (incoming.note) existing.note = incoming.note;
    if (typeof incoming.rank === "number") existing.rank = incoming.rank;
    // Learning links are filled only when none are set yet, so a later run (or a
    // user's hand-picked links) is never regressed.
    if (Array.isArray(incoming.resources) && !(existing.resources?.length)) {
      existing.resources = incoming.resources;
    }
    if (Array.isArray(incoming.certifications) && !(existing.certifications?.length)) {
      existing.certifications = incoming.certifications;
    }
    bumped++;
  } else {
    const g = {
      skill: incoming.skill,
      category: incoming.category ?? "",
      demandCount: isRefresh ? 0 : 1,
      firstSeen: today,
      lastSeen: today,
      roles: roleLabel ? [roleLabel] : [],
      priority: incoming.priority ?? "medium",
      rank: typeof incoming.rank === "number" ? incoming.rank : 0,
      status: incoming.status ?? "not-started",
      source: incoming.source ?? "jd",
      note: incoming.note ?? "",
      resources: Array.isArray(incoming.resources) ? incoming.resources : [],
      certifications: Array.isArray(incoming.certifications) ? incoming.certifications : [],
    };
    data.gaps.push(g);
    byName.set(key, g);
    added++;
  }
}

/* --------------------------------------------------------------- append run */

// A refresh leaves the evaluations table untouched — only a scored job is a run.
if (!isRefresh) {
  data.runs.push({
    date: today,
    company: run.company,
    role: run.role,
    profileId: run.profileId ?? null,
    score: run.score ?? null,
    breakdown: run.breakdown ?? null,
    topGaps: Array.isArray(run.topGaps) ? run.topGaps : [],
  });
}
data.updated = today;
// Stamp when the ranks/ideas were last recomputed by update-skill-gaps, so the
// admin can flag "ranks are seeded defaults — not refreshed yet".
if (isRefresh) data.lastRefreshed = today;

/* ------------------------------------------------------- upsert project ideas */

// Buildable projects that close several gaps at once. Upsert by id; a run that
// re-sends an idea refreshes its fields, but ideas are never removed here.
data.projectIdeas ??= [];
const incomingIdeas = Array.isArray(payload.projectIdeas) ? payload.projectIdeas : [];
if (incomingIdeas.length) {
  const ideaById = new Map(data.projectIdeas.map((p) => [norm(p.id), p]));
  for (const idea of incomingIdeas) {
    const id = norm(idea.id);
    if (!id) continue;
    const existing = ideaById.get(id);
    if (existing) {
      Object.assign(existing, idea);
    } else {
      data.projectIdeas.push(idea);
      ideaById.set(id, idea);
    }
  }
}

/* ------------------------------------------------------- order for readers */

// Highest rank first (demand/priority/name as tiebreaks) — one shared comparator.
data.gaps = [...data.gaps].sort(byRank);
data.projectIdeas = [...data.projectIdeas].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));

/* -------------------------------------------------------------------- write */

const writeJson = (path, obj) =>
  writeFileSync(path, (JSON.stringify(obj, null, 2) + "\n").replace(/\n/g, EOL), "utf8");

writeJson(DATA, data);
writeFileSync(VIEW, renderView(data, { eol: EOL }), "utf8");

console.log(
  isRefresh
    ? `skill-gaps: refreshed · +${added} new, ${bumped} re-ranked · ${data.gaps.length} tracked · ` +
        `${data.projectIdeas.length} project ideas`
    : `skill-gaps: +${added} new, ${bumped} bumped · ${data.gaps.length} tracked · ` +
        `run ${roleLabel} scored ${run.score ?? "—"}/100`
);
