/**
 * The TTR OS visit tracker on every page (public site key, no cookies, nothing visible): page views, call taps and
 * where visitors came from, for Cielo's reports in TTR OS. The contact form is marked data-ttr-skip, because its own
 * route (app/wp-admin/admin-ajax.php) sends the lead to TTR OS after the spam checks; the tracker would send it twice.
 * Without TTR_SITE_KEY the page is unchanged.
 */
export const TTR_SCRIPT = "https://portal.ttrdigitalmarketing.com/api/site/script/5a23a7758595";
const FORM = /<form\b(?![^>]*\bdata-ttr-skip\b)([^>]*\bclass="[^"]*\bfrm-fluent-form\b[^"]*"[^>]*)>/g;

export function withTtrTracker(html: string, key = process.env.TTR_SITE_KEY || process.env.NEXT_PUBLIC_TTR_SITE_KEY || ""): string {
  const k = key.trim();
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(k)) return html;
  const tag = `<script src="${TTR_SCRIPT}" data-site="${k}" async></script>`;
  const out = html.replace(FORM, "<form data-ttr-skip$1>");
  return out.includes(TTR_SCRIPT) ? out : out.replace("</head>", `${tag}\n</head>`);
}
