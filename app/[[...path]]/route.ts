import { allPaths, getSite, resolve, REVALIDATE_SECONDS } from "@/lib/site/data";
import { feedXml, sitemapXml } from "@/lib/site/sitemaps";
import { guessRedirect } from "@/lib/site/guess";
import { renderDocument } from "@/lib/site/render";
import { withFormGuard } from "@/lib/site/form-guard-html";
import { dataset, projectId } from "@/sanity/env";

/**
 * The whole public site: every URL is rendered from the CMS into the same
 * HTML the WordPress site printed (see lib/site/render.ts). Pages are
 * static and refresh every 5 minutes or right after publishing.
 */

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  const { fromCms } = await getSite();
  const paths = await allPaths(fromCms);
  return paths.map((p) => ({ path: p.path.split("/").filter(Boolean) }));
}

/** WordPress' own sitemap address and the one most tools try first. */
const SITEMAPS = new Set(["sitemap.xml", "wp-sitemap.xml"]);

export async function GET(_req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path: segments = [] } = await ctx.params;
  const site = await getSite();
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || site.settings.siteUrl || "https://cieloarlington.com").replace(/\/$/, "");

  if (segments.length === 1 && SITEMAPS.has(segments[0])) return xml(sitemapXml(origin, await allPaths(site.fromCms)));
  // Site feed and WordPress' per-page comment feeds (/about-us/feed/): valid, empty RSS (the site has no posts).
  if (segments[segments.length - 1] === "feed" && (segments.length === 1 || (await resolve(`/${segments.slice(0, -1).join("/")}/`, site.fromCms))?.kind === "page")) {
    const rows = await allPaths(site.fromCms);
    return xml(feedXml(origin, rows.map((r) => r.modified || "").sort().pop()), "application/rss+xml; charset=UTF-8");
  }

  let path: string;
  try {
    path = `/${segments.map((s) => decodeURIComponent(s)).join("/")}${segments.length ? "/" : ""}`;
  } catch {
    path = `/${segments.join("/")}/`;
  }
  const resolved = await resolve(path, site.fromCms);
  if (!resolved) return new Response("Not found", { status: 404 });
  if (resolved.kind === "notFound") {
    // WordPress sends an unknown address whose last part matches a page to that page.
    const target = guessRedirect(path, await allPaths(site.fromCms));
    if (target) return new Response(null, { status: 301, headers: { Location: target } });
  }
  const html = withFormGuard(renderDocument(resolved, site.data, path, { projectId, dataset, origin }));
  return new Response(html, {
    status: resolved.kind === "notFound" ? 404 : 200,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "X-Content-Source": site.fromCms ? "cms" : "built-in",
      "Cache-Control": `public, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=86400`,
    },
  });
}

function xml(body: string, type = "application/xml; charset=UTF-8") {
  return new Response(body, { headers: { "Content-Type": type } });
}
