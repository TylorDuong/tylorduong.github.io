// Pure helpers for the job-application registry — shared by the admin (browser),
// the dev Vite plugin (node), and the app-registry script (node). No deps, no
// imports of data; everything is passed in, so it is safe in the admin bundle.

// Small, stable djb2 hash → short base-36 string. Same output in node + browser.
export function shortHash(str) {
  let h = 5381;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// Collapse whitespace + lowercase so trivial edits don't read as a new posting.
export function normalizeJd(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function extractUrl(text) {
  const m = String(text || "").match(/https?:\/\/[^\s)<>"']+/);
  return m ? m[0] : null;
}

// A stable identity for a job. Prefer the posting URL (normalized to host+path,
// tracking params dropped); fall back to a hash of the normalized JD text.
export function deriveJobKey(url, text) {
  if (url) {
    try {
      const u = new URL(url);
      const host = u.hostname.replace(/^www\./, "");
      const path = u.pathname.replace(/\/+$/, "");
      return `url:${host}${path}`;
    } catch {
      /* not a parseable URL — fall through to text hashing */
    }
  }
  return `text:${shortHash(normalizeJd(text))}`;
}

export const contentHash = (text) => `h:${shortHash(normalizeJd(text))}`;

// A short human label for a queued job before the pipeline fills in company/role.
export function titleOf(text) {
  const firstLine = String(text || "")
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !/^https?:\/\//.test(l));
  const base = (firstLine || extractUrl(text) || "Untitled job").trim();
  return base.length > 90 ? base.slice(0, 88) + "…" : base;
}

// Split a pasted blob into individual jobs. Rules, in order:
//  • if it contains `---` lines, split on those;
//  • else if every non-empty line is a URL, one job per URL;
//  • else treat the whole paste as a single job.
export function parseJobsInput(raw) {
  const text = String(raw || "").trim();
  if (!text) return [];

  if (/\n\s*-{3,}\s*(\n|$)/.test(text)) {
    return text.split(/\n\s*-{3,}\s*(?:\n|$)/).map((b) => b.trim()).filter(Boolean);
  }

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1 && lines.every((l) => /^https?:\/\//.test(l))) {
    return lines;
  }

  return [text];
}

// Build a fresh queued record from one pasted job block.
export function makeQueuedJob(block, today) {
  const url = extractUrl(block);
  return {
    jobKey: deriveJobKey(url, block),
    url: url || null,
    title: titleOf(block),
    company: null,
    role: null,
    jd: block,
    contentHash: contentHash(block),
    status: "queued",
    fit: null,
    breakdown: null,
    profileId: null,
    matchedGaps: [],
    projectIdeaIds: [],
    research: null,
    firstSeen: today,
    lastRun: null,
    history: [],
  };
}
