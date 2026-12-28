/**
 * The menu works with the keyboard and with a screen reader. The header's button opens a panel (.e-off-canvas) that
 * holds the menu; closed, the panel is inert and nothing in it takes the focus. Done as the page is built and not in
 * content/seed.json, because the CMS keeps its own copy of the header:
 *
 * - The links work with the Tab key. Elementor prints a menu as closed (aria-hidden on the menu, tabindex="-1" on its
 *   links), for a button of its own to open. Here the panel alone decides: open, every link takes the focus, and
 *   Escape or the panel's button closes it.
 * - The button that opens the panel and the one that closes it are only icons, so they get a name. "Site menu", because
 *   "Menu" is the food menu here. Elementor's script says on both whether the panel is open (aria-expanded).
 * - With reduced motion, too, the focus goes back to the button after closing and the page scrolls on. Elementor does
 *   both when the panel's animation ends. Its stylesheet switches that animation off for reduced motion, so one of
 *   1 ms that moves nothing takes its place.
 */
const MENU = /<nav\b[^>]*\bclass="[^"]*\belementor-nav-menu__container\b[^"]*"[^>]*>[\s\S]*?<\/nav>/g;
const BUTTON = /<a\b([^>]*\bhref="#elementor-action%3Aaction%3Doff_canvas%3A(toggle|open|close)%[^>]*)>([\s\S]*?)<\/a>/g;
const PANEL = /<div\b[^>]*\bclass="e-off-canvas"/;
export const OPEN_LABEL = "Site menu";
export const CLOSE_LABEL = "Close site menu";
export const MOTION_STYLE =
  '<style id="ttr-menu-motion">@media (prefers-reduced-motion:reduce){' +
  ".e-off-canvas__main.animated{animation:ttr-menu-still 1ms!important}}" +
  "@keyframes ttr-menu-still{to{opacity:1}}</style>";

export function withMenuKeys(html: string) {
  const out = html
    .replace(MENU, (menu) => menu.replace(/^(<nav\b[^>]*?) aria-hidden="true"/, "$1").replaceAll(' tabindex="-1"', ""))
    .replace(BUTTON, (link, attrs: string, action: string, inside: string) =>
      // A button with words, or with a name of its own, keeps it.
      / aria-label=/.test(attrs) || inside.replace(/<[^>]*>/g, "").trim()
        ? link
        : `<a${attrs} aria-label="${action === "close" ? CLOSE_LABEL : OPEN_LABEL}">${inside}</a>`,
    );
  return PANEL.test(out) && !out.includes(MOTION_STYLE) ? out.replace("</head>", `${MOTION_STYLE}\n</head>`) : out;
}
