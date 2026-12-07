#!/usr/bin/env node
// Merges processed job results into the job-application registry:
//
//   node .claude/skills/process-jobs/scripts/app-registry.mjs <payload.json>
//
// The payload is produced by the process-jobs skill after it has researched,
// tailored, and scored each queued job (the pipeline is agent work; this script
// only does the deterministic bookkeeping). It upserts each result into
// applications.json by jobKey, appends dated score history, regenerates the
// human-readable APPLICATIONS.md, and stamps lastProcessed.
//
//   { "results": [ { "jobKey","company","role","profileId","status","fit",
//                    "breakdown": {...}, "matchedGaps":[], "projectIdeaIds":[],
//                    "research": "…" }, ... ] }
//
// applications.json lives at the repo root on purpose: career meta, not site
// content — out of content/, out of ENTITIES, out of the build.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { renderApplications } from "../../../../tools/applications-view.js";
import { contentHash } from "../../../../tools/job-key.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

// Default "swe" keeps the original file names (every existing caller unchanged);
// "game" routes to a parallel registry for art/creative applications.
const TRACK_FILES = {
  swe: { data: "applications.json", view: "APPLICATIONS.md" },
  game: { data: "applications-game.json", view: "APPLICATIONS-GAME.md" },
};

// Usage: app-registry.mjs <payload.json> [--track swe|game]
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

const payloadPath = positional[0];
if (!payloadPath || !existsSync(payloadPath)) {
  console.error("usage: app-registry.mjs <payload.json> [--track swe|game]");
  process.exit(2);
}

let payload;
try {
  payload = JSON.parse(readFileSync(payloadPath, "utf8"));
} catch (e) {
  console.error(`payload isn't valid JSON: ${e.message}`);
  process.exit(2);
}
const results = Array.isArray(payload.results) ? payload.results : [];
const today = payload.date || new Date().toISOString().slice(0, 10);

let EOL = "\n";
let data = { version: 1, updated: today, lastProcessed: null, applications: [] };
if (existsSync(DATA)) {
  const raw = readFileSync(DATA, "utf8");
  EOL = raw.includes("\r\n") ? "\r\n" : "\n";
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error(`applications.json exists but won't parse: ${e.message}`);
    process.exit(1);
  }
}
data.version ??= 1;
data.applications ??= [];

const byKey = new Map(data.applications.map((a) => [a.jobKey, a]));
let updated = 0;
let created = 0;

for (const r of results) {
  if (!r.jobKey) continue;
  const existing = byKey.get(r.jobKey);
  const patch = {
    company: r.company ?? existing?.company ?? null,
    role: r.role ?? existing?.role ?? null,
    profileId: r.profileId ?? existing?.profileId ?? null,
    status: r.status ?? "scored",
    fit: r.fit ?? null,
    breakdown: r.breakdown ?? null,
    matchedGaps: Array.isArray(r.matchedGaps) ? r.matchedGaps : existing?.matchedGaps ?? [],
    projectIdeaIds: Array.isArray(r.projectIdeaIds) ? r.projectIdeaIds : existing?.projectIdeaIds ?? [],
    research: r.research ?? existing?.research ?? null,
    lastRun: today,
  };
  if (existing) {
    Object.assign(existing, patch);
    if (typeof r.fit === "number") existing.history = [...(existing.history ?? []), { date: today, score: r.fit }];
    updated++;
  } else {
    data.applications.push({
      jobKey: r.jobKey,
      url: r.url ?? null,
      title: r.role && r.company ? `${r.role} @ ${r.company}` : r.jobKey,
      jd: r.jd ?? null,
      contentHash: r.jd ? contentHash(r.jd) : null,
      firstSeen: today,
      history: typeof r.fit === "number" ? [{ date: today, score: r.fit }] : [],
      ...patch,
    });
    created++;
  }
}

data.updated = today;
data.lastProcessed = today;

const writeJson = (p, obj) =>
  writeFileSync(p, (JSON.stringify(obj, null, 2) + "\n").replace(/\n/g, EOL), "utf8");

writeJson(DATA, data);
writeFileSync(VIEW, renderApplications(data, { eol: EOL }), "utf8");

console.log(
  `applications: ${created} new, ${updated} updated · ${data.applications.length} tracked · ` +
    `${data.applications.filter((a) => a.status === "queued").length} still queued`
);
