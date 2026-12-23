// Adds two rows (16 photos) to the Gallery page, December 2026.
// Photos come from the restaurant's shared folder (venue, food, cocktail and brunch shots).
// Idempotent: running it again changes nothing. Updates content/seed.json, the page's CSS
// and, when SANITY_WRITE_TOKEN is set, the page in the CMS.
import fs from "node:fs";
import crypto from "node:crypto";

const DIR = "/wp-content/uploads/2026/12";
const PHOTOS = [
  ["cielo-bar", "Bar at Cielo with teal velvet stools and pendant lights"],
  ["cielo-ceviche", "Ceviche served in a black bowl"],
  ["cielo-martini", "Martini with olives and a sidecar on ice"],
  ["cielo-dining-room-booths", "Dining room booths beside the cloud video wall"],
  ["cielo-branzino", "Whole grilled branzino with herbs"],
  ["cielo-blue-cocktail", "Blue cocktail topped with edible flowers"],
  ["cielo-lounge", "Lounge with a round tufted sofa and cocktail tables"],
  ["cielo-yucca-pave-caviar", "Crispy yucca topped with caviar"],
  ["cielo-brunch-toast", "Guests toasting with brunch cocktails"],
  ["cielo-tomahawk", "Dry-aged tomahawk steak on a wooden board with sauces"],
  ["cielo-tableside", "Guest spooning sauce over a plated dish"],
  ["cielo-dining-room", "Dining room tables beneath the cloud video wall"],
  ["cielo-brunch-spread", "Brunch spread with a mimosa"],
  ["cielo-pink-cocktail", "Pink cocktail garnished with edible flowers"],
  ["cielo-mural-hallway", "Hallway with a floral mural and neon light"],
  ["cielo-brunch-eggs", "Brunch plate with a poached egg and potatoes"],
];
const GRID = "eeb68c9";
const key = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);
const image = ([name, alt]) => ({
  _type: "wpImage",
  src: `${DIR}/${name}-683x1024.webp`,
  srcset: `${DIR}/${name}-683x1024.webp 683w, ${DIR}/${name}-200x300.webp 200w, ${DIR}/${name}-768x1152.webp 768w, ${DIR}/${name}.webp 1024w`,
  sizes: "(max-width: 683px) 100vw, 683px",
  width: "683",
  height: "1024",
  alt,
  attrs: 'loading="lazy" decoding="async" class="attachment-large size-large"',
});

/** Returns [changed, idMap]. idMap: new element id -> the element id whose styles it copies. */
export function addRows(page) {
  const grid = page.content.find((n) => n.elId === GRID);
  const idMap = {};
  const cols = grid.children.slice(0, 8);
  let changed = false;
  for (let i = 0; i < 8; i++) {
    const from = cols[i];
    const ids = { [from.elId]: `d26c${i}aa`, [from.children[0].elId]: `d26c${i}ab`, [from.children[1].elId]: `d26c${i}ac` };
    for (const [o, n] of Object.entries(ids)) idMap[n] = o;
    if (grid.children.some((c) => c.elId === ids[from.elId])) continue;
    const col = JSON.parse(JSON.stringify(from));
    const swap = (node) => {
      const n = ids[node.elId];
      node.tpl = node.tpl.split(node.elId).join(n);
      node.elId = n;
      node._key = key("dec26" + n);
    };
    swap(col);
    col.children.forEach((c, j) => { swap(c); c.image = image(PHOTOS[i * 2 + j]); });
    grid.children.push(col);
    changed = true;
  }
  return [changed, idMap];
}

function addCss(idMap) {
  const file = "public/wp-content/uploads/elementor/css/post-249.css";
  let css = fs.readFileSync(file, "utf8");
  if (css.includes("d26c0aa")) return false;
  for (const [n, o] of Object.entries(idMap)) {
    css = css.replace(new RegExp(`[^{}]*elementor-element-${o}[^{}]*\\{[^{}]*\\}`, "g"), (rule) => rule + rule.split(o).join(n));
  }
  fs.writeFileSync(file, css);
  return true;
}

const seed = JSON.parse(fs.readFileSync("content/seed.json", "utf8"));
const page = seed.find((d) => d._id === "page-249");
const [changed, idMap] = addRows(page);
if (changed) fs.writeFileSync("content/seed.json", JSON.stringify(seed, null, 1));
console.log("seed.json:", changed ? "updated" : "already done", "| css:", addCss(idMap) ? "updated" : "already done");

const token = process.env.SANITY_WRITE_TOKEN;
if (token) {
  const { projectId, dataset } = await import("../sanity/env.ts");
  const q = encodeURIComponent('*[_id=="page-249"][0]');
  const got = await (await fetch(`https://${projectId}.apicdn.sanity.io/v2024-01-01/data/query/${dataset}?query=${q}`)).json();
  const doc = got.result;
  const [c2] = addRows(doc);
  if (!c2) console.log("CMS: already done");
  else {
    const res = await fetch(`https://api.sanity.io/v2024-01-01/projects/${projectId}/datasets/${dataset}/mutate`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ mutations: [{ patch: { id: "page-249", ifRevisionID: doc._rev, set: { content: doc.content } } }] }),
    });
    console.log("CMS:", res.status, res.ok ? "updated" : (await res.text()).slice(0, 200));
  }
} else console.log("CMS: skipped (no SANITY_WRITE_TOKEN)");
