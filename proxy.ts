import { NextResponse, type NextRequest } from "next/server";
import wordpress from "./content/redirects.json" with { type: "json" };
import webpCopies from "./lib/site/webp-copies.json" with { type: "json" };

/**
 * WordPress shortlinks (/?p=123, /?page_id=123, /?attachment_id=123, /?cat=1, /?elementor_library=name) answered by the old site with
 * a 301 to the page. They are handled here rather than in next.config.ts,
 * because config redirects carry the query string over to the destination
 * (/?page_id=162 would redirect to /about-us/?page_id=162).
 */
type Row = { source: string; destination: string; query?: Record<string, string> };

const shortlinks = new Map<string, string>();
for (const r of wordpress as Row[]) {
  if (r.source !== "/" || !r.query) continue;
  const [[key, value]] = Object.entries(r.query);
  shortlinks.set(`${key}=${value}`, r.destination);
}

const LIVE_HOST = /^(www\.)?cieloarlington\.com$/i;
const POST_KEYS = new Set(["p", "page_id", "attachment_id", "author", "cat"]);

/** Site search: /?s=words is answered by /search-results/. */
function searchRewrite(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  if (pathname !== "/" || !searchParams.has("s")) return null;
  const query = searchParams.get("s") || "";
  // The words go in the path: a rewrite keeps the visitor's query string.
  return NextResponse.rewrite(new URL(`/search-results/${query ? `${encodeURIComponent(query)}/` : ""}`, req.url));
}

/** A last segment with a dot is a file (/wp-admin/admin-ajax.php, /sitemap.xml), except under /.well-known/. */
const FILE = /^\/(?!\.well-known(?:\/|$))(?:[^/]+\/)*[^/]+\.\w+\/?$/;

/**
 * Trailing slashes (next.config.ts sets skipTrailingSlashRedirect): the redirect rules in redirects.ts
 * match with or without the slash and answer first, in one hop; every other address gets the
 * permanent redirect Next.js would give: a slash added to pages, removed from files, query string kept.
 */
function trailingSlash(req: NextRequest) {
  // The raw URL: req.nextUrl formats paths without the slash when Next.js' own slash handling is off.
  const url = new URL(req.url);
  const { pathname } = url;
  if (pathname === "/" || pathname.startsWith("/.well-known/")) return null;
  const file = FILE.test(pathname);
  if (file ? !pathname.endsWith("/") : pathname.endsWith("/")) return null;
  url.pathname = file ? pathname.replace(/\/+$/, "") : `${pathname}/`;
  return NextResponse.redirect(url.toString(), 308);
}

/**
 * Upload photos (TTR-5611): a browser that takes WebP gets the lighter copy made before the build (scripts/webp-copies.mjs), at the
 * same address, so the page, the Elementor CSS backgrounds and the CMS content need no change. Same picture, same crop: the home
 * banner goes from 3 MB to about 100 KB. Any other browser, and any photo without a copy, gets the original file.
 */
const WEBP = new Set(webpCopies as string[]);
function lighterPhoto(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith("/wp-content/uploads/") || !/\.(?:png|jpe?g|webp)$/i.test(pathname) || (req.method !== "GET" && req.method !== "HEAD")) return null;
  let file: string;
  try { file = decodeURIComponent(pathname); } catch { return NextResponse.next(); }
  if (!WEBP.has(file) || !/image\/webp/i.test(req.headers.get("accept") || "")) {
    const plain = NextResponse.next();
    if (WEBP.has(file)) plain.headers.set("Vary", "Accept");
    return plain;
  }
  const url = req.nextUrl.clone();
  url.pathname = `${pathname}.webp`;
  const res = NextResponse.rewrite(url);
  res.headers.set("Vary", "Accept");
  return res;
}

/** These answer posts themselves: the Sanity webhook, the editor and the contact form's address. */
const TAKES_POSTS = /^\/(?:api|cms|wp-admin)(?:\/|$)/;

export function proxy(req: NextRequest) {
  const photo = lighterPhoto(req);
  if (photo) return photo;
  const slash = trailingSlash(req);
  if (slash) return slash;
  const { searchParams, pathname } = req.nextUrl;
  // A page only answers page views. A form post to a page gets a redirect to that page.
  if (req.method !== "GET" && req.method !== "HEAD" && !TAKES_POSTS.test(pathname)) return NextResponse.redirect(req.url, 303);
  if (pathname === "/") {
    for (const key of ["p", "page_id", "attachment_id", "author", "cat", "elementor_library"]) {
      const value = searchParams.get(key);
      const destination = value != null ? shortlinks.get(`${key}=${value}`) : undefined;
      if (destination) return NextResponse.redirect(new URL(destination, req.url), 301);
      // An ID WordPress never published (or a draft): its "not found" page, as on the old site.
      if (value != null && POST_KEYS.has(key)) return NextResponse.rewrite(new URL("/not-found-404/", req.url));
    }
  }
  // Next.js would serve the home page at /index.
  if (/^\/index\/?$/.test(pathname)) return NextResponse.rewrite(new URL("/not-found-404/", req.url));
  const res = searchRewrite(req) || NextResponse.next();
  // Only the real domain is for search engines: preview and *.vercel.app addresses are not indexed.
  if (!LIVE_HOST.test(req.headers.get("host") || "")) res.headers.set("X-Robots-Tag", "noindex");
  return res;
}

// Every address except Next.js' own files and the static folders (their files keep their names),
// and the file addresses with a "+", which next.config.ts answers with the "not found" page.
// The upload photos (PNG, JPEG and WebP) come here too, for their WebP copies.
export const config = {
  matcher: ["/((?!_next/|wp-content/|wp-includes/|assets/|og/).*)", "/wp-content/:path*/:file(.*\\+.*)", "/wp-content/uploads/:path*/:file(.*\\.(?:png|jpe?g|webp|PNG|JPE?G|WEBP))"],
};
