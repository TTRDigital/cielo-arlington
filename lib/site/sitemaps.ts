import { escapeHtml } from "../render/html.ts";

/**
 * Sitemap and RSS feed. The WordPress site had no sitemap (it was set to
 * "discourage search engines"); /sitemap.xml and /wp-sitemap.xml list the
 * indexable pages.
 */

type Row = { path: string; type: string; modified?: string; noindex?: boolean };

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>';

export function sitemapXml(origin: string, rows: Row[]) {
  const urls = rows
    .filter((r) => !r.noindex && r.type === "page")
    .sort((a, b) => (a.path === "/" ? -1 : b.path === "/" ? 1 : a.path.localeCompare(b.path)))
    .map((r) => `\t<url>\n\t\t<loc>${escapeHtml(origin + r.path)}</loc>${r.modified ? `\n\t\t<lastmod>${escapeHtml(new Date(r.modified).toISOString().replace(/\.\d{3}Z$/, "+00:00"))}</lastmod>` : ""}\n\t</url>`)
    .join("\n");
  return `${HEAD}\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
}

/** The site has no posts; the feed stays valid and empty, like WordPress'. */
export function feedXml(origin: string, lastModified?: string) {
  const built = lastModified && !Number.isNaN(Date.parse(lastModified)) ? `\n\t<lastBuildDate>${new Date(lastModified).toUTCString().replace("GMT", "+0000")}</lastBuildDate>` : "";
  return `${HEAD}<rss version="2.0"\n\txmlns:atom="http://www.w3.org/2005/Atom"\n\t>\n\n<channel>\n\t<title>Cielo</title>\n\t<atom:link href="${origin}/feed/" rel="self" type="application/rss+xml" />\n\t<link>${origin}</link>\n\t<description></description>${built}\n\t<language>en-US</language>\n</channel>\n</rss>\n`;
}

/**
 * /llms.txt (llmstxt.org): a short plain list of the main pages for AI assistants (TTR-5611). Built from the pages' own titles and
 * descriptions, so it says nothing the site does not already say. Legal pages, search and pages kept out of search are left out.
 */
export function llmsTxt(origin: string, rows: { path: string; title: string; description: string; noindex: boolean }[]): string {
  const keep = rows.filter((r) => !r.noindex && r.title && !/privacy|terms|cookie|accessibility|not-found|search/i.test(r.path));
  const home = keep.find((r) => r.path === "/");
  const others = keep.filter((r) => r.path !== "/").sort((a, b) => a.path.localeCompare(b.path));
  const name = (home?.title.split(/\s[|\u2013-]\s/)[0] || "Cielo").trim();
  const line = (r: (typeof keep)[number]) => `- [${r.title}](${origin}${r.path})${r.description ? `: ${r.description}` : ""}`;
  return [`# ${name}`, "", ...(home?.description ? [`> ${home.description}`, ""] : []), "## Pages", "", ...(home ? [line(home)] : []), ...others.map(line), ""].join("\n");
}
