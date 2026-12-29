/**
 * Phone speed fixes on the printed WordPress HTML (TTR-6047: PageSpeed mobile 89 on the home page and 94 on /contact-us/, the only pages
 * under 95). Loading order only: nothing on screen changes, and every script still runs in the same order.
 *
 * - Google Fonts: a preconnect to fonts.googleapis.com and fonts.gstatic.com, and the Google Fonts stylesheets load without holding up the
 *   first paint (media="print", switched to "all" once loaded; a <noscript> copy for browsers without scripts). They already use display=swap.
 * - jQuery and jQuery Migrate move from <head> to just before the first script in <body>: nothing in <head> needs them, and every script that
 *   used them still comes after them, so the order is the same; they no longer block the first paint.
 * - seo/speed.json, by page: `preload` pictures the page shows first (the home banner is a CSS background, found only once its Elementor
 *   stylesheet is read), and `eager` pictures (by their wp-image-N class) that lose loading="lazy" and get fetchpriority="high".
 *
 * Running it twice changes nothing. Taking a page out of seo/speed.json puts its pictures back as WordPress printed them.
 */
import file from "../../seo/speed.json" with { type: "json" };
import { pageKey } from "../seo-overrides.ts";

export type SpeedPage = { preload?: string[]; eager?: string[] };
export type SpeedFile = { version: number; note?: string; pages: Record<string, SpeedPage> };
export const speed: SpeedFile = file;

const MARK = "<!-- ttr-speed -->";
const FONT_LINK = /<link rel="stylesheet"([^>]*?)href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"([^>]*?)media="all"([^>]*)>/g;
const JQUERY = /<script\b[^>]*\bsrc="\/wp-includes\/js\/jquery\/jquery(?:-migrate)?\.min\.js[^"]*"[^>]*><\/script>\n?/g;
const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The page's entry, with or without the slash at the end of its address. */
export function speedFor(path: string, from: SpeedFile = speed): SpeedPage {
  const key = pageKey(path);
  return Object.entries(from.pages).find(([p]) => pageKey(p) === key)?.[1] ?? {};
}

export function withSpeed(html: string, path: string, from: SpeedFile = speed): string {
  const headEnd = html.indexOf("</head>");
  if (headEnd < 0 || html.includes(MARK)) return html;
  let head = html.slice(0, headEnd), body = html.slice(headEnd);
  const page = speedFor(path, from);

  // jQuery out of <head>, to just before the first script in <body> (same order for everything that uses it)
  const jq = head.match(JQUERY) ?? [];
  if (jq.length) {
    const at = body.search(/<script\b/);
    if (at >= 0) { head = head.replace(JQUERY, ""); body = `${body.slice(0, at)}${jq.join("")}${body.slice(at)}`; }
  }
  // Google Fonts stylesheets: not render-blocking, with a <noscript> copy
  head = head.replace(FONT_LINK, (m, a: string, href: string, b: string, c: string) =>
    `<link rel="stylesheet"${a}href="${href}"${b}media="print" onload="this.media='all'"${c}><noscript>${m}</noscript>`);
  // preconnect and this page's preloads, first in <head>
  const early = [
    ...(/fonts\.googleapis\.com/.test(head) ? ['<link rel="preconnect" href="https://fonts.googleapis.com">', '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'] : []),
    ...(page.preload ?? []).map((src) => `<link rel="preload" as="image" href="${attr(src)}" fetchpriority="high">`),
  ];
  const headOpen = /<head\b[^>]*>/.exec(head);
  if (headOpen) head = `${head.slice(0, headOpen.index + headOpen[0].length)}${MARK}${early.join("")}${head.slice(headOpen.index + headOpen[0].length)}`;
  else head = `${MARK}${head}`;
  // this page's first pictures: loaded at once, with high priority
  for (const cls of page.eager ?? []) {
    if (!/^wp-image-\d+$/.test(cls)) continue;
    const re = new RegExp(`<img\\b([^>]*\\bclass="[^"]*\\b${cls}\\b[^"]*"[^>]*)>`);
    body = body.replace(re, (m, inside: string) => `<img${inside.replace(/\s+loading="lazy"/, "").replace(/\s+fetchpriority="[^"]*"/, "")} fetchpriority="high">`.replace(/\s+>$/, ">"));
  }
  return head + body;
}
