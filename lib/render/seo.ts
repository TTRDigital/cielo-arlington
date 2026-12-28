import { escapeAttr, escapeHtml, LEGACY_ORIGIN } from "./html.ts";
import { overrideSchema, type SeoOverride } from "../seo-overrides.ts";

/** Head tags for search engines and social networks. Every field is optional; empty ones are skipped. */
export type Seo = {
  title?: string;
  description?: string;
  robots?: string;
  canonical?: string;
  ogLocale?: string;
  ogType?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogUrl?: string;
  ogSiteName?: string;
  articlePublisher?: string;
  articleAuthor?: string;
  publishedTime?: string;
  modifiedTime?: string;
  ogImage?: string;
  ogImageWidth?: string;
  ogImageHeight?: string;
  ogImageType?: string;
  author?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterMisc?: { _key?: string; label?: string; data?: string }[];
  /** JSON-LD graph, printed as is (its Organization node is filled from Site settings > Business schema). */
  schema?: string;
};

const prop = (p: string, v?: string) => (v ? `<meta property="${p}" content="${escapeAttr(v)}" />` : "");
const name = (n: string, v?: string) => (v ? `<meta name="${n}" content="${escapeAttr(v)}" />` : "");

type Node = Record<string, unknown>;

/**
 * The page's graph, with the Organization node replaced by the business details from
 * Site settings (Restaurant: phone, address, cuisine, menus, reservations...).
 */
export function upgradeSchema(schema: string | undefined, business?: string): string | undefined {
  if (!schema || !business) return schema;
  try {
    const json = JSON.parse(schema) as { "@graph"?: Node[] };
    const biz = JSON.parse(business) as Node;
    const graph = (json["@graph"] || []).map((node) => {
      if (node["@type"] !== "Organization") return node;
      // A page may name the areas it is about (location pages): its own list replaces the practice's.
      return { ...node, ...biz, "@id": node["@id"], ...(Array.isArray(node.areaServed) ? { areaServed: node.areaServed } : {}) };
    });
    return JSON.stringify({ ...json, "@graph": graph });
  } catch {
    return schema;
  }
}

/**
 * The page's own SEO fields with what seo/overrides.json holds for it laid on top: title and description (also for
 * Open Graph and Twitter), canonical, and structured data, which then replaces all of the page's own. An empty entry
 * gives back the same object, so nothing changes.
 */
export function seoWithOverride(seo: Seo | undefined, o: SeoOverride): Seo | undefined {
  const schema = overrideSchema(o);
  if (!o.title && !o.description && !o.canonical && !schema) return seo;
  const s: Seo = { ...(seo || {}) };
  if (o.title) Object.assign(s, { title: o.title, ogTitle: o.title, twitterTitle: o.title });
  if (o.description) Object.assign(s, { description: o.description, ogDescription: o.description });
  if (o.canonical) {
    // A path is made absolute on the site's address (renderSeo swaps in the deployment's own).
    const url = o.canonical.startsWith("/") ? `${LEGACY_ORIGIN}${o.canonical}` : o.canonical;
    Object.assign(s, { canonical: url, ogUrl: url });
  }
  if (schema) s.schema = JSON.stringify(schema);
  return s;
}

/** `origin` replaces the old WordPress host in absolute URLs (preview deployments). */
export function renderSeo(seo: Seo | undefined, origin?: string, business?: string): string {
  const s = { ...(seo || {}) };
  s.schema = upgradeSchema(s.schema, business);
  if (s.schema && origin) s.schema = s.schema.replace(/https?:(\\?\/){2}(www\.)?cieloarlington\.com/gi, (m) => (m.includes("\\") ? origin.replace(/\//g, "\\/") : origin));
  const abs = (v?: string) => (v && origin ? v.replace(/^https?:\/\/(www\.)?cieloarlington\.com/i, origin) : v);
  const out = [
    name("robots", s.robots),
    `<title>${escapeHtml(s.title || "")}</title>`,
    name("description", s.description),
    s.canonical ? `<link rel="canonical" href="${escapeAttr(abs(s.canonical))}" />` : "",
    prop("og:locale", s.ogLocale),
    prop("og:type", s.ogType),
    prop("og:title", s.ogTitle),
    prop("og:description", s.ogDescription),
    prop("og:url", abs(s.ogUrl)),
    prop("og:site_name", s.ogSiteName),
    prop("article:publisher", s.articlePublisher),
    prop("article:author", s.articleAuthor),
    prop("article:published_time", s.publishedTime),
    prop("article:modified_time", s.modifiedTime),
    prop("og:image", abs(s.ogImage)),
    prop("og:image:width", s.ogImageWidth),
    prop("og:image:height", s.ogImageHeight),
    prop("og:image:type", s.ogImageType),
    name("author", s.author),
    name("twitter:card", s.twitterCard),
    name("twitter:title", s.twitterTitle),
    ...(s.twitterMisc || []).flatMap((m, i) => [name(`twitter:label${i + 1}`, m.label), name(`twitter:data${i + 1}`, m.data)]),
    s.schema ? `<script type="application/ld+json">${s.schema.replace(/<\/script/gi, "<\\/script")}</script>` : "",
  ];
  return out.filter(Boolean).join("\n");
}
