export const dynamic = "force-static";

/** WordPress' robots.txt as it was, plus the sitemap. */
export function GET() {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || "https://cieloarlington.com").replace(/\/$/, "");
  return new Response(`User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nSitemap: ${origin}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain" } });
}
