import wordpress from "./content/redirects.json" with { type: "json" };

/**
 * 301 redirects carried over from WordPress: the redirects the live site
 * answered for old/alternative URLs (collected by probing it, see
 * scripts/probe-redirects.mjs), so old links keep landing on the right page.
 * Unknown URLs whose last part matches a page are also redirected at request
 * time (lib/site/guess.ts), like WordPress did. Shortlinks: proxy.ts.
 */
type Row = { source: string; destination: string; query?: Record<string, string> };

/**
 * Each source is written without its trailing slash: Next.js then matches the address with or
 * without it, so an old address typed either way reaches its page in one 301.
 * proxy.ts adds the slash to every other address after these rules.
 */
const anySlash = (source: string) => (source.length > 1 ? source.replace(/\/+$/, "") : source);

// Shortlinks (/?p=, /?page_id=, /?author=, /?cat=) are handled in proxy.ts.
export const redirects = (wordpress as Row[])
  .filter((r) => !r.query)
  .map((r) => ({ source: anySlash(r.source), destination: r.destination, statusCode: 301 as const }));
