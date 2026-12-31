import "server-only";

import { readFileSync } from "node:fs";
import { draftMode } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { join } from "node:path";
import { apiVersion, dataset, projectConfigured, projectId } from "@/sanity/env";
import { buildSiteData, normalizePath, resolvePath, resolveSearch, resolveSearchFrom, type SeedDoc } from "./local";
import type { ArchiveDoc, BaseDoc, PageDoc, Resolved, SearchPageDoc, SiteData } from "./render";

/** ISR window for CMS content, in seconds. Publishing also refreshes via /api/revalidate. */
export const REVALIDATE_SECONDS = 300;

export async function sanity<T>(query: string, params: Record<string, unknown> = {}): Promise<T | null> {
  // Until the project ID is pinned in sanity/env.ts the built-in copy is served.
  if (!projectConfigured) return null;
  // Draft preview (TTR OS's signed /api/preview link turns draft mode on): unpublished drafts, read with the read token and never cached.
  // The token is only ever used in draft mode, which only a correctly signed link (PREVIEW_SECRET) can turn on.
  const draft = !!process.env.PREVIEW_SECRET && !!process.env.SANITY_READ_TOKEN && (await isDraftMode());
  const search = new URLSearchParams({ query, perspective: draft ? "drafts" : "published" });
  for (const [k, v] of Object.entries(params)) search.set(`$${k}`, JSON.stringify(v));
  const url = `https://${projectId}.${draft ? "api" : "apicdn"}.sanity.io/v${apiVersion}/data/query/${dataset}?${search}`;
  try {
    const res = await fetch(url, draft ? { cache: "no-store", headers: { Authorization: `Bearer ${process.env.SANITY_READ_TOKEN}` } } : { next: { revalidate: REVALIDATE_SECONDS, tags: ["sanity"] } });
    if (!res.ok) {
      console.warn(`[sanity] ${res.status} for ${query.slice(0, 60)}`);
      return null;
    }
    return ((await res.json()) as { result?: T }).result ?? null;
  } catch (err) {
    console.warn("[sanity] fetch failed", err);
    return null;
  }
}

/** Draft mode is on (a signed /api/preview link). draftMode() throws outside a request (generateStaticParams at build time): no draft there. */
export async function isDraftMode(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled;
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}

/* ---------------- local fallback (content/seed.json) ---------------- */

let seedCache: SeedDoc[] | null = null;
function seed(): SeedDoc[] {
  if (!seedCache) seedCache = JSON.parse(readFileSync(join(process.cwd(), "content/seed.json"), "utf8")) as SeedDoc[];
  return seedCache;
}

/* ---------------- queries ---------------- */

/** Every routed document comes with its footer and popups (Elementor templates) resolved. */
const WITH_TEMPLATES = `{..., footer->, popups[]->}`;
const SETTINGS = `*[_id == "siteSettings"][0]{..., header->, footer->}`;
const BY_PATH = `*[_type in ["page", "archivePage"] && path == $path][0]${WITH_TEMPLATES}`;
const NOT_FOUND = `*[_id == "notFound"][0]${WITH_TEMPLATES}`;

type Settings = { siteUrl?: string; forms?: FormSetting[] } & SiteData["settings"];
export type FormSetting = { name?: string; formKey?: string; redirect?: string; message?: string; tag?: string; emailTo?: string[]; emailFrom?: string };

export async function getSite(): Promise<{ data: SiteData; settings: Settings; fromCms: boolean }> {
  // SITE_CONTENT=local forces the built-in copy (e.g. to compare with the CMS).
  const settings = process.env.SITE_CONTENT === "local" ? null : await sanity<Settings>(SETTINGS);
  // Only trust settings that point at this site's header.
  if (settings?.header?.tpl) return { data: { settings }, settings, fromCms: true };
  const docs = seed();
  const data = buildSiteData(docs);
  const raw = docs.find((d) => d._id === "siteSettings") as Settings | undefined;
  return { data, settings: { ...data.settings, forms: raw?.forms }, fromCms: false };
}

export async function resolve(rawPath: string, fromCms: boolean): Promise<Resolved | null> {
  if (!fromCms) return resolvePath(seed(), rawPath);
  const path = normalizePath(rawPath);
  const doc = await sanity<SeedDoc>(BY_PATH, { path });
  if (doc?._type === "archivePage") return { kind: "archive", doc: doc as unknown as ArchiveDoc };
  if (doc?._type === "page") return { kind: "page", doc: doc as unknown as PageDoc, ancestors: (doc.ancestorPaths as string[]) || [] };
  return notFoundDoc(fromCms);
}

/** Every routed path, for static generation, the sitemap and URL guessing. */
export async function allPaths(fromCms: boolean): Promise<{ path: string; type: string; modified?: string; noindex?: boolean }[]> {
  const q = `*[_type in ["page", "archivePage"] && defined(path)]{path, _type, "modified": coalesce(modified, _updatedAt), "robots": seo.robots, "canonical": seo.canonical}`;
  type Row = { path: string; _type: string; modified?: string; robots?: string; canonical?: string };
  const local = (d: SeedDoc): Row => {
    const seo = (d.seo || {}) as { robots?: string; canonical?: string };
    return { path: d.path as string, _type: d._type, modified: d.modified as string, robots: seo.robots, canonical: seo.canonical };
  };
  const rows = fromCms ? (await sanity<Row[]>(q)) || [] : seed().filter((d) => ["page", "archivePage"].includes(d._type) && d.path).map(local);
  // Pages whose canonical is another page stay out of the sitemap too.
  const elsewhere = (r: Row) => Boolean(r.canonical) && new URL(r.canonical!, "https://cieloarlington.com").pathname !== r.path;
  return rows.map((r) => ({ path: r.path, type: r._type, modified: r.modified, noindex: /noindex/.test(r.robots || "") || elsewhere(r) }));
}

/** Site search (/?s=words): the results page. */
export async function resolveSearchPage(query: string, fromCms: boolean): Promise<Resolved | null> {
  if (!fromCms) return resolveSearch(seed(), query);
  const [searchPage, pages] = await Promise.all([
    sanity<SearchPageDoc>(`*[_id == "searchPage"][0]${WITH_TEMPLATES}`),
    // Whole pages: WordPress searched the page content (see lib/site/search.ts).
    sanity<PageDoc[]>(`*[_type == "page" && defined(path)]`),
  ]);
  return resolveSearchFrom(searchPage || undefined, pages || [], query);
}

/** The 404 page document. */
export async function notFoundDoc(fromCms: boolean): Promise<Resolved | null> {
  if (!fromCms) return resolvePath(seed(), "/this-page-does-not-exist/");
  const nf = await sanity<BaseDoc>(NOT_FOUND);
  return nf ? { kind: "notFound", doc: nf } : null;
}

/** Each indexed page's address, title and description, for /llms.txt (TTR-5611). The site's own words only. */
export async function pageSummaries(fromCms: boolean): Promise<{ path: string; title: string; description: string; noindex: boolean }[]> {
  type Row = { path: string; title?: string; seoTitle?: string; description?: string; robots?: string };
  const q = `*[_type == "page" && defined(path)]{path, title, "seoTitle": seo.title, "description": seo.description, "robots": seo.robots}`;
  const rows: Row[] = fromCms
    ? (await sanity<Row[]>(q)) || []
    : seed().filter((d) => d._type === "page" && d.path).map((d) => {
        const seo = (d.seo || {}) as { title?: string; description?: string; robots?: string };
        return { path: d.path as string, title: d.title as string, seoTitle: seo.title, description: seo.description, robots: seo.robots };
      });
  return rows.map((r) => ({ path: r.path, title: (r.seoTitle || r.title || "").trim(), description: (r.description || "").trim(), noindex: /noindex/.test(r.robots || "") }));
}
