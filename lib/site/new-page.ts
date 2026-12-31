import template from "../../content/new-page-template.json" with { type: "json" };
import type { Fields } from "../render/template.ts";

/**
 * New pages TTR OS writes (the Ideal pattern, TTR-3659 there): TTR OS builds a new page from content/new-page-template.json, the pieces of
 * the live /about-us/ page in the current design. That gives a banner container holding the H1, then one body container holding a flat
 * run of heading nodes (H2, H3) and text nodes (Portable Text). TTR OS makes every heading from the one H1 widget (its tag changed to h2
 * or h3), which on this site is the 100px banner title. Here a body heading takes About's own section heading instead (bodyHeading, 50px,
 * 32px on phones), with the same tag and the same words, and the body sits 20px in from the edges like About's copy. Nothing else changes, and every page the site already has keeps its exact HTML:
 * only a page whose two containers are the template's, in that order, is touched.
 */
export const NEW_PAGE = template;

type Node = Fields & { children?: Node[] };

/** Pure: true when the content is a new page TTR OS built from the template (banner, then body). */
export function isTtrNewPage(content: unknown): content is Node[] {
  if (!Array.isArray(content) || content.length !== 2) return false;
  const [banner, body] = content as Node[];
  return banner?.tpl === NEW_PAGE.banner && body?.tpl === NEW_PAGE.body && Array.isArray(body.children);
}

/** A heading widget with another tag (TTR OS's own rule for the H1 widget: <h1 becomes <h2 or <h3). */
const withTag = (tpl: string, level: number) => tpl.replace(/<h[1-6]/gi, `<h${level}`).replace(/<\/h[1-6]>/gi, `</h${level}>`);

/** Pure: a new TTR OS page's body headings in About's section heading style; any other content is returned as it is. */
export function layOutNewPage<T>(content: T): T {
  if (!isTtrNewPage(content)) return content;
  const [banner, body] = content;
  const children = (body.children ?? []).map((n) => {
    if (n._type !== "elHeading" || typeof n.tpl !== "string") return n;
    const level = Number(/<h([2-6])[\s>]/i.exec(n.tpl)?.[1] ?? 0);
    return level && n.tpl === withTag(NEW_PAGE.heading, level) ? { ...n, tpl: withTag(NEW_PAGE.bodyHeading, level) } : n;
  });
  // About's body copy sits 20px in from the window edge (its columns' padding); the body container alone has none on a computer.
  const tpl = String(body.tpl).replace('data-e-type="container"', 'data-e-type="container" style="--padding-left:20px;--padding-right:20px;"');
  return [banner, { ...body, tpl, children }] as T;
}
