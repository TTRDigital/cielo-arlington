import shellsJson from "../generated/shells.json" with { type: "json" };
import { escapeHtml } from "../render/html.ts";
import { renderSeo, seoWithOverride, type Seo } from "../render/seo.ts";
import { overrideFor, overrideSchema } from "../seo-overrides.ts";
import { renderTpl, type Fields, type RenderContext } from "../render/template.ts";
import { NEW_PAGE, isTtrNewPage, layOutNewPage } from "./new-page.ts";

/**
 * Turns CMS documents into the full HTML document for a URL. Used by the
 * site route and by the migration check (scripts/verify.ts).
 */

const shells = shellsJson as Record<string, string>;

/** Elementor template: the header, a footer or a popup. */
export type TemplateDoc = Fields & { _id: string; wpId?: number; kind?: string };
export type BaseDoc = Fields & {
  _id: string;
  _type: string;
  title?: string;
  path?: string;
  wpId?: number;
  seo?: Seo;
  bodyClass?: string;
  frameTpl?: string;
  shell?: string;
  /** The footer this page prints (the home page has its own); resolved from the reference. */
  footer?: TemplateDoc | null;
  popups?: TemplateDoc[] | null;
  /** Title in Elementor's frontend config for views that are not a page (404, archives, search). */
  elementorTitle?: string;
};
export type PageDoc = BaseDoc & { ancestorPaths?: string[]; published?: string; modified?: string; excerptHtml?: string };
/** Search results (Hello Elementor): results and no-results frames; {q} stands for the search words. */
export type SearchPageDoc = BaseDoc & {
  perPage?: number;
  cardTpl?: string;
  emptyHtml?: string;
  emptyFrameTpl?: string;
  emptyShell?: string;
  emptyBodyClass?: string;
};
export type ArchiveDoc = BaseDoc & { kind: "category" | "author" };

export type SiteData = {
  settings: { siteUrl?: string; businessSchema?: string; header?: TemplateDoc | null; footer?: TemplateDoc | null };
};

export type Resolved =
  | { kind: "page"; doc: PageDoc; ancestors: string[] }
  | { kind: "archive"; doc: ArchiveDoc }
  | { kind: "notFound"; doc: BaseDoc }
  | { kind: "search"; doc: SearchPageDoc; query: string; results: PageDoc[] };

export type RenderOptions = {
  projectId: string;
  dataset: string;
  /** Public origin, e.g. https://cieloarlington.com. Absolute SEO URLs and lightbox links use it. */
  origin?: string;
};

/** Elementor's frontend config describes the current document. */
function elementorPost(doc: BaseDoc, title: string, elementorTitle: string | undefined, isPage: boolean) {
  if (isPage) return `{"id":${doc.wpId ?? 0},"title":"${encodeURIComponent(title).replace(/'/g, "%27")}","excerpt":"","featuredImage":false}`;
  return `{"id":0,"title":${JSON.stringify(elementorTitle ?? title)},"excerpt":""}`;
}

export function renderDocument(resolved: Resolved, data: SiteData, path: string, opts: RenderOptions): string {
  const { doc } = resolved;
  const values: Record<string, string> = {};
  const ctx: RenderContext = {
    // A search is not the page it was typed on: no menu item is current.
    path: resolved.kind === "search" ? "" : path,
    values,
    ancestorPaths: resolved.kind === "page" ? resolved.ancestors : [],
    image: { projectId: opts.projectId, dataset: opts.dataset },
    origin: opts.origin,
  };
  let seo = doc.seo;
  let frameTpl = doc.frameTpl;
  let shellKey = doc.shell;
  let bodyClass = doc.bodyClass;
  let elementorTitle = doc.elementorTitle;
  if (resolved.kind === "search") {
    const s = searchValues(resolved, ctx);
    Object.assign(values, s.values);
    ({ seo, frameTpl, shellKey, bodyClass, elementorTitle } = s);
  }
  const title = seo?.title || doc.title || "";
  const header = data.settings.header;
  const footer = doc.footer?.tpl ? doc.footer : data.settings.footer;
  // seo/overrides.json, for pages and archives (not search results or the 404 page). Structured data from the file
  // replaces the page's whole graph, the business block included, so nothing is listed twice.
  const override = resolved.kind === "page" || resolved.kind === "archive" ? overrideFor(path) : {};
  values.seo = renderSeo(seoWithOverride(seo, override), opts.origin, overrideSchema(override) ? undefined : data.settings.businessSchema);
  // A new TTR OS page has no body class of its own: it takes About's, so its colours are About's (lib/site/new-page.ts).
  values.bodyClass = bodyClass ?? (resolved.kind === "page" && isTtrNewPage(doc.content) ? NEW_PAGE.bodyClass : "");
  values.elementorPost = elementorPost(doc, title, elementorTitle, resolved.kind === "page");
  values.header = header ? renderTpl(header.tpl, header, ctx) : "";
  values.footer = footer ? renderTpl(footer.tpl, footer, ctx) : "";
  values.popups = (doc.popups || []).map((p) => renderTpl(p.tpl, p, ctx)).join("");
  // A new page TTR OS wrote gets About's section headings in its body (lib/site/new-page.ts); every other page is printed as stored.
  values.content = renderTpl(frameTpl, resolved.kind === "page" ? { ...doc, content: layOutNewPage(doc.content) } : doc, ctx);

  const shell = shells[shellKey || ""] || shells[Object.keys(shells)[0]] || "";
  return renderTpl(shell, {}, ctx);
}

/** WordPress' title for a search: curly quotes around the escaped words. */
const quoted = (q: string) => `“${q}”`;
const entities = (s: string) => escapeHtml(s).replace(/“/g, "&#8220;").replace(/”/g, "&#8221;").replace(/–/g, "&#8211;");

function searchValues(r: Extract<Resolved, { kind: "search" }>, ctx: RenderContext) {
  const { doc, query, results } = r;
  const found = results.length > 0;
  const shown = results.slice(0, doc.perPage || 10);
  const values: Record<string, string> = {
    searchWords: escapeHtml(query),
    cards: `${shown.map((p) => `\n\t\t\t${renderTpl(doc.cardTpl, { path: p.path, title: p.title, excerptHtml: p.excerptHtml }, ctx)}`).join("")}\n\t`,
  };
  const s = doc.seo || {};
  // The stored title is 'Search Results for “{q}” – Cielo'.
  const title = (s.title || "").replace(/\{q\}/g, query);
  return {
    values,
    seo: { ...s, title },
    frameTpl: found ? doc.frameTpl : doc.emptyFrameTpl,
    shellKey: found ? doc.shell : doc.emptyShell,
    bodyClass: (found ? doc.bodyClass : doc.emptyBodyClass) || "",
    elementorTitle: entities((s.title || "").replace(/[“”]/g, "").replace(/\{q\}/g, quoted(query))),
  };
}

export function notFoundHtml() {
  return `<!doctype html><title>${escapeHtml("Page not found")}</title>`;
}
