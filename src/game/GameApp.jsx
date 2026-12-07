import { useCallback, useEffect, useMemo, useState } from "react";
import { G, GF, glabel, gwrap } from "@/game/theme";
import { gameAssets, gameSkillGroups, gameProfile } from "@/game/data";
import { Artifact } from "@/game/components/Artifact";

/* --------------------------------------------------------------- top bar */

function TopBar({ onHome, atAsset }) {
  const links = gameProfile.links || {};
  const ext = [
    ["ArtStation", links.artstation],
    ["YouTube", links.youtube],
    ["itch.io", links.itch],
  ].filter(([, url]) => url);

  return (
    <header
      data-g="topbar"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        background: "rgba(255,255,255,0.82)",
        backdropFilter: "saturate(1.4) blur(10px)",
        borderBottom: `1px solid ${G.hair}`,
      }}
    >
      <div
        style={{
          maxWidth: 1240,
          margin: "0 auto",
          padding: "16px 40px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 20,
        }}
      >
        <button
          onClick={onHome}
          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", alignItems: "baseline", gap: 10 }}
        >
          <span style={{ fontFamily: GF.display, fontSize: 19, fontWeight: 600, letterSpacing: "-0.4px", color: G.ink }}>
            Tylor Duong
          </span>
          <span style={glabel({ fontSize: 11, color: G.faint })}>Creative</span>
        </button>

        <nav data-g="topbar-links" style={{ display: "flex", alignItems: "center", gap: 26 }}>
          {atAsset && (
            <button onClick={onHome} className="g-link" style={{ ...glabel({ color: G.ink }), background: "none", border: "none", padding: 0, cursor: "pointer" }}>
              Work
            </button>
          )}
          {ext.map(([label, url]) => (
            <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="g-link" style={glabel({ color: G.ink })}>
              {label}
            </a>
          ))}
          <a href={gameProfile.resumeUrl || "/game-resume/"} className="g-link" style={glabel({ color: G.ink })}>
            Résumé
          </a>
          {/* Portfolio toggle — back to the SWE site (separate entry, full nav). */}
          <a href="/" className="g-link" style={glabel({ color: G.ink })}>
            Software ↗
          </a>
        </nav>
      </div>
    </header>
  );
}

/* --------------------------------------------------------------- gallery */

function AssetCard({ asset, index, onOpen }) {
  return (
    <button
      className="g-card"
      onClick={() => onOpen(asset.id)}
      style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", display: "block", width: "100%" }}
    >
      <div style={{ overflow: "hidden", border: `1px solid ${G.hair}`, background: G.bgAlt, aspectRatio: "4 / 3" }}>
        {asset.cover ? (
          <img src={asset.cover} alt={asset.title} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", background: asset.accent }} />
        )}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginTop: 16 }}>
        <h3 style={{ fontFamily: GF.display, fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: "-0.4px", color: G.ink }}>
          {asset.title}
        </h3>
        <span style={glabel({ fontSize: 11, color: G.faint })}>{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
        <span style={glabel({ fontSize: 11 })}>{asset.category}</span>
        <span style={{ ...glabel({ fontSize: 11, color: G.faint }) }}>· {asset.year}</span>
      </div>
      <p style={{ margin: "10px 0 0", fontFamily: GF.body, fontSize: 14.5, color: G.sub, maxWidth: 420 }}>{asset.summary}</p>
    </button>
  );
}

function Gallery({ onOpen }) {
  const disciplines = gameProfile.disciplines || [];
  return (
    <main>
      {/* Hero */}
      <section style={gwrap({ paddingTop: 96, paddingBottom: 72 })} data-g="wrap">
        <div style={glabel({ marginBottom: 24 })}>{gameProfile.kicker}</div>
        <h1
          data-g="hero-h1"
          style={{ fontFamily: GF.display, fontSize: 76, fontWeight: 600, lineHeight: 1.02, letterSpacing: "-2.4px", margin: 0, maxWidth: 980, color: G.ink }}
        >
          {gameProfile.tagline}
        </h1>
        {gameProfile.about?.[0] && (
          <p style={{ marginTop: 28, fontFamily: GF.body, fontSize: 19, lineHeight: 1.5, color: G.sub, maxWidth: 680 }}>
            {gameProfile.about[0]}
          </p>
        )}
        {disciplines.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 32 }}>
            {disciplines.map((d) => (
              <span key={d} style={{ ...glabel({ fontSize: 11, color: G.ink }), border: `1px solid ${G.hair}`, padding: "7px 12px" }}>
                {d}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Asset grid */}
      <section style={gwrap({ paddingBottom: 96 })} data-g="wrap">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", borderTop: `1px solid ${G.hairStrong}`, paddingTop: 18, marginBottom: 44 }}>
          <h2 style={glabel({ color: G.ink })}>Selected Work</h2>
          <span style={glabel({ color: G.faint })}>{String(gameAssets.length).padStart(2, "0")} pieces</span>
        </div>
        <div data-g="gallery-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "56px 40px" }}>
          {gameAssets.map((a, i) => (
            <AssetCard key={a.id} asset={a} index={i} onOpen={onOpen} />
          ))}
        </div>
      </section>

      {/* Skills */}
      {gameSkillGroups.length > 0 && (
        <section style={gwrap({ paddingBottom: 96 })} data-g="wrap">
          <h2 style={{ ...glabel({ color: G.ink }), borderTop: `1px solid ${G.hairStrong}`, paddingTop: 18, marginBottom: 32 }}>Tools</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 40 }}>
            {gameSkillGroups.map((g) => (
              <div key={g.id}>
                <div style={glabel({ fontSize: 11, marginBottom: 14 })}>{g.label}</div>
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {g.items.map((it) => (
                    <li key={it} style={{ fontFamily: GF.body, fontSize: 15.5, color: G.ink }}>{it}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

/* ------------------------------------------------------------ asset view */

function AssetView({ asset, onOpen, onHome, prev, next }) {
  return (
    <main style={gwrap({ paddingTop: 64, paddingBottom: 96 })} data-g="wrap">
      <button onClick={onHome} className="g-link" style={{ ...glabel({ color: G.ink }), background: "none", border: "none", padding: 0, cursor: "pointer" }}>
        ← Work
      </button>

      <div style={{ marginTop: 40, display: "flex", gap: 12, alignItems: "baseline" }}>
        <span style={glabel({ color: G.ink })}>{asset.category}</span>
        <span style={glabel({ color: G.faint })}>· {asset.period}</span>
      </div>
      <h1 data-g="asset-h1" style={{ fontFamily: GF.display, fontSize: 64, fontWeight: 600, letterSpacing: "-2px", lineHeight: 1.03, margin: "14px 0 0", color: G.ink }}>
        {asset.title}
      </h1>
      {asset.description && (
        <p style={{ marginTop: 22, fontFamily: GF.body, fontSize: 19, lineHeight: 1.55, color: G.sub, maxWidth: 720 }}>
          {asset.description}
        </p>
      )}
      {asset.tech?.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 24 }}>
          {asset.tech.map((t) => (
            <span key={t} style={{ ...glabel({ fontSize: 11, color: G.ink }), border: `1px solid ${G.hair}`, padding: "6px 11px" }}>{t}</span>
          ))}
        </div>
      )}

      {asset.link && (
        <div style={{ marginTop: 24 }}>
          <a
            href={asset.link}
            target="_blank"
            rel="noopener noreferrer"
            className="g-link"
            style={{ ...glabel({ fontSize: 12, color: G.ink }), border: `1px solid ${G.hairStrong}`, padding: "11px 18px", display: "inline-block" }}
          >
            Play ↗
          </a>
        </div>
      )}

      {/* Process breakdown */}
      <div style={{ marginTop: 24 }}>
        {asset.artifacts.map((art, i) => (
          <Artifact key={i} artifact={art} index={i} title={asset.title} />
        ))}
      </div>

      {/* Prev / Next */}
      <nav style={{ display: "flex", justifyContent: "space-between", gap: 16, borderTop: `1px solid ${G.hairStrong}`, marginTop: 72, paddingTop: 24 }}>
        <button onClick={() => onOpen(prev.id)} className="g-link" style={{ ...glabel({ color: G.ink }), background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}>
          ← {prev.title}
        </button>
        <button onClick={() => onOpen(next.id)} className="g-link" style={{ ...glabel({ color: G.ink }), background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "right" }}>
          {next.title} →
        </button>
      </nav>
    </main>
  );
}

/* --------------------------------------------------------------- footer */

function Footer() {
  const email = gameProfile.contact?.email;
  return (
    <footer style={{ borderTop: `1px solid ${G.hair}`, background: G.bgAlt }}>
      <div style={gwrap({ padding: "48px 40px", display: "flex", flexWrap: "wrap", gap: 20, justifyContent: "space-between", alignItems: "center" })}>
        <div style={glabel({ color: G.faint })}>© {new Date().getFullYear()} Tylor Duong — Creative</div>
        <div style={{ display: "flex", gap: 24 }}>
          {email && (
            <a href={`mailto:${email}`} className="g-link" style={glabel({ color: G.ink })}>{email}</a>
          )}
          <a href="/" className="g-link" style={glabel({ color: G.ink })}>Software portfolio ↗</a>
        </div>
      </div>
    </footer>
  );
}

/* --------------------------------------------------------------- shell */

export default function GameApp() {
  // Deep-linkable asset via ?asset=<id>, mirroring /resume/'s ?profile=.
  const initialId = useMemo(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("asset");
  }, []);
  const [assetId, setAssetId] = useState(
    initialId && gameAssets.some((a) => a.id === initialId) ? initialId : null
  );

  const syncUrl = useCallback((id) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("asset", id);
    else url.searchParams.delete("asset");
    window.history.pushState({ assetId: id }, "", url);
  }, []);

  const open = useCallback(
    (id) => {
      setAssetId(id);
      syncUrl(id);
      window.scrollTo(0, 0);
    },
    [syncUrl]
  );
  const home = useCallback(() => {
    setAssetId(null);
    syncUrl(null);
    window.scrollTo(0, 0);
  }, [syncUrl]);

  // Back/forward buttons.
  useEffect(() => {
    const onPop = () => {
      const id = new URLSearchParams(window.location.search).get("asset");
      setAssetId(id && gameAssets.some((a) => a.id === id) ? id : null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const idx = assetId ? gameAssets.findIndex((a) => a.id === assetId) : -1;
  const asset = idx >= 0 ? gameAssets[idx] : null;
  const prev = asset ? gameAssets[(idx - 1 + gameAssets.length) % gameAssets.length] : null;
  const next = asset ? gameAssets[(idx + 1) % gameAssets.length] : null;

  return (
    <div style={{ background: G.bg, color: G.ink, minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <TopBar onHome={home} atAsset={!!asset} />
      <div style={{ flex: 1 }}>
        {asset ? (
          <AssetView asset={asset} onOpen={open} onHome={home} prev={prev} next={next} />
        ) : (
          <Gallery onOpen={open} />
        )}
      </div>
      <Footer />
    </div>
  );
}
