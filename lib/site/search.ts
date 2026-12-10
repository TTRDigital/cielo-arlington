/**
 * Site search as WordPress did it (WP_Query "s"): every word must appear in
 * the title, excerpt or content; results are ordered by relevance (title
 * matches first), then newest first. WordPress searched the page's saved
 * markup (text, links, image names), without script blocks, so the page
 * content is rendered from the CMS and matched the same way.
 */
import { LEGACY_ORIGIN } from "../render/html.ts";
import { renderNodes, type Fields, type RenderContext } from "../render/template.ts";

export type SearchDoc = {
  _id: string;
  wpId?: number;
  title?: string;
  path?: string;
  published?: string;
  excerptHtml?: string;
  content?: unknown;
};

/** Lower-case page content (Elementor markup) as WordPress stored it, without scripts. */
export function contentText(doc: SearchDoc): string {
  const ctx: RenderContext = { path: doc.path || "/", values: {}, image: { projectId: "", dataset: "" } };
  const html = renderNodes(doc.content as Fields[] | undefined, ctx);
  return (
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, "")
      // WordPress stored absolute URLs (the host name contains "cielo" and "arlington").
      .replace(/(=["']|,\s*|url\()\/(?!\/)/g, `$1${LEGACY_ORIGIN}/`)
      .replace(/&amp;/g, "&")
      .toLowerCase()
  );
}

/** Search words, like WordPress: quoted phrases kept together, empty ones dropped. */
export function searchTerms(q: string): string[] {
  const terms: string[] = [];
  for (const m of q.matchAll(/"([^"]+)"|(\S+)/g)) {
    const t = (m[1] ?? m[2]).trim().toLowerCase();
    if (t && !/^-/.test(t)) terms.push(t);
  }
  return terms;
}

export function search<T extends SearchDoc>(docs: T[], q: string): T[] {
  const terms = searchTerms(q);
  const phrase = q.trim().toLowerCase();
  const rows: { doc: T; order: number; date: string; id: number }[] = [];
  for (const doc of docs) {
    if (!doc.path) continue;
    const title = String(doc.title || "").toLowerCase();
    const excerpt = String(doc.excerptHtml || "").toLowerCase();
    const text = terms.length ? contentText(doc) : "";
    if (!terms.every((t) => title.includes(t) || excerpt.includes(t) || text.includes(t))) continue;
    let order = 0;
    if (terms.length === 1) order = title.includes(terms[0]) ? 0 : 1;
    else if (terms.length > 1) {
      order = title.includes(phrase) ? 1 : terms.every((t) => title.includes(t)) ? 2 : terms.some((t) => title.includes(t)) ? 3 : excerpt.includes(phrase) ? 4 : text.includes(phrase) ? 5 : 6;
    }
    rows.push({ doc, order, date: String(doc.published || ""), id: doc.wpId || 0 });
  }
  // Same publish time: MySQL returned the higher ID first.
  rows.sort((a, b) => a.order - b.order || b.date.localeCompare(a.date) || b.id - a.id);
  return rows.map((r) => r.doc);
}
