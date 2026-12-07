// Jobs tab — paste one or many job postings, queue them, and view a card per job
// with every artifact the pipeline produced (fit score, tailored résumé link,
// matched gaps, suggested projects, research summary).
//
// Queueing writes applications.json (career meta at the repo root — NOT a content
// entity). Processing a queued job is done by running the `process-jobs` skill in
// Claude Code (local or claude.ai/code online), which fills in the artifacts; this
// pane is the queue + viewer, not the engine.

import { useEffect, useMemo, useState } from "react";
import { C, F, mono } from "@/lib/theme";
import { Hover } from "@/lib/Hover";
import { parseJobsInput, makeQueuedJob } from "../tools/job-key.js";
import { STATUSES } from "../tools/applications-view.js";
import { api } from "./api";
import { Button, Select } from "./ui";
import { SkillStatus } from "./SkillStatus";
import { TrackToggle } from "./GapsPane";

const today = () => new Date().toISOString().slice(0, 10);

const STATUS_COLOR = {
  queued: C.muted, scored: C.ink, tailored: C.rust, applied: C.rust,
  interviewing: C.rust, offer: C.rust, rejected: C.muted, skipped: C.muted,
};

export function JobsPane({ deployed, onToast }) {
  const [track, setTrack] = useState("swe"); // swe | game — which registry to view
  const [data, setData] = useState(null);
  const [mtimeMs, setMtimeMs] = useState(null);
  const [ideaTitles, setIdeaTitles] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const [paste, setPaste] = useState("");
  const [filter, setFilter] = useState("");

  const appsFileName = track === "game" ? "applications-game.json" : "applications.json";

  useEffect(() => {
    let alive = true;
    setData(null);
    setErr(null);
    setDirty(false);
    api
      .applications(track)
      .then((r) => {
        if (!alive) return;
        setData(r.doc);
        setMtimeMs(r.mtimeMs);
      })
      .catch((e) => alive && setErr(e.message));
    // Resolve projectIdeaIds → titles for the cards (best-effort; ignore failure).
    api
      .gaps(track)
      .then((r) => {
        if (!alive) return;
        const m = {};
        for (const p of r.doc.projectIdeas ?? []) m[p.id] = p.title;
        setIdeaTitles(m);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [track]);

  const apps = useMemo(() => data?.applications ?? [], [data]);
  const queuedCount = useMemo(() => apps.filter((a) => a.status === "queued").length, [apps]);
  const visible = useMemo(
    () => (filter ? apps.filter((a) => a.status === filter) : apps),
    [apps, filter]
  );

  const patch = (next) => {
    setData((d) => ({ ...d, applications: next }));
    setDirty(true);
  };

  const queue = () => {
    const blocks = parseJobsInput(paste);
    if (!blocks.length) return;
    const seen = new Set(apps.map((a) => a.jobKey));
    const fresh = [];
    let dupes = 0;
    for (const b of blocks) {
      const rec = makeQueuedJob(b, today());
      if (seen.has(rec.jobKey)) {
        dupes++;
        continue;
      }
      seen.add(rec.jobKey);
      fresh.push(rec);
    }
    if (!fresh.length) {
      onToast?.({ bad: true, msg: `Nothing queued — ${dupes} already in the list.` });
      return;
    }
    patch([...fresh, ...apps]);
    setPaste("");
    onToast?.({ msg: `Queued ${fresh.length} job${fresh.length > 1 ? "s" : ""}${dupes ? ` (${dupes} dup skipped)` : ""} — Save, then run /process-jobs.` });
  };

  const setStatus = (jobKey, status) =>
    patch(apps.map((a) => (a.jobKey === jobKey ? { ...a, status } : a)));

  const remove = (jobKey) => {
    if (!window.confirm("Remove this job from the registry?")) return;
    patch(apps.filter((a) => a.jobKey !== jobKey));
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.saveApplications(data, mtimeMs, track);
      setMtimeMs(res.mtimeMs);
      setDirty(false);
      onToast?.({ msg: `Saved ${appsFileName}` });
    } catch (e) {
      onToast?.({ bad: true, msg: e.message });
    } finally {
      setSaving(false);
    }
  };

  if (err) {
    return (
      <div style={{ maxWidth: 1100 }}>
        <TrackToggle track={track} setTrack={setTrack} />
        <div style={mono({ color: C.rust, padding: 20, textTransform: "none", letterSpacing: "0.4px" })}>
          Couldn’t load {appsFileName} — {err}
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <div style={{ maxWidth: 1100 }}>
        <TrackToggle track={track} setTrack={setTrack} />
        <div style={mono({ padding: 20, color: C.muted })}>Loading jobs…</div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1100 }}>
      <TrackToggle track={track} setTrack={setTrack} />

      {/* --------------------------------------------------------- header */}
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ fontFamily: F.tight, fontSize: 28, fontWeight: 600, letterSpacing: "-0.6px" }}>
            Jobs — paste, process, track
          </div>
          <div style={mono({ fontSize: 11, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginTop: 4 })}>
            {track === "game" ? "creative / game track · " : ""}{apps.length} tracked · {queuedCount} queued · updated {data.updated ?? "—"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={mono({ fontSize: 10, color: dirty ? C.rust : C.muted })}>{dirty ? "UNSAVED" : "SAVED"}</div>
          <Button variant="primary" onClick={save} disabled={!dirty || saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <SkillStatus
        title="Pipeline"
        lastRun={data.lastProcessed}
        command="process-jobs"
        attention={queuedCount > 0}
        note={queuedCount > 0 ? `${queuedCount} queued, not processed yet` : "no jobs waiting"}
      />

      {/* ------------------------------------------------------ paste box */}
      <div style={{ border: `1px solid ${C.ink}`, background: C.card, padding: 14, marginBottom: 20 }}>
        <div style={mono({ fontSize: 10, color: C.rust, marginBottom: 6 })}>Queue jobs</div>
        <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginBottom: 8 })}>
          Paste a job description or a URL. For several at once, separate them with a line of <code>---</code> (or paste one URL per line). Save, then run <code>/process-jobs</code>.
        </div>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={6}
          placeholder={"Paste a JD or URL here…\n\n---\n\nAnother job…"}
          style={{ width: "100%", fontFamily: F.mono, fontSize: 12, lineHeight: 1.5, padding: 10, border: `1px solid ${C.hairStrong}`, background: C.paper, color: C.ink, resize: "vertical", boxSizing: "border-box" }}
        />
        <div style={{ marginTop: 10 }}>
          <Button onClick={queue} disabled={!paste.trim()}>+ Queue {parseJobsInput(paste).length || ""} job{parseJobsInput(paste).length === 1 ? "" : "s"}</Button>
        </div>
      </div>

      {/* --------------------------------------------------------- filter */}
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", marginBottom: 12 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={mono({ fontSize: 10, color: C.muted })}>Status</span>
          <div style={{ width: 170 }}>
            <Select value={filter} onChange={setFilter} options={[["", "All"], ...STATUSES.map((s) => [s, s])]} />
          </div>
        </label>
        <div style={mono({ fontSize: 10, color: C.muted, marginLeft: "auto", alignSelf: "center" })}>{visible.length} shown</div>
      </div>

      {/* ---------------------------------------------------------- cards */}
      {apps.length === 0 ? (
        <div style={mono({ color: C.muted, padding: "20px 0" })}>No jobs yet — paste one above to get started.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))", gap: 12 }}>
          {visible.map((a) => (
            <JobCard
              key={a.jobKey}
              app={a}
              deployed={deployed}
              ideaTitles={ideaTitles}
              onStatus={(s) => setStatus(a.jobKey, s)}
              onRemove={() => remove(a.jobKey)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ card */

function JobCard({ app, deployed, ideaTitles, onStatus, onRemove }) {
  const b = app.breakdown ?? {};
  const scored = typeof app.fit === "number";
  const heading = app.company || app.role ? `${app.role ?? "—"}${app.company ? ` · ${app.company}` : ""}` : app.title;

  return (
    <div style={{ border: `1px solid ${C.ink}`, background: C.card, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
      {/* title row */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: F.tight, fontSize: 16, fontWeight: 600, letterSpacing: "-0.2px" }}>{heading}</div>
          {app.url && (
            <a href={app.url} target="_blank" rel="noreferrer" style={mono({ fontSize: 9, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", textDecoration: "underline", wordBreak: "break-all" })}>
              {app.url}
            </a>
          )}
        </div>
        {scored && <FitChip fit={app.fit} />}
      </div>

      {/* status + breakdown */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ width: 150 }}>
          <Select value={app.status} onChange={onStatus} options={STATUSES.map((s) => [s, s])} />
        </div>
        <span style={mono({ fontSize: 9, fontWeight: 700, color: STATUS_COLOR[app.status] ?? C.ink, border: `1px solid ${STATUS_COLOR[app.status] ?? C.ink}`, borderRadius: 2, padding: "2px 6px", textTransform: "uppercase" })}>
          {app.status}
        </span>
      </div>

      {scored && (
        <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>
          stack {b.stack ?? "—"} · impact {b.impact ?? "—"} · domain {b.domain ?? "—"} · ats {b.ats ?? "—"} · edu {b.education ?? "—"}
        </div>
      )}

      {app.profileId && (
        <a href={`/resume/?profile=${app.profileId}`} target="_blank" rel="noreferrer" style={mono({ fontSize: 11, color: C.rust, textDecoration: "underline" })}>
          → Tailored résumé
        </a>
      )}

      {app.status === "queued" && (
        <div style={mono({ fontSize: 10, fontWeight: 400, color: C.rust, textTransform: "none", letterSpacing: "0.4px" })}>
          Queued — run /process-jobs to tailor + score.
        </div>
      )}

      {(app.matchedGaps ?? []).length > 0 && (
        <Row label="Gaps">
          {app.matchedGaps.map((g) => <span key={g} style={chip(C.rust)}>{g}</span>)}
        </Row>
      )}
      {(app.projectIdeaIds ?? []).length > 0 && (
        <Row label="Projects">
          {app.projectIdeaIds.map((id) => <span key={id} style={chip(C.ink)}>{ideaTitles[id] ?? id}</span>)}
        </Row>
      )}

      {app.research && (
        <div style={{ borderTop: `1px solid ${C.hair}`, paddingTop: 8 }}>
          <div style={mono({ fontSize: 9, color: C.muted, marginBottom: 4 })}>Research</div>
          <div style={{ fontFamily: F.body, fontSize: 12, lineHeight: 1.5, color: C.ink }}>{app.research}</div>
        </div>
      )}

      {!deployed && (
        <div style={{ marginTop: 2 }}>
          <Hover as="button" onClick={onRemove} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, ...mono({ fontSize: 9, color: C.muted, textTransform: "none", letterSpacing: "0.4px" }) }} hoverStyle={{ color: C.rust }}>
            remove
          </Hover>
        </div>
      )}
    </div>
  );
}

function FitChip({ fit }) {
  return (
    <div style={{ flex: "0 0 auto", width: 46, height: 46, background: C.ink, color: C.paper, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>
      <span style={{ fontFamily: F.tight, fontSize: 19, fontWeight: 600 }}>{fit}</span>
      <span style={mono({ fontSize: 7, color: "rgba(241,237,226,0.6)", marginTop: 2 })}>FIT</span>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
      <span style={mono({ fontSize: 9, color: C.muted, marginTop: 3, flex: "0 0 auto" })}>{label}</span>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>{children}</div>
    </div>
  );
}

const chip = (color) => mono({
  fontSize: 9, fontWeight: 700, color, border: `1px solid ${color}`, borderRadius: 2,
  padding: "2px 6px", textTransform: "none", letterSpacing: "0.4px",
});
