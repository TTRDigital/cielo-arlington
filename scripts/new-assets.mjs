// Builds the images for the redesign (/new) from the restaurant's original photos.
// Usage: node scripts/new-assets.mjs <folder with the originals, named by number>
// The outputs in public/new/img are committed; the originals are not.
import sharp from "sharp";
import fs from "node:fs";

const SRC = process.argv[2];
const OUT = "public/new/img/";
const UP = "public/wp-content/uploads/2026/06/";
// name: [source, ratio w/h, widest output, crop position (0..1 across, or "attention")]
export const CROPS = {
  // home
  "hero-dining": [426, 16 / 9, 2000],
  "ch-cielo": [443, 4 / 5, 900],
  "ch-purgatory": [441, 4 / 5, 900],
  "ch-infierno": [19, 4 / 5, 900],
  "ch-inocente": [20, 4 / 5, 900],
  "eve-brunch": [5, 4 / 5, 1100],
  "eve-dinner": [434, 4 / 5, 1100, 0.5],
  "eve-cocktails": [444, 4 / 5, 1100, 0.36],
  "eve-night": [UP + "CMB_7701.webp", 4 / 5, 1100],
  "dish-tomahawk": [437, 16 / 10, 1600],
  "dish-ceviche": [427, 16 / 10, 1600],
  "dish-yucca": [431, 16 / 10, 1600],
  "dish-branzino": [436, 16 / 10, 1600],
  "events-lounge": [425, 16 / 9, 2000],
  // menu
  "menu-hero": [433, 16 / 9, 2000],
  "m-dinner": [430, 4 / 5, 900],
  "m-cocktails": [442, 4 / 5, 900],
  "m-brunch": [3, 4 / 5, 900],
  "m-dessert": [439, 4 / 5, 900],
  "m-happy": [UP + "gal-3.png", 4 / 5, 900],
  "st-threshold": [429, 4 / 5, 1100],
  "st-passage": [435, 4 / 5, 1100],
  "st-dryaged": [438, 4 / 5, 1100],
  // about
  "about-hero": [423, 16 / 9, 2000],
  "about-mural": [424, 3 / 2, 1600],
  "about-michael": [UP + "micheal.webp", 4 / 5, 900, "top"],
  // events
  "events-hero": [422, 16 / 9, 2000],
  "ev-dinner": [8, 4 / 5, 900],
  "ev-milestone": [17, 4 / 5, 900],
  "ev-social": [16, 4 / 5, 900],
  "ev-corporate": [UP + "CMB_7411.webp", 4 / 5, 900],
  // contact
  "contact-hero": [421, 16 / 9, 2000],
};
// Gallery: [source, tag, alt]
export const GALLERY = [
  [428, "Food", "Sauce poured over ceviche at the table"],
  [1, "Brunch", "Brunch table with eggs Benedict and a mimosa"],
  [446, "Cocktails", "Cocktail topped with edible flowers on a red tiled bar"],
  [14, "Brunch", "Guests toasting with brunch cocktails"],
  [2, "Brunch", "Poached egg over toast with hollandaise"],
  [432, "Food", "Crispy yucca chips with caviar, close up"],
  [10, "Brunch", "Syrup poured over French toast"],
  [18, "Cocktails", "Champagne bottle on ice"],
  [4, "Brunch", "Granola bowl with fresh berries"],
  [0, "Brunch", "Eggs Benedict with breakfast potatoes"],
  [12, "Brunch", "Guest cutting into a brunch plate"],
  [7, "Brunch", "Brunch plates on a marble table"],
  [13, "Brunch", "Steak and eggs"],
  [9, "Brunch", "Brunch plate with fruit and a poached egg"],
  [11, "Brunch", "Granola bowl and French toast"],
  [6, "Brunch", "Brunch spread with a mimosa"],
  [UP + "CMB_7430copy.webp", "Venue", "Cielo logo and red neon wings in the front window"],
  [UP + "CMB_8761.webp", "Venue", "Cielo entrance with red neon signs at night"],
  [UP + "CMB_8779.webp", "Venue", "Red neon angel wings, devil's tail and trident sign"],
  [UP + "CMB_8363.webp", "Nights", "Guests in the dining room under a colorful video wall"],
  [UP + "CMB_7993.webp", "Nights", "Violinist performing in front of the video wall"],
  [UP + "CMB_8261.webp", "Nights", "Guests at candlelit tables beneath a colorful video wall"],
  [UP + "CMB_8591.webp", "Nights", "Champagne being served at a candlelit table"],
  [UP + "CMB_7546.webp", "Nights", "Server carrying a Cielo tray of treats"],
];
const path = (s) => (typeof s === "number" ? [".jpg", ".jpeg"].map((e) => `${SRC}/${s}${e}`).find((p) => fs.existsSync(p)) : s);

if (SRC) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, [src, ratio, maxW, pos]] of Object.entries(CROPS)) {
    const file = path(src);
    const meta = await sharp(file).rotate().metadata();
    const [W, H] = meta.orientation >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
    let w = W, h = Math.round(W / ratio), left = 0, top = 0;
    if (h > H) { h = H; w = Math.round(H * ratio); }
    let img = sharp(file).rotate();
    if (typeof pos === "number") { left = Math.max(0, Math.min(W - w, Math.round(W * pos - w / 2))); top = Math.round((H - h) / 2); img = img.extract({ left, top, width: w, height: h }); }
    for (const width of [Math.min(maxW, w), Math.round(Math.min(maxW, w) / 2)]) {
      const o = { fit: "cover", position: typeof pos === "string" ? pos : typeof pos === "number" ? "centre" : "attention" };
      await img.clone().resize(width, Math.round(width / ratio), o).webp({ quality: 78 }).toFile(`${OUT}${name}-${width === Math.min(maxW, w) ? "l" : "s"}.webp`);
    }
  }
  let i = 0;
  for (const [src] of GALLERY) {
    const n = String(++i).padStart(2, "0");
    await sharp(path(src)).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${OUT}g${n}-l.webp`);
    await sharp(path(src)).rotate().resize(640, null, { withoutEnlargement: true }).webp({ quality: 76 }).toFile(`${OUT}g${n}-s.webp`);
  }
  // Sizes of every built image, read by app/new/_media.ts: name -> [width, height, width of the small file].
  const sizes = {};
  for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith("-l.webp")).sort()) {
    const name = f.slice(0, -7);
    const l = await sharp(OUT + f).metadata();
    const sm = await sharp(OUT + name + "-s.webp").metadata();
    sizes[name] = [l.width, l.height, sm.width];
  }
  fs.writeFileSync("app/new/_images.json", JSON.stringify(sizes, null, 1));
  console.log("done", Object.keys(CROPS).length, "crops,", GALLERY.length, "gallery photos");
}
