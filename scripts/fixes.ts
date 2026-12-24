/**
 * Launch-review fixes on top of the migrated content (content/seed.json and the page skeletons in
 * lib/generated/shells.json). Run after `npm run extract`, then `npm run seed -- --force` to publish.
 *
 *   npm run fixes
 *
 * Every fix is idempotent: running it twice changes nothing more. Social images (public/og/*.jpg)
 * are generated here; favicons by `npm run favicons`.
 *
 * Nothing here changes what a visitor sees on a page, except: the browser-tab title of
 * "about us" (now "About Us"), the favicon (same design, redrawn from the vector logo), the
 * copyright year (always the current year) and the footer's "Menu" link (now the food menu).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

type Doc = Record<string, unknown> & { _id: string; _type: string; path?: string; title?: string; seo?: Record<string, unknown> };
type Node = Record<string, unknown>;

const ROOT = new URL("..", import.meta.url).pathname;
const SITE = "https://cieloarlington.com";
const BRAND = "Cielo Supper Club";
const OPENTABLE = "https://www.opentable.com/r/cielo-reservations-arlington?restref=1506901&lang=en-US&ot_source=Restaurant%20website";
const file = join(ROOT, "content/seed.json");
const docs: Doc[] = JSON.parse(readFileSync(file, "utf8"));
const byId = new Map(docs.map((d) => [d._id, d]));
const byPath = new Map(docs.filter((d) => d.path).map((d) => [d.path!, d]));
const log: string[] = [];

function walk(n: unknown, cb: (node: Node) => void) {
  if (Array.isArray(n)) n.forEach((v) => walk(v, cb));
  else if (n && typeof n === "object") {
    cb(n as Node);
    for (const v of Object.values(n as Node)) walk(v, cb);
  }
}
const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/[​\s]+/g, " ").trim();
const firstTag = (tpl: unknown) => /^\s*<[^>]+>/.exec(String(tpl || ""))?.[0] || "";
const headingText = (n: Node) => strip(String(n.title || n.titleHtml || ""));
const page = (path: string) => {
  const d = byPath.get(path);
  if (!d) throw new Error(`No document for ${path}`);
  return d;
};
const PAGES = ["/", "/about-us/", "/contact-us/", "/gallery/", "/events/"];
for (const p of docs.filter((d) => d._type === "page")) if (!PAGES.includes(p.path!)) throw new Error(`New page ${p.path}: add it to scripts/fixes.ts`);

/* 1. Elements hidden on every enabled breakpoint (this kit: desktop, tablet, mobile): invisible leftovers, removed. */
const BREAKPOINTS = ["desktop", "tablet", "mobile"];
function removeHiddenEverywhere(n: unknown) {
  if (Array.isArray(n)) {
    for (let i = n.length - 1; i >= 0; i--) {
      const x = n[i] as Node;
      const tag = firstTag(x?.tpl);
      if (x?._type && String(x._type).startsWith("el") && BREAKPOINTS.every((d) => tag.includes(`elementor-hidden-${d}`))) {
        n.splice(i, 1);
        log.push(`removed hidden ${x._type} ${x.elId}`);
      } else removeHiddenEverywhere(x);
    }
  } else if (n && typeof n === "object") for (const v of Object.values(n)) removeHiddenEverywhere(v);
}
for (const d of docs) removeHiddenEverywhere(d);

/* 2. One H1 per page. Home has one; Event Request has the theme's page title. On the other three the
 * hero heading was an H2: it becomes the H1 (same classes, so it looks the same). */
const HERO: Record<string, string> = {
  "/about-us/": "A Vision To Redefine Arlington Nightlife",
  "/contact-us/": "Contact Us",
  "/gallery/": "The Essence of Our Kitchen",
};
for (const [path, text] of Object.entries(HERO)) {
  let found = false;
  walk(page(path).content, (n) => {
    if (found || n._type !== "elHeading" || headingText(n) !== text) return;
    found = true;
    if (/<h1\b/.test(String(n.tpl))) return;
    n.tpl = String(n.tpl).replace(/<h2\b/, "<h1").replace(/<\/h2>/, "</h1>");
    log.push(`H2 -> H1 on ${path}: ${text}`);
  });
  if (!found) throw new Error(`No hero heading "${text}" on ${path}`);
}
function h1Count(d: Doc) {
  let n = /<h1\b/.test(String(d.frameTpl || "")) ? 1 : 0;
  walk(d.content, (x) => {
    if (typeof x.tpl === "string" && x._type === "elHeading") n += (x.tpl.match(/<h1\b/g) || []).length;
  });
  return n;
}
for (const path of PAGES) if (h1Count(page(path)) !== 1) throw new Error(`${path} has ${h1Count(page(path))} H1s`);

/* 3. Titles that were typed in lower case. Menus print them in capitals (CSS), so pages look the same;
 * the browser tab, search results and the CMS show the corrected spelling. */
const TITLES: Record<string, string> = { "about us": "About Us", reservations: "Reservations", "event request": "Event Request" };
page("/about-us/").title = "About Us";
for (const d of docs) {
  walk(d, (n) => {
    if (n._type === "navItem" && typeof n.label === "string" && TITLES[n.label]) n.label = TITLES[n.label];
    if (n._type === "iconListItem") for (const k of ["text", "label", "title"]) if (typeof n[k] === "string" && TITLES[n[k] as string]) n[k] = TITLES[n[k] as string];
  });
}

/* 4. Search engines. WordPress was set to "discourage search engines" (noindex on every page) and had
 * no SEO plugin. The five pages are indexable now; archives (empty), search results and the 404 page are not. */
const SEO: Record<string, { title: string; description: string; og: string; ogAlt: string; ogPosition?: string }> = {
  "/": {
    title: "Cielo",
    description: "Cielo Supper Club in Arlington, VA: American and Spanish flavors, craft cocktails, brunch and DJs at 1137 N Highland St. Reserve your table.",
    og: "/wp-content/uploads/2026/06/CMB_8761.webp",
    ogAlt: "Cielo entrance with red neon signs at night",
  },
  "/about-us/": {
    title: "About Us – Cielo",
    description: "The story of Cielo Supper Club in Arlington, VA, where temptation and elegance collide: dinner, cocktails and nightlife under one roof.",
    og: "/wp-content/uploads/2026/06/CMB_7393.webp",
    ogAlt: "Red neon angel wings and devil's trident sign at Cielo",
  },
  "/contact-us/": {
    title: "Contact Us – Cielo",
    description: "Contact Cielo Supper Club at 1137 N Highland St, Arlington, VA 22201. Call (571) 728-2444, send us a message or ask about private events.",
    og: "/wp-content/uploads/2026/06/CMB_7430copy.webp",
    ogAlt: "Cielo logo and red neon wings in the front window",
    ogPosition: "centre",
  },
  "/gallery/": {
    title: "Gallery – Cielo",
    description: "Photos of Cielo Supper Club in Arlington, VA: the dining room, dishes from our kitchen, signature cocktails and nights with DJs.",
    og: "/wp-content/uploads/2026/06/gal-6.png",
    ogAlt: "Plated dishes on a marble table at Cielo",
  },
  "/events/": {
    title: "Event Request – Cielo",
    description: "Plan a private event or a large party at Cielo Supper Club in Arlington, VA. Send an event request and our team will get back to you.",
    og: "/wp-content/uploads/2026/06/CMB_8261.webp",
    ogAlt: "Guests at candlelit tables beneath a colorful video wall at Cielo",
  },
};
const OG_DIR = join(ROOT, "public/og");
mkdirSync(OG_DIR, { recursive: true });
for (const path of PAGES) {
  const d = page(path);
  const s = SEO[path];
  if (s.description.length > 160) throw new Error(`Description too long for ${path} (${s.description.length})`);
  const url = `${SITE}${path}`;
  const slug = path === "/" ? "home" : path.split("/").filter(Boolean).join("-");
  const out = join(OG_DIR, `${slug}.jpg`);
  if (!existsSync(out)) {
    const src = join(ROOT, "public", s.og);
    if (!existsSync(src)) throw new Error(`No image ${s.og}`);
    await sharp(src).rotate().flatten({ background: "#160c0a" }).resize(1200, 630, { fit: "cover", position: s.ogPosition || "attention" }).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
    log.push(`social image ${slug}.jpg`);
  }
  const image = `${SITE}/og/${slug}.jpg`;
  d.seo = {
    title: s.title,
    description: s.description,
    robots: "index, follow, max-image-preview:large",
    canonical: url,
    ogLocale: "en_US",
    ogType: "website",
    ogTitle: path === "/" ? BRAND : s.title.replace(/ – Cielo$/, ` – ${BRAND}`),
    ogDescription: s.description,
    ogUrl: url,
    ogSiteName: BRAND,
    modifiedTime: d.modified ? new Date(`${String(d.modified).replace(/Z$/, "")}Z`).toISOString().replace(".000Z", "+00:00") : undefined,
    ogImage: image,
    ogImageWidth: "1200",
    ogImageHeight: "630",
    ogImageType: "image/jpeg",
    twitterCard: "summary_large_image",
    /* 5. Structured data: the page, the site (no search action) and the restaurant. The Organization
     * node is filled with the restaurant's details from Site settings > Business schema when the page is printed. */
    schema: JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": path === "/contact-us/" ? "ContactPage" : path === "/about-us/" ? "AboutPage" : path === "/gallery/" ? "ImageGallery" : "WebPage",
          "@id": url,
          url,
          name: s.title,
          description: s.description,
          isPartOf: { "@id": `${SITE}/#website` },
          about: { "@id": `${SITE}/#organization` },
          primaryImageOfPage: { "@id": `${url}#primaryimage` },
          inLanguage: "en-US",
        },
        { "@type": "ImageObject", "@id": `${url}#primaryimage`, url: image, contentUrl: image, width: 1200, height: 630, caption: s.ogAlt },
        { "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`, name: BRAND, alternateName: "Cielo", publisher: { "@id": `${SITE}/#organization` }, inLanguage: "en-US" },
        { "@type": "Organization", "@id": `${SITE}/#organization` },
      ],
    }),
  };
  for (const k of Object.keys(d.seo)) if (d.seo[k] === undefined) delete d.seo[k];
}
for (const d of docs.filter((x) => ["archivePage", "notFoundPage", "searchPage"].includes(x._type))) {
  (d.seo ||= {}).robots = "noindex, follow";
}

// The menus, as linked in the site's menu.
const menus: { name: string; url: string }[] = [];
walk(byId.get("template-368"), (n) => {
  if (n._type === "navItem" && /\.pdf$/i.test(String(n.link))) menus.push({ name: String(n.label).replace(/^Cielo /, ""), url: `${SITE}${n.link}` });
});
if (menus.length < 3) throw new Error("Menu PDFs not found in the header menu");
const business = {
  "@type": "Restaurant",
  name: BRAND,
  alternateName: "Cielo",
  url: `${SITE}/`,
  description: "A curated experience for the sophisticated and the bold: brunch, dinner, cocktails and DJs in Arlington, VA.",
  logo: { "@type": "ImageObject", url: `${SITE}/icon-512.png`, contentUrl: `${SITE}/icon-512.png`, width: 512, height: 512, caption: BRAND },
  image: [`${SITE}/og/home.jpg`, `${SITE}/og/gallery.jpg`, `${SITE}/og/about-us.jpg`],
  telephone: "+1-571-728-2444",
  address: { "@type": "PostalAddress", streetAddress: "1137 N Highland St", addressLocality: "Arlington", addressRegion: "VA", postalCode: "22201", addressCountry: "US" },
  geo: { "@type": "GeoCoordinates", latitude: 38.8873, longitude: -77.0974 },
  hasMap: "https://www.google.com/maps/search/?api=1&query=Cielo+Supper+Club+1137+N+Highland+St+Arlington+VA+22201",
  servesCuisine: ["American", "Spanish"],
  hasMenu: menus.map((m) => ({ "@type": "Menu", name: m.name, url: m.url })),
  acceptsReservations: OPENTABLE,
  potentialAction: { "@type": "ReserveAction", target: { "@type": "EntryPoint", urlTemplate: OPENTABLE, actionPlatform: ["https://schema.org/DesktopWebPlatform", "https://schema.org/MobileWebPlatform"] }, result: { "@type": "FoodEstablishmentReservation", name: "Reserve a table" } },
  sameAs: ["https://www.instagram.com/cielosupperclub/"],
  // openingHoursSpecification and priceRange: not on the website; add them in Site settings > Business schema once confirmed.
};
{
  const settings = byId.get("siteSettings")!;
  // Opening hours or a price range someone added in the CMS copy of this file are kept.
  const old = typeof settings.businessSchema === "string" ? (JSON.parse(settings.businessSchema) as Node) : {};
  const keep = Object.fromEntries(["openingHoursSpecification", "openingHours", "priceRange"].filter((k) => old[k]).map((k) => [k, old[k]]));
  settings.businessSchema = JSON.stringify({ ...business, ...keep }, null, 2);
}

/* 6. Alt text on every photo; "Cielo Supper Club" on the logo; decorative graphics keep alt="". */
const LOGO = /\/ceilo-logo(-2)?\.svg$/;
const DECORATIVE = /\/(element-\d+\.svg|botton-svg-top-1\.svg|btn-svg-2\.svg|footer-divider\.svg|hero-divider\.svg|hero-element(-2)?\.png)$/;
const ALT: Record<string, string> = {
  "micheal": "Michael Sina",
  "CMB_5851": "Two guests posing in the dining room at Cielo",
  "CMB_7393": "Red neon angel wings and devil's trident sign at Cielo",
  "CMB_7570": "Chef plating a dish in the kitchen",
  "CMB_7954": "Bartender mixing cocktails at the marble bar",
  "CMB_8139": "Two guests smiling together at Cielo",
  "CMB_8381": "Guest in a gray blazer in the dining room",
  "CMB_8620": "Chef posing with a guest",
  "IMG_5857": "Three guests dressed up for a night out at Cielo",
  "gal-1": "Hand holding a red cocktail garnished with strawberries",
  "gal-2": "Guest cutting into a seared fish dish",
  "gal-3": "Espresso martini being garnished with coffee beans",
  "gal-4": "Red cocktail over ice topped with strawberries",
  "gal-51": "Green pasta twirled in a pan over a flame",
  "gal-6": "Plated dishes on a marble table",
  "CMB_7430copy": "Cielo logo and red neon wings in the front window",
  "CMB_8761": "Cielo entrance with red neon signs at night",
  "CMB_7411": "Candlelit tables along the dining room",
  "CMB_8410": "Group of friends celebrating at Cielo",
  "CMB_8647": "Bartender smiling behind the bar",
  "CMB_8363": "Guests in the dining room under a colorful video wall",
  "CMB_8591": "Champagne being served at a candlelit table",
  "CMB_7993": "Violinist performing in front of a blue video wall",
  "CMB_8779": "Red neon angel wings, devil's tail and trident sign",
  "CMB_8577": "Three guests smiling at Cielo",
  "CMB_8419": "Couple posing at Cielo",
  "CMB_8261": "Guests at candlelit tables beneath a colorful video wall",
  "CMB_7546": "Server carrying a Cielo tray of treats",
  "CMB_7701": "DJ silhouetted against a colorful video wall",
  "CMB_8626": "Two guests posing in the lounge",
  "CMB_8552": "Guests toasting with cocktails",
  "DSC00742": "Gold neon angel wings with the words “Get your halo dirty”",
  "DSC00793": "Champagne poured into a flute beside a plated dish",
  "DSC00823": "Hand holding a red cocktail with strawberries",
  "DSC00833": "Small plates and an espresso martini on a marble table",
  "DSC00850": "Guests sharing caviar-topped bites",
};
const altFor = (src: string): string | null => {
  const s = decodeURIComponent(src);
  if (LOGO.test(s)) return BRAND;
  if (DECORATIVE.test(s)) return "";
  const name = s.split("/").pop()!.replace(/\.\w+$/, "").replace(/-\d+x\d+$/, "").replace(/-scaled$/, "");
  return ALT[name] ?? null;
};
let alts = 0;
for (const d of docs) {
  walk(d, (n) => {
    const src = n._type === "wpImage" ? String(n.src || "") : n._type === "galleryItem" ? String(n.thumbnail || n.link || "") : "";
    if (!src) return;
    const next = altFor(src);
    if (next == null) throw new Error(`No alt text for ${src} on ${d._id}: add it to ALT in scripts/fixes.ts`);
    if ((n.alt ?? "") !== next) {
      n.alt = next;
      alts++;
    }
  });
}

/* 7. Footer copyright: "{year}" prints the current year. */
for (const id of ["template-283", "template-27"]) {
  walk(byId.get(id), (n) => {
    if (n._type === "elHeading" && typeof n.title === "string" && /©\s*\d{4}/.test(n.title)) {
      n.title = n.title.replace(/©\s*\d{4}/, "© {year}");
      log.push(`copyright year in ${id}`);
    }
  });
  if (!JSON.stringify(byId.get(id)).includes("© {year}")) throw new Error(`No copyright line in ${id}`);
}

/* 8. Footer quick links: "Menu" opened the photo gallery. It opens the header's Food Menu. */
{
  let food = "";
  walk(byId.get("template-368"), (n) => {
    if (n._type === "navItem" && n.label === "Food Menu") food = String(n.link);
  });
  if (!food) throw new Error("No Food Menu in the header menu");
  walk(byId.get("template-283"), (n) => {
    if (n._type !== "iconListItem" || n.text !== "Menu" || n.link !== "/gallery/") return;
    n.link = food;
    log.push("footer Menu link -> Food Menu");
  });
}

/* 9. Favicons: the set at the site root (npm run favicons) replaces WordPress' site icon tags in every page skeleton. */
{
  const shellsFile = join(ROOT, "lib/generated/shells.json");
  const shells: Record<string, string> = JSON.parse(readFileSync(shellsFile, "utf8"));
  const ICONS =
    '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/icon-32.png" type="image/png" sizes="32x32">\n<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">\n' +
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="#160c0a">';
  const WP = /<link rel="icon" href="\/wp-content\/[^>]+>\s*<link rel="icon" href="\/wp-content\/[^>]+>\s*<link rel="apple-touch-icon" href="\/wp-content\/[^>]+>\s*<meta name="msapplication-TileImage"[^>]+>/;
  let changed = 0;
  for (const [key, html] of Object.entries(shells)) {
    if (html.includes('href="/favicon.ico"')) continue;
    if (!WP.test(html)) throw new Error(`No site icon tags in shell ${key}`);
    shells[key] = html.replace(WP, ICONS);
    changed++;
  }
  if (changed) {
    writeFileSync(shellsFile, JSON.stringify(shells));
    log.push(`favicon tags in ${changed} page skeletons`);
  }
  for (const f of ["favicon.ico", "icon-32.png", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "site.webmanifest"]) {
    if (!existsSync(join(ROOT, "public", f))) throw new Error(`public/${f} is missing: run npm run favicons`);
  }
}

writeFileSync(file, JSON.stringify(docs, null, 1));
console.log(log.join("\n"));
console.log(`${alts} alt texts written`);
