import { G, GF, glabel } from "@/game/theme";

// One process artifact in an asset breakdown. Switches on `type`:
//   image  -> lazy <img>
//   model  -> poster image when the src is an image, else a download tile (a
//             real in-browser .glb viewer is intentionally out of scope for now)
//   video  -> YouTube/Vimeo iframe (embedUrl precomputed in src/game/data.js),
//             falling back to a link if the URL wasn't recognized
//   audio  -> native <audio controls>
function Media({ artifact, title }) {
  const { type, src, embedUrl, stage, caption } = artifact;
  const alt = `${title} — ${stage}${caption ? `: ${caption}` : ""}`;
  const frame = {
    border: `1px solid ${G.hair}`,
    background: G.bgAlt,
    width: "100%",
    display: "block",
  };

  if (type === "video") {
    if (!embedUrl) {
      return (
        <a href={src} target="_blank" rel="noopener noreferrer" className="g-link" style={glabel({ color: G.ink })}>
          Watch video ↗
        </a>
      );
    }
    return (
      <div style={{ ...frame, position: "relative", aspectRatio: "16 / 9" }}>
        <iframe
          src={embedUrl}
          title={alt}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none" }}
        />
      </div>
    );
  }

  if (type === "audio") {
    return (
      <div style={{ ...frame, padding: "28px 24px", display: "flex", alignItems: "center", gap: 16 }}>
        <span aria-hidden="true" style={{ fontSize: 22, color: G.faint }}>♪</span>
        <audio controls preload="none" src={src} style={{ width: "100%" }}>
          Your browser does not support the audio element.
        </audio>
      </div>
    );
  }

  const isImageSrc = /\.(png|jpe?g|webp|gif|svg|avif)(\?|#|$)/i.test(src);
  if (type === "model" && !isImageSrc) {
    return (
      <div style={{ ...frame, padding: "48px 24px", textAlign: "center" }}>
        <div style={glabel({ color: G.faint, marginBottom: 12 })}>3D Model</div>
        <a href={src} target="_blank" rel="noopener noreferrer" className="g-link" style={{ ...glabel({ color: G.ink }), fontSize: 13 }}>
          Download / view model ↗
        </a>
      </div>
    );
  }

  // image, or a model whose src is actually a rendered still.
  return <img src={src} alt={alt} loading="lazy" style={{ ...frame, height: "auto" }} />;
}

export function Artifact({ artifact, index, title }) {
  const n = String(index + 1).padStart(2, "0");
  return (
    <section style={{ borderTop: `1px solid ${G.hair}`, paddingTop: 28, marginTop: 56 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 14,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <span style={glabel({ color: G.faint })}>{n}</span>
        <h3 style={{ fontFamily: GF.display, fontSize: 24, fontWeight: 600, margin: 0, letterSpacing: "-0.5px" }}>
          {artifact.stage}
        </h3>
      </div>
      <Media artifact={artifact} title={title} />
      {artifact.caption && (
        <p style={{ margin: "16px 0 0", fontFamily: GF.body, fontSize: 15, color: G.sub, maxWidth: 680 }}>
          {artifact.caption}
        </p>
      )}
    </section>
  );
}
