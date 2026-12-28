/**
 * Small accessibility fixes on the printed WordPress HTML (TTR-5611: PageSpeed accessibility 92 on the home page, 89 on /events/).
 * Attributes only: nothing on screen changes.
 *
 * - The page's own Elementor content (data-elementor-type="wp-page", or the 404, search and archive templates) gets role="main" and
 *   id="content", so the page has a main landmark and the theme's "Skip to content" link has somewhere to go.
 * - A link or button with no words and no label (the menu's open button) gets aria-label="Menu".
 * - An iframe with no title (the event request form) gets one, from where it points.
 */
const MAIN = /<div data-elementor-type="(?:wp-page|wp-post|single-page|single-post|error-404|archive|search-results)"(?![^>]*\brole=)([^>]*)>/;

export function withA11y(html: string): string {
  let out = html;
  if (!/<main\b|\brole="main"/.test(out)) {
    const hasContentId = /\bid="content"/.test(out);
    out = out.replace(MAIN, (m, rest: string) => `<div data-elementor-type="${/data-elementor-type="([^"]+)"/.exec(m)![1]}"${rest} role="main"${hasContentId ? "" : ' id="content"'}>`);
  }
  // The off-canvas menu toggle: an Elementor button link with no text inside.
  out = out.replace(/<a ([^>]*href="#elementor-action%3Aaction%3Doff_canvas%3Atoggle[^"]*"[^>]*)>([\s\S]*?)<\/a>/g, (m, attrs: string, inner: string) =>
    /aria-label=/.test(attrs) || /[A-Za-z]/.test(inner.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "")) ? m : `<a ${attrs} aria-label="Menu">${inner}</a>`);
  out = out.replace(/<iframe\b(?![^>]*\btitle=)([^>]*)>/g, (m, attrs: string) => {
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1] || "";
    const title = /tripleseat|party_request/i.test(src) ? "Event request form" : /google\.com\/maps|maps\.google/i.test(src) ? "Map" : /youtube|vimeo/i.test(src) ? "Video" : "Embedded content";
    return `<iframe title="${title}"${attrs}>`;
  });
  return out;
}
