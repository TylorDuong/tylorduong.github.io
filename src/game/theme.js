// Creative / game portfolio design tokens — a deliberately separate, light
// "studio/gallery" system (Apple / Nothing feel), NOT the SWE site's Deckplate
// paper/ink/rust palette in src/lib/theme.js. White canvas, hairline rules,
// restrained monospace labels, type and imagery do the work.
export const G = {
  bg: "#ffffff",
  bgAlt: "#f6f6f4",
  ink: "#111111",
  sub: "rgba(17,17,17,0.56)",
  faint: "rgba(17,17,17,0.40)",
  hair: "rgba(17,17,17,0.12)",
  hairStrong: "rgba(17,17,17,0.26)",
  accent: "#111111",
};

export const GF = {
  display: "'Inter Tight', sans-serif",
  body: "Inter, sans-serif",
  mono: "'Space Mono', monospace",
};

// Small monospaced eyebrow / label — the one recurring accent, à la Nothing.
export const glabel = (extra = {}) => ({
  fontFamily: GF.mono,
  fontSize: 12,
  fontWeight: 400,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: G.sub,
  ...extra,
});

// Shared page gutter.
export const gwrap = (extra = {}) => ({
  maxWidth: 1240,
  margin: "0 auto",
  padding: "0 40px",
  ...extra,
});
