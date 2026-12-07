import { Fragment } from "react";
import { periodLabel } from "@/lib/dates";
import { gameProfile, gameResumeAssets, gameSkillGroups } from "@/game/data";

// The creative / game-dev résumé. A second data-driven print page alongside
// /resume/ and /cv/, but sourced from the game portfolio (assets + game skill
// categories) instead of the SWE content. Reuses src/resume/print.css wholesale
// so "Print / Save PDF", page margins and the header/footer suppression behave
// identically.

function Sep() {
  return <span className="r-sep"> &nbsp;|&nbsp; </span>;
}

function Entry({ title, org, when, lead, tech }) {
  return (
    <div className="r-entry">
      <div className="r-row">
        <div>
          <span className="r-title">{title}</span>
          {org && <span className="r-org"> — {org}</span>}
        </div>
        {when && <div className="r-when">{when}</div>}
      </div>
      {lead && <div className="r-tech">{lead}</div>}
      {tech?.length > 0 && (
        <div className="r-tech">
          <b>Tools:</b> {tech.join(", ")}
        </div>
      )}
    </div>
  );
}

export function GameResume() {
  const links = gameProfile.links || {};
  const email = gameProfile.contact?.email;
  const contactItems = [
    email && { key: "email", node: <a href={`mailto:${email}`}>{email}</a> },
    links.artstation && { key: "artstation", node: <a href={links.artstation}>ArtStation</a> },
    links.youtube && { key: "youtube", node: <a href={links.youtube}>YouTube</a> },
    links.itch && { key: "itch", node: <a href={links.itch}>itch.io</a> },
  ].filter(Boolean);

  const interleave = (items) =>
    items.flatMap((it, i) => [
      ...(i === 0 ? [] : [<Sep key={`sep-${it.key}`} />]),
      <Fragment key={it.key}>{it.node}</Fragment>,
    ]);

  return (
    <>
      <div className="r-toolbar no-print">
        <button className="r-btn" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <div className="r-page">
        {/* header */}
        <header>
          <h1 className="r-name">{gameProfile.name}</h1>
          <div className="r-contact">
            {gameProfile.kicker && (
              <>
                {gameProfile.kicker}
                <br />
              </>
            )}
            {interleave(contactItems)}
          </div>
          {gameProfile.about?.[0] && <p className="r-summary">{gameProfile.about[0]}</p>}
        </header>

        {/* disciplines */}
        {gameProfile.disciplines?.length > 0 && (
          <>
            <h2 className="r-h2">Disciplines</h2>
            <div className="r-entry">
              <div className="r-skillrow">{gameProfile.disciplines.join(" · ")}</div>
            </div>
          </>
        )}

        {/* tools */}
        {gameSkillGroups.length > 0 && (
          <>
            <h2 className="r-h2">Tools</h2>
            <div className="r-entry">
              {gameSkillGroups.map((g) => (
                <div className="r-skillrow" key={g.id}>
                  <b>{g.label}:</b> {g.items.join(", ")}
                </div>
              ))}
            </div>
          </>
        )}

        {/* selected work */}
        {gameResumeAssets.length > 0 && (
          <>
            <h2 className="r-h2">Selected Work</h2>
            {gameResumeAssets.map((a) => (
              <Entry
                key={a.id}
                title={a.title}
                org={a.category}
                when={periodLabel(a.start, a.end, { title: true })}
                lead={a.description || a.summary}
                tech={a.tech}
              />
            ))}
          </>
        )}
      </div>
    </>
  );
}
