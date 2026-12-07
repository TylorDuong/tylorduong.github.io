// Adapter over the creative-portfolio JSON, parallel to src/data.js but for
// /game. Derives display values for the game assets, the game-only skill
// groups, and the game profile. Reuses the shared date + video utilities so
// ordering and YouTube/Vimeo embedding behave exactly like the main site.

import gameAssetsRaw from "@content/game-assets.json";
import gameProfileRaw from "@content/game-profile.json";
import { categories as skillCategories } from "@content/skills.json";

import { byRecency, periodLabel, yearLabel } from "@/lib/dates";
import { toEmbedUrl } from "@/lib/video";

/* ------------------------------------------------------------- assets */

// Each artifact gains a normalized `embedUrl` for video types so the Artifact
// component never re-parses the raw link.
const withArtifacts = (a) => ({
  ...a,
  year: yearLabel(a.start, a.end),
  period: periodLabel(a.start, a.end),
  artifacts: (a.artifacts || []).map((art) => ({
    ...art,
    embedUrl: art.type === "video" ? toEmbedUrl(art.src) : null,
  })),
});

export const gameAssets = [...gameAssetsRaw].sort(byRecency).map(withArtifacts);

// Assets selected for the game résumé, honoring `resume.order` then recency.
export const gameResumeAssets = gameAssets
  .filter((a) => a.resume?.include !== false)
  .slice()
  .sort((a, b) => {
    const ao = a.resume?.order ?? null;
    const bo = b.resume?.order ?? null;
    if (ao != null && bo != null) return ao - bo;
    if (ao != null) return -1;
    if (bo != null) return 1;
    return 0; // preserve the byRecency order from gameAssets
  });

/* ------------------------------------------------------------- skills */

// Only the game-tagged categories (Game & 3D, Art & Animation, Audio).
export const gameSkillGroups = skillCategories.filter((c) => c.portfolio === "game");

/* ------------------------------------------------------------ profile */

export const gameProfile = gameProfileRaw;
