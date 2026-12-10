import { search } from "./search.ts";
import type { ArchiveDoc, BaseDoc, PageDoc, Resolved, SearchPageDoc, SiteData, TemplateDoc } from "./render.ts";

/**
 * Resolves references in raw documents (content/seed.json, or the same
 * documents fetched from Sanity) into the shapes the renderer needs.
 */

export type SeedDoc = Record<string, unknown> & { _id: string; _type: string };
type Ref = { _ref: string } | undefined;

function byId(docs: SeedDoc[]) {
  return new Map(docs.map((d) => [d._id, d]));
}

function deref(map: Map<string, SeedDoc>, ref: Ref) {
  return ref?._ref ? map.get(ref._ref) || map.get(ref._ref.replace(/^drafts\./, "")) : undefined;
}

/** The document with its footer and popups (references) replaced by the templates themselves. */
function withTemplates<T extends BaseDoc>(map: Map<string, SeedDoc>, doc: SeedDoc): T {
  return {
    ...doc,
    footer: (deref(map, doc.footer as Ref) as TemplateDoc) || null,
    popups: ((doc.popups as Ref[]) || []).map((r) => deref(map, r) as TemplateDoc).filter(Boolean),
  } as unknown as T;
}

export function buildSiteData(docs: SeedDoc[]): SiteData {
  const map = byId(docs);
  const settings = map.get("siteSettings") || ({} as SeedDoc);
  return {
    settings: {
      businessSchema: settings.businessSchema as string,
      siteUrl: settings.siteUrl as string,
      header: (deref(map, settings.header as Ref) as TemplateDoc) || null,
      footer: (deref(map, settings.footer as Ref) as TemplateDoc) || null,
    },
  };
}

export function normalizePath(path: string) {
  let p = path.split(/[?#]/)[0] || "/";
  if (!p.startsWith("/")) p = `/${p}`;
  if (!p.endsWith("/")) p = `${p}/`;
  return p.replace(/\/{2,}/g, "/");
}

export function resolvePath(docs: SeedDoc[], rawPath: string): Resolved | null {
  const map = byId(docs);
  const path = normalizePath(rawPath);
  const doc = docs.find((d) => (d._type === "page" || d._type === "archivePage") && d.path === path);
  if (!doc) return notFound(map);
  if (doc._type === "archivePage") return { kind: "archive", doc: withTemplates<ArchiveDoc>(map, doc) };
  return { kind: "page", doc: withTemplates<PageDoc>(map, doc), ancestors: (doc.ancestorPaths as string[]) || [] };
}

function notFound(map: Map<string, SeedDoc>): Resolved | null {
  const nf = map.get("notFound");
  return nf ? { kind: "notFound", doc: withTemplates<BaseDoc>(map, nf) } : null;
}

/** Search results for `query` (/?s=words). */
export function resolveSearchFrom(searchPage: SearchPageDoc | undefined, pages: PageDoc[], query: string): Resolved | null {
  if (!searchPage) return null;
  return { kind: "search", doc: searchPage, query, results: search(pages, query) };
}

export function resolveSearch(docs: SeedDoc[], query: string): Resolved | null {
  const map = byId(docs);
  const sp = map.get("searchPage");
  return resolveSearchFrom(sp ? withTemplates<SearchPageDoc>(map, sp) : undefined, docs.filter((d) => d._type === "page") as unknown as PageDoc[], query);
}
