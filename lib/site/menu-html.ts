/**
 * The menu links work with the Tab key, in the open menu only. Elementor prints a menu as closed (aria-hidden on the
 * menu, tabindex="-1" on its links), for a button of its own to open. Here the menu sits in the panel (.e-off-canvas)
 * that the header's button opens, so the panel alone decides: closed, it is inert and nothing in it takes the focus;
 * open, every link does, and Escape or its button closes it.
 *
 * Done as the page is built and not in content/seed.json, because the CMS keeps its own copy of the header.
 */
const MENU = /<nav\b[^>]*\bclass="[^"]*\belementor-nav-menu__container\b[^"]*"[^>]*>[\s\S]*?<\/nav>/g;

export function withMenuKeys(html: string) {
  return html.replace(MENU, (menu) => menu.replace(/^(<nav\b[^>]*?) aria-hidden="true"/, "$1").replaceAll(' tabindex="-1"', ""));
}
