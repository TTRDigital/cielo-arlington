/**
 * CMS forms for the redesign (/new). The fields are built from the built-in content in
 * app/new/_content.ts, so the two can never drift apart: add a word there and its field appears here.
 */
import { defineField, defineType, type FieldDefinition } from "sanity";
import { defaults } from "../../app/new/_content";

const TITLES: Record<string, string> = {
  newShared: "Shared: business details, menus, cocktails, questions, footer",
  newHome: "Home page",
  newMenu: "Menus page",
  newAbout: "About page",
  newEvents: "Private events page",
  newGallery: "Gallery page",
  newContact: "Contact page",
};
export const newDesignTypes = Object.keys(defaults);

/** Field names that need a clearer label or a hint than their name gives. */
const LABELS: Record<string, [string, string?]> = {
  em: ["Highlighted words", "Shown in italic rose and gold, after the title."],
  after: ["Words after the highlight"],
  label: ["Small label above the title"],
  seo: ["Search engine title and description"],
  link: ["Link", "A web address or page path. To open a menu's current PDF write menu:dinner, menu:cocktails, menu:brunch, menu:dessert or menu:happy-hour."],
  key: ["Menu key", "Used by links written as menu:<key>. Change it only together with those links."],
  mapEmbed: ["Map embed address", "The src address from Google Maps > Share > Embed a map."],
  reviewsWidgetId: ["Google reviews widget ID (Elfsight)"],
  eventRequestForm: ["Event request form address (Tripleseat)"],
  q: ["Question"],
  a: ["Answer"],
  tag: ["Tag", "On the gallery, photos with the same tag share a filter button."],
  points: ["Lines on the back of the card"],
  line: ["Short line under the name"],
};
const human = (k: string) => k.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()).replace(/ ([A-Z])(?=[a-z])/g, (_, c) => ` ${c.toLowerCase()}`);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function field(name: string, value: unknown): FieldDefinition {
  const [title, description] = LABELS[name] || [human(name)];
  const base = { name, title, description };
  if (typeof value === "string") return value.length > 70 ? defineField({ ...base, type: "text", rows: 3 }) : defineField({ ...base, type: "string" });
  if (Array.isArray(value)) {
    const first = value[0];
    if (!isObj(first)) return defineField({ ...base, type: "array", of: [{ type: "string" }] });
    const keys = Object.keys(first);
    const titleKey = keys.find((k) => typeof first[k] === "string" && k !== "key") || keys[0];
    const media: Record<string, string> = "photo" in first ? { media: "photo.upload" } : {};
    const select: Record<string, string> = "photo" in first && !keys.some((k) => typeof first[k] === "string" && k !== "tag") ? { title: "photo.alt", subtitle: "tag", ...media } : { title: titleKey, ...media };
    return defineField({ ...base, type: "array", of: [{ type: "object", name: "item", title: "Item", fields: fields(first), preview: { select } }] });
  }
  if (isObj(value)) {
    if ("file" in value && "alt" in value) return defineField({ ...base, type: "newImage" });
    if ("video" in value && "poster" in value) return defineField({ ...base, type: "newVideo" });
    if ("href" in value && Object.keys(value).length === 1) return defineField({ ...base, type: "newFile" });
    return defineField({ ...base, type: "object", fields: fields(value), options: { collapsible: true, collapsed: true } });
  }
  return defineField({ ...base, type: "string" });
}
const fields = (o: Record<string, unknown>) => Object.entries(o).map(([k, v]) => field(k, v));

const builtIn = { name: "builtIn", title: "Built-in file", options: { collapsible: true, collapsed: true } };

export const newImage = defineType({
  name: "newImage",
  title: "Photo",
  type: "object",
  fieldsets: [builtIn],
  fields: [
    defineField({ name: "upload", title: "Replace photo", type: "image", description: "Upload a photo to replace the built-in one. It is cropped to the same shape on the page." }),
    defineField({ name: "alt", title: "Description for screen readers", type: "string" }),
    defineField({ name: "file", title: "Built-in photo", type: "string", fieldset: "builtIn", description: "Name of a photo in public/new/img. Shown when nothing is uploaded." }),
  ],
});

export const newVideo = defineType({
  name: "newVideo",
  title: "Film",
  type: "object",
  fieldsets: [builtIn],
  fields: [
    defineField({ name: "upload", title: "Replace film", type: "file", options: { accept: "video/mp4" }, description: "A short, silent, upright MP4 (about 20 seconds, under 5 MB). It plays muted on a loop." }),
    defineField({ name: "posterUpload", title: "Replace still image", type: "image", description: "Shown before the film plays." }),
    defineField({ name: "video", title: "Built-in film", type: "string", fieldset: "builtIn" }),
    defineField({ name: "poster", title: "Built-in still image", type: "string", fieldset: "builtIn" }),
  ],
});

export const newFile = defineType({
  name: "newFile",
  title: "File",
  type: "object",
  fields: [
    defineField({ name: "upload", title: "Upload a new file", type: "file", options: { accept: "application/pdf" }, description: "Upload the newest PDF here. It replaces the file below everywhere on the new pages." }),
    defineField({ name: "href", title: "Current file or link", type: "string" }),
  ],
});

export const newDesignDocs = Object.entries(defaults).map(([name, value]) =>
  defineType({ name, title: TITLES[name] || human(name), type: "document", fields: fields(value as Record<string, unknown>), preview: { prepare: () => ({ title: TITLES[name] || human(name) }) } }),
);
export const newDesignTitles = TITLES;
