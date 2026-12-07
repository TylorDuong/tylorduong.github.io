import { useMemo } from "react";
import { C, mono } from "@/lib/theme";
import { Hover } from "@/lib/Hover";
import { yearLabel } from "@/lib/dates";
import {
  PROJECT_KINDS,
  EXPERIENCE_KINDS,
  ACCENT_PRESETS,
  ASSET_CATEGORIES,
  ARTIFACT_TYPES,
  slugify,
  initials,
} from "../tools/content-schema.js";
import { Field, Text, Area, Select, TagInput, ListEditor, Button, MonthInput, MiniBtn } from "./ui";
import { input } from "./styles";
import { ImageDrop } from "./ImageDrop";
import { Placement } from "./Placement";

const two = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 };

const isVideoUrl = (v) => /^https?:\/\//i.test(String(v || "").trim());

/**
 * Ordered mix of image uploads and video links that becomes a project's
 * carousel (src/lib/video.js → toGallery). An item is a video when it reads
 * like a URL, otherwise an uploaded image path; type is inferred from the value
 * so the stored form stays a flat array of strings. The first item leads the
 * carousel.
 */
function GalleryEditor({ value = [], onChange, titleSlug }) {
  const set = (i, v) => onChange(value.map((x, j) => (j === i ? v : x)));
  const move = (i, d) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i) => onChange(value.filter((_, j) => j !== i));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {value.map((v, i) => (
        <div key={i} style={{ display: "flex", gap: 6, alignItems: "flex-start", border: "1px solid rgba(22,25,15,0.42)", padding: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={mono({ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 6, textTransform: "none", letterSpacing: "0.4px" })}>
              {`Slide ${i + 1} — ${isVideoUrl(v) ? "Video" : "Image"}`}
            </div>
            {isVideoUrl(v) ? (
              <Text value={v} onChange={(nv) => set(i, nv)} placeholder="https://youtube.com/watch?v=…" />
            ) : (
              <ImageDrop value={v} onChange={(nv) => set(i, nv)} kind="projects" suggestedName={`${titleSlug}-${i + 1}`} />
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <MiniBtn onClick={() => move(i, -1)} disabled={i === 0} title="Move up">↑</MiniBtn>
            <MiniBtn onClick={() => move(i, 1)} disabled={i === value.length - 1} title="Move down">↓</MiniBtn>
            <MiniBtn onClick={() => remove(i)} title="Remove" danger>×</MiniBtn>
          </div>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8 }}>
        <Button onClick={() => onChange([...value, ""])}>+ Add image</Button>
        <Button onClick={() => onChange([...value, "https://"])}>+ Add video</Button>
      </div>
    </div>
  );
}

function Swatches({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      {ACCENT_PRESETS.map((hex) => (
        <Hover
          key={hex}
          as="button"
          onClick={() => onChange(hex)}
          title={hex}
          style={{
            width: 26,
            height: 26,
            background: hex,
            border: `2px solid ${value === hex ? C.ink : "transparent"}`,
            outline: `1px solid rgba(22,25,15,0.3)`,
            cursor: "pointer",
            padding: 0,
          }}
          hoverStyle={{ transform: "scale(1.12)" }}
        />
      ))}
      <input
        type="color"
        value={value || "#000000"}
        onChange={(e) => onChange(e.target.value)}
        style={{ width: 34, height: 26, padding: 0, border: `1px solid ${C.ink}`, background: "none", cursor: "pointer" }}
        title="Custom colour"
      />
    </div>
  );
}

/* ---------------------------------------------------------------- project */

export function ProjectForm({ rec, all, patch, ctx }) {
  const errs = ctx.errorsFor(rec.id);
  const categories = useMemo(
    () => [...new Set(all.map((p) => p.category).filter(Boolean))].sort(),
    [all]
  );

  return (
    <div>
      <div style={two}>
        <Field label="Title" error={errs["title"]}>
          <Text
            value={rec.title}
            onChange={(v) => {
              // Track the title until the record is first saved; after that the
              // id is a stable key and renaming the title must not move it.
              const next = { title: v };
              if (rec._isNew) {
                next.id = slugify(v) || rec.id;
                next.code = initials(v);
              }
              patch(next);
            }}
            placeholder="ShelfSmart"
          />
        </Field>
        <Field label="Category" hint="Free text; existing values offered.">
          <input
            style={input}
            list="admin-categories"
            value={rec.category ?? ""}
            onChange={(e) => patch({ category: e.target.value })}
            placeholder="AI / EDTECH"
          />
          <datalist id="admin-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>

      <div style={two}>
        <Field label="Start" error={errs["start"]}>
          <MonthInput value={rec.start} onChange={(v) => patch({ start: v })} />
        </Field>
        <Field label="End" error={errs["end"]} hint={`Card will read "${yearLabel(rec.start, rec.end) || "—"}"`}>
          <MonthInput value={rec.end} onChange={(v) => patch({ end: v })} allowPresent presentLabel="Ongoing" />
        </Field>
      </div>

      <div style={two}>
        <Field label="Kind" error={errs["kind"]}>
          <Select value={rec.kind} onChange={(v) => patch({ kind: v })} options={PROJECT_KINDS} />
        </Field>
        <Field label="Accent" error={errs["accent"]}>
          <Swatches value={rec.accent} onChange={(v) => patch({ accent: v })} />
        </Field>
      </div>

      <Field label="Summary" hint="One line, shown on the card.">
        <Text value={rec.summary} onChange={(v) => patch({ summary: v })} />
      </Field>

      <Field label="Description" hint="Full paragraph, shown on the project page.">
        <Area value={rec.description} onChange={(v) => patch({ description: v })} rows={4} />
      </Field>

      <Field label="Abridged description" hint="Optional. Shown in the Featured highlight (with a Read more toggle revealing the full text) and as a preview fallback when there's no summary. Blank auto-truncates the full description.">
        <Area value={rec.descriptionShort} onChange={(v) => patch({ descriptionShort: v })} rows={3} />
      </Field>

      <Field label="Image" error={errs["image"]}>
        <ImageDrop
          value={rec.image}
          onChange={(v) => patch({ image: v })}
          kind="projects"
          suggestedName={slugify(rec.title || rec.id || "project")}
        />
      </Field>

      <Field label="Skills used" error={errs["tech"]} hint="Type to search. Unrecognised entries are marked NEW and can be filed into a skill category on save.">
        <TagInput
          value={rec.tech || []}
          onChange={(v) => patch({ tech: v })}
          suggestions={ctx.allTech}
          known={ctx.knownTech}
          placeholder="React, Python…"
        />
      </Field>

      <div style={two}>
        <Field label="Live link">
          <Text value={rec.link} onChange={(v) => patch({ link: v })} placeholder="https://" />
        </Field>
        <Field label="Source link">
          <Text value={rec.github} onChange={(v) => patch({ github: v })} placeholder="https://github.com/…" />
        </Field>
      </div>

      <Field label="Gallery" hint="Carousel shown on the project page and Featured section. Add images and video links in order — the first slide leads (a demo video works well). Blank falls back to the image above.">
        <GalleryEditor
          value={rec.gallery || []}
          onChange={(v) => patch({ gallery: v })}
          titleSlug={slugify(rec.title || rec.id || "project")}
        />
      </Field>

      <Field label="Résumé bullets" hint="Used on /resume/ only. Leave empty to omit this project from the résumé body.">
        <ListEditor value={rec.bullets || []} onChange={(v) => patch({ bullets: v })} placeholder="Achievement, with a number if you have one." />
      </Field>

      <div style={two}>
        <Field label="Include on résumé">
          <Select
            value={rec.resume?.include ? "yes" : "no"}
            onChange={(v) => patch({ resume: { ...rec.resume, include: v === "yes" } })}
            options={[["yes", "Yes"], ["no", "No"]]}
          />
        </Field>
        <Field label="Résumé order" hint="Lower first. Blank = by date.">
          <Text
            value={rec.resume?.order ?? ""}
            onChange={(v) => patch({ resume: { ...rec.resume, order: v === "" ? null : Number(v) } })}
            type="number"
          />
        </Field>
      </div>

      <Field label="Pin" hint="Overrides date ordering. Lower is earlier. Blank = purely chronological.">
        <Text
          value={rec.pin ?? ""}
          onChange={(v) => patch({ pin: v === "" ? null : Number(v) })}
          type="number"
          style={{ ...input, width: 120 }}
        />
      </Field>

      <Placement
        record={rec}
        siblings={all.filter((p) => p.kind === rec.kind)}
        labelOf={(p) => p.title}
        scope={`${rec.kind} projects`}
        sliceNote={{ count: rec.kind === "personal" ? 6 : 3, of: `${rec.kind} projects` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------- experience */

export function ExperienceForm({ rec, all, patch, ctx }) {
  const errs = ctx.errorsFor(rec.id);
  const companies = useMemo(
    () => [...new Set(all.map((e) => e.company).filter(Boolean))].sort(),
    [all]
  );

  return (
    <div>
      <div style={two}>
        <Field label="Role" error={errs["role"]}>
          <Text
            value={rec.role}
            onChange={(v) => {
              const next = { role: v };
              if (rec._isNew) next.id = slugify(`${rec.company || ""}-${v}`) || rec.id;
              patch(next);
            }}
            placeholder="Software Engineering Intern"
          />
        </Field>
        <Field label="Company / Org" error={errs["company"]} hint="Existing values offered; picking one fills the location.">
          <input
            style={input}
            list="admin-companies"
            value={rec.company ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              const match = all.find((x) => x.company === v);
              patch(match ? { company: v, location: match.location } : { company: v });
            }}
          />
          <datalist id="admin-companies">
            {companies.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>

      <div style={two}>
        <Field label="Unit / Project" hint="Optional. Renders as “Company — Unit”.">
          <Text value={rec.unit ?? ""} onChange={(v) => patch({ unit: v || null })} />
        </Field>
        <Field label="Location">
          <Text value={rec.location ?? ""} onChange={(v) => patch({ location: v })} />
        </Field>
      </div>

      <div style={two}>
        <Field label="Start" error={errs["start"]}>
          <MonthInput value={rec.start} onChange={(v) => patch({ start: v })} />
        </Field>
        <Field label="End" error={errs["end"]} hint="Ongoing shows the ● ACTIVE badge and sorts to the top.">
          <MonthInput value={rec.end} onChange={(v) => patch({ end: v })} allowPresent />
        </Field>
      </div>

      <div style={two}>
        <Field label="Kind" error={errs["kind"]} hint="Only “work” appears under EXPERIENCE on the résumé.">
          <Select value={rec.kind} onChange={(v) => patch({ kind: v })} options={EXPERIENCE_KINDS} />
        </Field>
        <Field label="Linked project" hint="Optional cross-reference.">
          <Select
            value={rec.projectId ?? ""}
            onChange={(v) => patch({ projectId: v || null })}
            options={[["", "— none —"], ...ctx.projectOptions]}
          />
        </Field>
      </div>

      <Field label="Description" hint="Shown on the site's experience table.">
        <Area value={rec.description} onChange={(v) => patch({ description: v })} rows={4} />
      </Field>

      <Field label="Résumé bullets">
        <ListEditor value={rec.bullets || []} onChange={(v) => patch({ bullets: v })} />
      </Field>

      <Field label="Skills used" error={errs["tech"]}>
        <TagInput
          value={rec.tech || []}
          onChange={(v) => patch({ tech: v })}
          suggestions={ctx.allTech}
          known={ctx.knownTech}
          placeholder="Python, Azure…"
        />
      </Field>

      <div style={two}>
        <Field label="Include on résumé">
          <Select
            value={rec.resume?.include ? "yes" : "no"}
            onChange={(v) => patch({ resume: { ...rec.resume, include: v === "yes" } })}
            options={[["yes", "Yes"], ["no", "No"]]}
          />
        </Field>
        <Field label="Pin" hint="Blank = chronological.">
          <Text value={rec.pin ?? ""} onChange={(v) => patch({ pin: v === "" ? null : Number(v) })} type="number" />
        </Field>
      </div>

      <Placement
        record={rec}
        siblings={all}
        labelOf={(e) => `${e.role} — ${e.company}`}
        scope="the timeline"
      />
    </div>
  );
}

/* -------------------------------------------------------- game artifacts */

/**
 * Repeatable editor for an asset's process artifacts (the breakdown stages).
 * Image/Model stages take an upload (kind "game" → public/game/); Video/Audio
 * stages take a URL (YouTube/Vimeo embed, or a hosted audio file). Order is the
 * display order on the breakdown page, so up/down matter.
 */
function ArtifactEditor({ value = [], onChange, assetSlug }) {
  const set = (i, delta) => onChange(value.map((x, j) => (j === i ? { ...x, ...delta } : x)));
  const move = (i, d) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i) => onChange(value.filter((_, j) => j !== i));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {value.map((art, i) => {
        const isUpload = art.type === "image" || art.type === "model";
        return (
          <div key={i} style={{ border: "1px solid rgba(22,25,15,0.42)", padding: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={mono({ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "none", letterSpacing: "0.4px" })}>
                {`Stage ${i + 1}${art.stage ? ` — ${art.stage}` : ""}`}
              </div>
              <div style={{ display: "flex", gap: 2 }}>
                <MiniBtn onClick={() => move(i, -1)} disabled={i === 0} title="Move up">↑</MiniBtn>
                <MiniBtn onClick={() => move(i, 1)} disabled={i === value.length - 1} title="Move down">↓</MiniBtn>
                <MiniBtn onClick={() => remove(i)} title="Remove" danger>×</MiniBtn>
              </div>
            </div>
            <div style={two}>
              <Field label="Stage label">
                <Text value={art.stage} onChange={(v) => set(i, { stage: v })} placeholder="Concept" />
              </Field>
              <Field label="Type">
                <Select value={art.type} onChange={(v) => set(i, { type: v })} options={ARTIFACT_TYPES} />
              </Field>
            </div>
            <Field label={isUpload ? "Image / still" : "URL"} hint={art.type === "model" ? "Upload a rendered still; a download link is shown for the model." : undefined}>
              {isUpload ? (
                <ImageDrop
                  value={art.src}
                  onChange={(v) => set(i, { src: v })}
                  kind="game"
                  suggestedName={`${assetSlug}-${slugify(art.stage || art.type || String(i + 1))}`}
                />
              ) : (
                <Text
                  value={art.src}
                  onChange={(v) => set(i, { src: v })}
                  placeholder={art.type === "video" ? "https://youtube.com/watch?v=…" : "https://…/track.mp3"}
                />
              )}
            </Field>
            <Field label="Caption" hint="Optional.">
              <Text value={art.caption ?? ""} onChange={(v) => set(i, { caption: v })} />
            </Field>
          </div>
        );
      })}
      <div>
        <Button onClick={() => onChange([...value, { stage: "", type: "image", src: "", caption: "" }])}>
          + Add artifact
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- game asset */

export function GameAssetForm({ rec, patch, ctx }) {
  const errs = ctx.errorsFor(rec.id);
  const slug = slugify(rec.title || rec.id || "asset");

  return (
    <div>
      <div style={two}>
        <Field label="Title" error={errs["title"]}>
          <Text
            value={rec.title}
            onChange={(v) => {
              const next = { title: v };
              if (rec._isNew) next.id = slugify(v) || rec.id;
              patch(next);
            }}
            placeholder="Forest Guardian"
          />
        </Field>
        <Field label="Category" error={errs["category"]}>
          <Select value={rec.category} onChange={(v) => patch({ category: v })} options={ASSET_CATEGORIES} />
        </Field>
      </div>

      <div style={two}>
        <Field label="Start" error={errs["start"]}>
          <MonthInput value={rec.start} onChange={(v) => patch({ start: v })} />
        </Field>
        <Field label="End" error={errs["end"]} hint={`Reads "${yearLabel(rec.start, rec.end) || "—"}"`}>
          <MonthInput value={rec.end} onChange={(v) => patch({ end: v })} allowPresent presentLabel="Ongoing" />
        </Field>
      </div>

      <Field label="Accent" error={errs["accent"]}>
        <Swatches value={rec.accent} onChange={(v) => patch({ accent: v })} />
      </Field>

      <Field label="Summary" hint="One line, shown on the gallery card.">
        <Text value={rec.summary} onChange={(v) => patch({ summary: v })} />
      </Field>

      <Field label="Description" hint="Intro paragraph on the breakdown page.">
        <Area value={rec.description} onChange={(v) => patch({ description: v })} rows={4} />
      </Field>

      <Field label="Cover image" error={errs["cover"]}>
        <ImageDrop value={rec.cover} onChange={(v) => patch({ cover: v })} kind="game" suggestedName={`cover-${slug}`} />
      </Field>

      <Field label="Play / external link" error={errs["link"]} hint="Optional — e.g. the itch.io page. Shows a “Play ↗” button on the breakdown page.">
        <Text value={rec.link} onChange={(v) => patch({ link: v })} placeholder="https://underscoreturt.itch.io/zomburgerz" />
      </Field>

      <Field label="Tools used" error={errs["tech"]} hint="Type to search. Game/art/audio tools live in the Skills tab.">
        <TagInput
          value={rec.tech || []}
          onChange={(v) => patch({ tech: v })}
          suggestions={ctx.allTech}
          known={ctx.knownTech}
          placeholder="Blender, Photoshop…"
        />
      </Field>

      <Field label="Artifacts" error={errs["artifacts"]} hint="The process breakdown, in order (e.g. concept → model → texture → animation → audio).">
        <ArtifactEditor value={rec.artifacts || []} onChange={(v) => patch({ artifacts: v })} assetSlug={slug} />
      </Field>

      <div style={two}>
        <Field label="Include on game résumé">
          <Select
            value={rec.resume?.include === false ? "no" : "yes"}
            onChange={(v) => patch({ resume: { ...rec.resume, include: v === "yes" } })}
            options={[["yes", "Yes"], ["no", "No"]]}
          />
        </Field>
        <Field label="Résumé order" hint="Lower first. Blank = by date.">
          <Text
            value={rec.resume?.order ?? ""}
            onChange={(v) => patch({ resume: { ...rec.resume, order: v === "" ? null : Number(v) } })}
            type="number"
          />
        </Field>
      </div>

      <Field label="Pin" hint="Overrides date ordering. Lower is earlier. Blank = chronological.">
        <Text
          value={rec.pin ?? ""}
          onChange={(v) => patch({ pin: v === "" ? null : Number(v) })}
          type="number"
          style={{ ...input, width: 120 }}
        />
      </Field>
    </div>
  );
}

/* ----------------------------------------------------------- testimonials */

export function TestimonialForm({ rec, patch }) {
  return (
    <div>
      <Field label="Quote">
        <Area value={rec.quote} onChange={(v) => patch({ quote: v })} rows={4} />
      </Field>
      <div style={two}>
        <Field label="Author">
          <Text
            value={rec.author}
            onChange={(v) => patch(rec._isNew ? { author: v, id: slugify(v) || rec.id } : { author: v })}
          />
        </Field>
        <Field label="Role">
          <Text value={rec.role} onChange={(v) => patch({ role: v })} />
        </Field>
      </div>
      <Field label="Avatar">
        <ImageDrop value={rec.avatar} onChange={(v) => patch({ avatar: v })} kind="avatars" suggestedName={slugify(rec.author || "avatar")} />
      </Field>
    </div>
  );
}
