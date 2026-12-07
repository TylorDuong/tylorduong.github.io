// Skill Gaps tab — view the lacking skills scraped by the evaluate-job-accuracy
// pipeline (skill-gaps.json), with suggested learning resources / certifications
// per gap, and a learning-status tracker (not-started / learning / done).
//
// Self-contained: loads skill-gaps.json via api.gaps() on mount, keeps its own
// local state, and saves via api.saveGaps (which also regenerates SKILL_GAPS.md
// server-side). skill-gaps.json is NOT a content entity, so this bypasses the
// App-level entity store entirely. In the deployed admin the backend is
// read-only (github-api.saveGaps throws), so status editing is disabled there.

import { useEffect, useMemo, useState } from "react";
import { C, F, mono } from "@/lib/theme";
import { Hover } from "@/lib/Hover";
import { byRank } from "../tools/skill-gaps-view.js";
import { api } from "./api";
import { Button, Select } from "./ui";
import { SkillStatus } from "./SkillStatus";

const STATUSES = ["not-started", "learning", "done"];
const STATUS_LABEL = { "not-started": "Not started", learning: "Learning", done: "Done" };
const PRIORITY_COLOR = { high: C.rust, medium: C.ink, low: C.muted };
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const STATUS_RANK = { learning: 0, "not-started": 1, done: 2 };

const SORTS = {
  rank: { label: "Rank", fn: byRank },
  demand: { label: "Demand", fn: (a, b) => (b.demandCount ?? 0) - (a.demandCount ?? 0) || byRank(a, b) },
  priority: { label: "Priority", fn: (a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) || byRank(a, b) },
  status: { label: "Status", fn: (a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) || byRank(a, b) },
};

export function GapsPane({ deployed, onToast }) {
  const [track, setTrack] = useState("swe"); // swe | game — which tracker to view
  const [data, setData] = useState(null);
  const [mtimeMs, setMtimeMs] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const [filters, setFilters] = useState({ status: "", priority: "", category: "" });
  const [sort, setSort] = useState("rank");
  const [refreshing, setRefreshing] = useState(false);

  const gapsFileName = track === "game" ? "skill-gaps-game.json" : "skill-gaps.json";
  const gapsViewName = track === "game" ? "SKILL_GAPS-GAME.md" : "SKILL_GAPS.md";

  useEffect(() => {
    let alive = true;
    setData(null);
    setErr(null);
    setDirty(false);
    api
      .gaps(track)
      .then((r) => {
        if (!alive) return;
        setData(r.doc);
        setMtimeMs(r.mtimeMs);
      })
      .catch((e) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [track]);

  // Memoised so the `?? []` fallback keeps a stable identity and doesn't
  // invalidate the memos below on every render.
  const gaps = useMemo(() => data?.gaps ?? [], [data]);
  const runs = useMemo(() => data?.runs ?? [], [data]);
  const ideas = useMemo(() => data?.projectIdeas ?? [], [data]);

  const categories = useMemo(
    () => [...new Set(gaps.map((g) => g.category).filter(Boolean))].sort(),
    [gaps]
  );

  const counts = useMemo(() => {
    const c = { "not-started": 0, learning: 0, done: 0 };
    for (const g of gaps) c[g.status] = (c[g.status] ?? 0) + 1;
    return c;
  }, [gaps]);

  const visible = useMemo(
    () =>
      gaps
        .filter(
          (g) =>
            (!filters.status || g.status === filters.status) &&
            (!filters.priority || g.priority === filters.priority) &&
            (!filters.category || g.category === filters.category)
        )
        .sort((SORTS[sort] ?? SORTS.rank).fn),
    [gaps, filters, sort]
  );

  const setStatus = (skill, status) => {
    setData((d) => ({ ...d, gaps: d.gaps.map((g) => (g.skill === skill ? { ...g, status } : g)) }));
    setDirty(true);
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await api.refreshGaps();
      onToast?.({ msg: "Refresh started — the update-skill-gaps workflow is running in Actions (~1–2 min)." });
    } catch (e) {
      onToast?.({ bad: true, msg: `Couldn’t start refresh: ${e.message}` });
    } finally {
      setRefreshing(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.saveGaps(data, mtimeMs, track);
      setMtimeMs(res.mtimeMs);
      setDirty(false);
      onToast?.({ msg: `Saved ${gapsFileName} — ${gapsViewName} regenerated.` });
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
          Couldn’t load {gapsFileName} — {err}
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <div style={{ maxWidth: 1100 }}>
        <TrackToggle track={track} setTrack={setTrack} />
        <div style={mono({ padding: 20, color: C.muted })}>Loading skill gaps…</div>
      </div>
    );
  }

  const runsRecent = [...runs].slice(-12).reverse();

  return (
    <div style={{ maxWidth: 1100 }}>
      <TrackToggle track={track} setTrack={setTrack} />

      {/* --------------------------------------------------------- header */}
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ fontFamily: F.tight, fontSize: 28, fontWeight: 600, letterSpacing: "-0.6px" }}>
            Skill gaps — what to learn next
          </div>
          <div style={mono({ fontSize: 11, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginTop: 4 })}>
            {track === "game" ? "creative / game track · " : ""}{gaps.length} tracked · {counts.learning} learning · {counts.done} done · updated {data.updated}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {deployed ? (
            track === "swe" && (
              <Button variant="primary" onClick={refresh} disabled={refreshing}>
                {refreshing ? "Starting…" : "Refresh gaps & ideas"}
              </Button>
            )
          ) : (
            <>
              <div style={mono({ fontSize: 10, color: dirty ? C.rust : C.muted })}>{dirty ? "UNSAVED" : "SAVED"}</div>
              <Button variant="primary" onClick={save} disabled={!dirty || saving}>
                {saving ? "Saving…" : "Save statuses"}
              </Button>
            </>
          )}
        </div>
      </div>

      <SkillStatus
        title="Ranks & project ideas"
        lastRun={data.lastRefreshed}
        command="update-skill-gaps"
        attention={!data.lastRefreshed}
        note={data.lastRefreshed ? "" : "ranks are seeded defaults — not computed yet"}
      />

      {deployed && (
        <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginTop: -4, marginBottom: 8, padding: "8px 10px", border: `1px solid ${C.hair}` })}>
          Status editing is in the local admin. “Refresh gaps & ideas” runs update-skill-gaps in GitHub Actions — needs the ANTHROPIC_API_KEY repo secret.
        </div>
      )}

      {/* -------------------------------------------------------- filters */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", margin: "20px 0 8px" }}>
        <Filter label="Sort by" value={sort} onChange={setSort}
          options={Object.entries(SORTS).map(([k, v]) => [k, v.label])} />
        <Filter label="Status" value={filters.status} onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
          options={[["", "All"], ...STATUSES.map((s) => [s, STATUS_LABEL[s]])]} />
        <Filter label="Priority" value={filters.priority} onChange={(v) => setFilters((f) => ({ ...f, priority: v }))}
          options={[["", "All"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]} />
        <Filter label="Category" value={filters.category} onChange={(v) => setFilters((f) => ({ ...f, category: v }))}
          options={[["", "All"], ...categories.map((c) => [c, c])]} />
        {(filters.status || filters.priority || filters.category) && (
          <Button onClick={() => setFilters({ status: "", priority: "", category: "" })}>Clear</Button>
        )}
        <div style={mono({ fontSize: 10, color: C.muted, marginLeft: "auto", alignSelf: "center" })}>
          {visible.length} shown
        </div>
      </div>

      {/* ----------------------------------------------------------- gaps */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
        {visible.map((g) => (
          <GapCard key={g.skill} gap={g} deployed={deployed} onStatus={(s) => setStatus(g.skill, s)} />
        ))}
        {visible.length === 0 && (
          <div style={mono({ color: C.muted, padding: 20 })}>No gaps match these filters.</div>
        )}
      </div>

      {/* -------------------------------------------------------- project ideas */}
      <div style={{ ...mono({ fontSize: 12 }), margin: "40px 0 6px", borderBottom: `2px solid ${C.ink}`, paddingBottom: 6 }}>
        Project ideas
      </div>
      <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginBottom: 12 })}>
        Buildable projects that close several gaps at once and exercise skills you already have. Build one → run the <code>add-project</code> skill to add it to your portfolio.
      </div>
      {ideas.length === 0 ? (
        <div style={mono({ fontSize: 11, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>
          None yet — run <code>/update-skill-gaps</code> to generate ideas.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
          {[...ideas].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0)).map((p) => (
            <IdeaCard key={p.id} idea={p} />
          ))}
        </div>
      )}

      {/* ------------------------------------------------ recent evaluations */}
      <div style={{ ...mono({ fontSize: 12 }), margin: "40px 0 12px", borderBottom: `2px solid ${C.ink}`, paddingBottom: 6 }}>
        Recent evaluations
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: F.body, fontSize: 13 }}>
          <thead>
            <tr>
              {["Date", "Role", "Score", "Stack", "Impact", "Domain", "ATS", "Edu"].map((h) => (
                <th key={h} style={th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runsRecent.map((r, i) => {
              const b = r.breakdown ?? {};
              return (
                <tr key={`${r.date}-${r.company}-${i}`} style={{ background: i % 2 ? C.rowAlt : "transparent" }}>
                  <td style={td}>{r.date}</td>
                  <td style={td}>{r.role} @ {r.company}</td>
                  <td style={{ ...td, fontWeight: 700 }}>{r.score ?? "—"}/100</td>
                  <td style={td}>{b.stack ?? "—"}</td>
                  <td style={td}>{b.impact ?? "—"}</td>
                  <td style={td}>{b.domain ?? "—"}</td>
                  <td style={td}>{b.ats ?? "—"}</td>
                  <td style={td}>{b.education ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- pieces */

// SWE | Game segmented control. The two tracks are separate files
// (skill-gaps.json vs skill-gaps-game.json), so switching reloads.
export function TrackToggle({ track, setTrack }) {
  const opts = [["swe", "Software"], ["game", "Creative / Game"]];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
      <span style={mono({ fontSize: 10, color: C.muted })}>Track</span>
      <div style={{ display: "inline-flex", border: `1px solid ${C.ink}` }}>
        {opts.map(([id, label], i) => {
          const active = track === id;
          return (
            <Hover
              key={id}
              as="button"
              onClick={() => setTrack(id)}
              style={{
                border: "none",
                borderLeft: i === 0 ? "none" : `1px solid ${C.hair}`,
                background: active ? C.ink : "transparent",
                color: active ? C.paper : C.ink,
                cursor: "pointer",
                padding: "7px 14px",
                ...mono({ fontSize: 10 }),
              }}
              hoverStyle={active ? {} : { background: C.tint }}
            >
              {label}
            </Hover>
          );
        })}
      </div>
    </div>
  );
}

function Filter({ label, value, onChange, options }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={mono({ fontSize: 10, color: C.muted })}>{label}</span>
      <div style={{ width: 170 }}>
        <Select value={value} onChange={onChange} options={options} />
      </div>
    </label>
  );
}

function GapCard({ gap, deployed, onStatus }) {
  const resources = gap.resources ?? [];
  const certs = gap.certifications ?? [];
  const done = gap.status === "done";

  return (
    <div style={{ border: `1px solid ${C.ink}`, background: C.card, padding: "14px 16px", opacity: done ? 0.72 : 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 320px", minWidth: 0, display: "flex", gap: 12 }}>
          <RankChip rank={gap.rank} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: F.tight, fontSize: 17, fontWeight: 600, letterSpacing: "-0.2px", textDecoration: done ? "line-through" : "none" }}>
              {gap.skill}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 7 }}>
              <Badge>{gap.category || "uncategorized"}</Badge>
              <Badge color={PRIORITY_COLOR[gap.priority] ?? C.ink}>{gap.priority} priority</Badge>
              <Badge>demand ×{gap.demandCount ?? 0}</Badge>
              <Badge>{gap.source}</Badge>
            </div>
          </div>
        </div>
        <StatusPicker value={gap.status} onChange={onStatus} disabled={deployed} />
      </div>

      {gap.note && (
        <div style={{ fontFamily: F.body, fontSize: 13, lineHeight: 1.5, color: C.ink, marginTop: 10 }}>{gap.note}</div>
      )}

      {(gap.roles ?? []).length > 0 && (
        <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginTop: 8 })}>
          Seen for: {(gap.roles ?? []).join(" · ")}
        </div>
      )}

      {/* ------------------------------------------------------ learn links */}
      <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${C.hair}` }}>
        <div style={mono({ fontSize: 10, color: C.rust, marginBottom: 6 })}>Learn</div>
        {resources.length === 0 && certs.length === 0 ? (
          <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>
            No resources recorded yet — a future evaluate run will suggest some.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {resources.map((r, i) => (
              <LearnLink key={`r${i}`} icon="📘" label={r.label} url={r.url} tag={r.type} />
            ))}
            {certs.map((c, i) => (
              <LearnLink key={`c${i}`} icon="🎓" label={c.label} url={c.url} tag={c.provider} tagKind="cert" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function LearnLink({ icon, label, url, tag, tagKind }) {
  const body = (
    <>
      <span aria-hidden>{icon}</span>
      <span style={{ fontFamily: F.body, fontSize: 13, textDecoration: url ? "underline" : "none" }}>{label}</span>
      {tag && (
        <span style={mono({ fontSize: 9, fontWeight: 700, color: tagKind === "cert" ? C.rust : C.muted, border: `1px solid ${tagKind === "cert" ? C.rust : C.hairStrong}`, borderRadius: 2, padding: "1px 5px", textTransform: "uppercase" })}>
          {tag}
        </span>
      )}
    </>
  );
  const common = { style: { display: "inline-flex", alignItems: "center", gap: 7, color: C.ink } };
  return url ? (
    <Hover
      as="a"
      href={url}
      target="_blank"
      rel="noreferrer"
      {...common}
      hoverStyle={{ color: C.rust }}
    >
      {body}
    </Hover>
  ) : (
    <span {...common}>{body}</span>
  );
}

function StatusPicker({ value, onChange, disabled }) {
  return (
    <div style={{ display: "inline-flex", border: `1px solid ${C.ink}`, height: "fit-content" }}>
      {STATUSES.map((s) => {
        const active = value === s;
        return (
          <Hover
            key={s}
            as="button"
            onClick={disabled ? undefined : () => onChange(s)}
            disabled={disabled}
            style={{
              border: "none",
              borderLeft: s === "not-started" ? "none" : `1px solid ${C.hair}`,
              background: active ? C.ink : "transparent",
              color: active ? C.paper : C.ink,
              cursor: disabled ? "default" : "pointer",
              padding: "7px 11px",
              ...mono({ fontSize: 10 }),
              opacity: disabled && !active ? 0.4 : 1,
            }}
            hoverStyle={disabled || active ? {} : { background: C.tint }}
          >
            {STATUS_LABEL[s]}
          </Hover>
        );
      })}
    </div>
  );
}

function Badge({ children, color = C.ink }) {
  return (
    <span style={mono({ fontSize: 9, fontWeight: 700, color, border: `1px solid ${color}`, borderRadius: 2, padding: "2px 6px", textTransform: "uppercase", letterSpacing: "0.6px" })}>
      {children}
    </span>
  );
}

// The numeric priority score, shown as a filled square so it reads at a glance.
function RankChip({ rank }) {
  return (
    <div
      title="Priority rank (0–100) — job relevance × how it complements your skills"
      style={{ flex: "0 0 auto", width: 46, height: 46, background: C.ink, color: C.paper, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1 }}
    >
      <span style={{ fontFamily: F.tight, fontSize: 20, fontWeight: 600 }}>{rank ?? "—"}</span>
      <span style={mono({ fontSize: 7, color: "rgba(241,237,226,0.6)", marginTop: 2 })}>RANK</span>
    </div>
  );
}

function IdeaCard({ idea }) {
  return (
    <div style={{ border: `1px solid ${C.ink}`, background: C.card, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <div style={{ fontFamily: F.tight, fontSize: 16, fontWeight: 600, letterSpacing: "-0.2px" }}>{idea.title}</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flex: "0 0 auto" }}>
          {idea.difficulty && <Badge color={C.muted}>{idea.difficulty}</Badge>}
          <Badge color={C.rust}>rank {idea.rank ?? "—"}</Badge>
        </div>
      </div>
      <div style={{ fontFamily: F.body, fontSize: 13, lineHeight: 1.5, color: C.ink }}>{idea.summary}</div>

      {(idea.closesGaps ?? []).length > 0 && (
        <IdeaRow label="Closes">
          {idea.closesGaps.map((g) => (
            <span key={g} style={chip(C.rust)}>{g}</span>
          ))}
        </IdeaRow>
      )}
      {(idea.usesExistingSkills ?? []).length > 0 && (
        <IdeaRow label="Uses your">
          {idea.usesExistingSkills.map((s) => (
            <span key={s} style={chip(C.ink)}>{s}</span>
          ))}
        </IdeaRow>
      )}
      {(idea.stack ?? []).length > 0 && (
        <div style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px", marginTop: 2 })}>
          Stack: {idea.stack.join(" · ")}
        </div>
      )}
    </div>
  );
}

function IdeaRow({ label, children }) {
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

const th = {
  ...mono({ fontSize: 10, color: C.muted }),
  textAlign: "left",
  padding: "8px 10px",
  borderBottom: `2px solid ${C.ink}`,
  whiteSpace: "nowrap",
};
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.hair}`, verticalAlign: "top" };
