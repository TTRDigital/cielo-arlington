/**
 * The TTR OS visit tracker on every page (public site key, no cookies, nothing visible): page views, call taps and
 * where visitors came from, for Cielo's reports in TTR OS. The contact form already carries data-ttr-skip
 * (lib/site/form-guard-html.ts, and ContactForm in the new design), because its own route sends the lead to TTR OS (lib/ttr-os.ts); the tracker never
 * sends it a second time. Without TTR_SITE_KEY the page is unchanged (NEXT_PUBLIC_TTR_SITE_KEY is not read, like lib/ttr-os.ts).
 */
export const TTR_SCRIPT = "https://portal.ttrdigitalmarketing.com/api/site/script/5a23a7758595";

/** The site key, or "" if it is missing or not one: then there is no tracker. */
export function trackerKey(key = process.env.TTR_SITE_KEY || ""): string {
  const k = key.trim();
  return /^[A-Za-z0-9_-]{16,40}$/.test(k) ? k : "";
}

export function withTtrTracker(html: string, key?: string): string {
  const k = trackerKey(key);
  if (!k || html.includes(TTR_SCRIPT) || !html.includes("</head>")) return html;
  return html.replace("</head>", `<script src="${TTR_SCRIPT}" data-site="${k}" async></script>\n</head>`);
}
