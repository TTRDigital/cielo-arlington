import { allPaths, getSite, pageSummaries, resolve, REVALIDATE_SECONDS } from "@/lib/site/data";
import { feedXml, llmsTxt, sitemapXml } from "@/lib/site/sitemaps";
import { guessRedirect } from "@/lib/site/guess";
import { renderDocument } from "@/lib/site/render";
import { withFormGuard } from "@/lib/site/form-guard-html";
import { withTtrTracker } from "@/lib/site/ttr-tracker-html";
import { withA11y } from "@/lib/site/a11y-html";
import { withSpeed } from "@/lib/site/speed-html";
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

const permanent = (to: string) => new Response(null, { status: 301, headers: { Location: to } });

export async function GET(_req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path: segments = [] } = await ctx.params;
  const site = await getSite();
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || site.settings.siteUrl || "https://cieloarlington.com").replace(/\/$/, "");

  if (segments.length === 1 && segments[0] === "sitemap.xml") return xml(sitemapXml(origin, await allPaths(site.fromCms)));
  if (segments.length === 1 && segments[0] === "llms.txt") {
    return new Response(llmsTxt(origin, await pageSummaries(site.fromCms)), { headers: { "Content-Type": "text/plain; charset=UTF-8", "Cache-Control": `public, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=86400` } });
  }

  // WordPress answers these duplicate addresses of a page with the page itself. Here:
  const last = segments[segments.length - 1];
  const before = segments[segments.length - 2];
  const exists = async (parts: string[]) => {
    if (!parts.length) return true;
    const found = await resolve(`/${parts.join("/")}/`, site.fromCms);
    return !!found && found.kind !== "notFound";
  };
  // - feeds (/feed/, /feed/atom/, /comments/feed/, /about-us/feed/, /author/cielo/feed/): valid, empty RSS (the site has no posts);
  const feedBase = last === "feed" ? segments.slice(0, -1) : before === "feed" && ["atom", "rss", "rss2", "rdf"].includes(last) ? segments.slice(0, -2) : null;
  if (feedBase && ((feedBase.length === 1 && feedBase[0] === "comments") || (await exists(feedBase)))) {
    const rows = await allPaths(site.fromCms);
    return xml(feedXml(origin, rows.map((r) => r.modified || "").sort().pop()), "application/rss+xml; charset=UTF-8");
  }
  // - /about-us/page/2/, /page/2/ and /about-us/embed/: one permanent redirect to the page;
  const dupBase = before === "page" && /^\d+$/.test(last) ? segments.slice(0, -2) : last === "embed" && segments.length > 1 ? segments.slice(0, -1) : null;
  if (dupBase && (await exists(dupBase))) return permanent(`/${dupBase.map((p) => `${p}/`).join("")}`);
  // - /search/words/: the search page.
  if (segments.length === 2 && segments[0] === "search") return permanent(`/?s=${segments[1]}`);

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
    if (target) return permanent(target);
  }
  const html = withSpeed(withA11y(withTtrTracker(withFormGuard(renderDocument(resolved, site.data, path, { projectId, dataset, origin })))), path);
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
