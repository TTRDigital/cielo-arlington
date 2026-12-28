import { getSite, notFoundDoc, resolveSearchPage } from "@/lib/site/data";
import { withMenuKeys } from "@/lib/site/menu-html";
import { renderDocument } from "@/lib/site/render";
import { withTtrTracker } from "@/lib/site/ttr-tracker-html";
import { dataset, projectId } from "@/sanity/env";

/**
 * Site search, as WordPress answered /?s=words (proxy.ts rewrites it here with
 * the words in the path: a rewrite keeps the visitor's own query string).
 * Rendered per request, never indexed.
 */
export const dynamic = "force-dynamic";

/** /search-results/<words>/ (URL-encoded; nothing for an empty search). */
export async function GET(_req: Request, ctx: { params: Promise<{ args?: string[] }> }) {
  const { args = [] } = await ctx.params;
  let query = "";
  try {
    query = args[0] != null ? decodeURIComponent(args[0]) : "";
  } catch {
    query = args[0] || "";
  }
  const site = await getSite();
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || site.settings.siteUrl || "https://cieloarlington.com").replace(/\/$/, "");
  const resolved = (await resolveSearchPage(query, site.fromCms)) || (await notFoundDoc(site.fromCms));
  if (!resolved) return new Response("Not found", { status: 404 });
  const html = withTtrTracker(withMenuKeys(renderDocument(resolved, site.data, "/", { projectId, dataset, origin })));
  return new Response(html, {
    status: resolved.kind === "search" ? 200 : 404,
    headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, follow", "X-Content-Source": site.fromCms ? "cms" : "built-in" },
  });
}
