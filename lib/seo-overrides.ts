/**
 * SEO fields kept in this repo instead of the CMS (seo/overrides.json): title, description, canonical, structured data
 * and missing alt text, by page address. TTR OS writes the file by pull request; an empty file changes nothing.
 * Never the words, pictures or layout on a page. What the file holds for a page wins over the CMS and the built-in copy.
 */
import file from "../seo/overrides.json" with { type: "json" };

type Node = Record<string, unknown>;
export type SeoOverride = {
  title?: string;
  description?: string;
  canonical?: string;
  /** All of the page's structured data as one JSON text (an object or a list of objects): printed in place of the page's own. */
  jsonLd?: string;
  /** Alt text by picture address, as the page prints it in <img src> (or as the CMS stores it). */
  alt?: Record<string, string>;
};
export type SeoOverrides = { version: number; note?: string; pages: Record<string, SeoOverride> };

export const overrides: SeoOverrides = file;

/** One form for "/about-us", "/about-us/" and the home page "/". */
export const pageKey = (path: string) => `/${path.replace(/[?#].*$/, "").replace(/^\/+|\/+$/g, "")}`;

/** The page's entry, with or without the slash at the end of its address. */
export function overrideFor(path: string, from: SeoOverrides = overrides): SeoOverride {
  const key = pageKey(path);
  return Object.entries(from.pages).find(([p]) => pageKey(p) === key)?.[1] ?? {};
}

/** No ratings or reviews in structured data the site prints. */
const BANNED = /"(aggregateRating|review|reviews)"\s*:/;

const typed = (b: unknown): boolean => {
  if (!b || typeof b !== "object" || Array.isArray(b)) return false;
  const n = b as Node;
  if (n["@type"]) return true;
  const graph = n["@graph"];
  return Array.isArray(graph) && graph.length > 0 && graph.every((g) => !!g && typeof g === "object" && !!(g as Node)["@type"]);
};

/** The structured data an entry holds, or null when it has none or it isn't valid: the page then keeps its own. */
export function overrideSchema(entry: SeoOverride): Node | Node[] | null {
  if (!entry.jsonLd || BANNED.test(entry.jsonLd)) return null;
  try {
    const v: unknown = JSON.parse(entry.jsonLd);
    const blocks = Array.isArray(v) ? v : [v];
    return blocks.length && blocks.every(typed) ? (v as Node | Node[]) : null;
  } catch {
    return null;
  }
}

/** The same picture under any of its addresses: with or without the host, a query string or a fragment. */
export const pictureKey = (src: string) => src.trim().replace(/^(https?:)?\/\/[^/]+/i, "").replace(/[?#].*$/, "");

/**
 * The file's alt text for a picture that has none, by any of the addresses given (what the page prints, what the CMS
 * stores). By picture, not by page: the text says what the photo shows, wherever it is used.
 */
export function altFor(srcs: (string | undefined | null)[], from: SeoOverrides = overrides): string | undefined {
  const keys = srcs.filter((s): s is string => !!s).map(pictureKey);
  if (!keys.length) return undefined;
  for (const entry of Object.values(from.pages)) {
    for (const [src, alt] of Object.entries(entry.alt ?? {})) if (alt && keys.includes(pictureKey(src))) return alt;
  }
  return undefined;
}
