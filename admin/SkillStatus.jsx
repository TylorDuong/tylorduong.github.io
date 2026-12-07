// A small banner that tells you when a career-data skill last ran and how to run
// it. Used by the Jobs + Skill Gaps tabs so "when should I run /process-jobs or
// /update-skill-gaps?" is answered inline instead of being tribal knowledge.
//
// Turns rust/attention-toned when the data is stale or has never been refreshed
// (e.g. ranks are still seeded defaults), muted when it's fresh.

import { C, F, mono } from "@/lib/theme";

export function SkillStatus({ title, lastRun, command, note, attention }) {
  const warn = attention ?? !lastRun;
  return (
    <div
      style={{
        border: `1px solid ${warn ? C.rust : C.hair}`,
        background: warn ? C.tint : "transparent",
        padding: "9px 12px",
        margin: "12px 0",
        display: "flex",
        gap: 10,
        alignItems: "baseline",
        flexWrap: "wrap",
      }}
    >
      <span style={mono({ fontSize: 10, color: warn ? C.rust : C.ink })}>{title}</span>
      <span style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>
        {lastRun ? `last run ${lastRun}` : "not run yet"}
        {note ? ` · ${note}` : ""}
      </span>
      <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6 }}>
        <span style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>run</span>
        <code
          style={{
            fontFamily: F.mono,
            fontSize: 11,
            fontWeight: 700,
            color: C.paper,
            background: C.ink,
            padding: "2px 7px",
            borderRadius: 2,
            whiteSpace: "nowrap",
          }}
        >
          /{command}
        </code>
        <span style={mono({ fontSize: 10, fontWeight: 400, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>
          in Claude Code
        </span>
      </span>
    </div>
  );
}
