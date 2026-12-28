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
  "ch-cielo": [443, 16 / 10, 1600, undefined, 0.5],
  "ch-purgatory": [441, 16 / 10, 1600, undefined, 0.5],
  "ch-infierno": [19, 16 / 10, 1600, undefined, 0.5],
  "ch-inocente": [20, 16 / 10, 1600, undefined, 0.5],
  "eve-brunch": [5, 4 / 5, 1100],
  "eve-dinner": [434, 4 / 5, 1100, 0.5],
  "eve-cocktails": [444, 4 / 5, 1100, 0.36],
  "eve-night": [UP + "CMB_7701.webp", 4 / 5, 1100],
  "dish-tomahawk": [437, 16 / 10, 1600],
  "dish-ceviche": [427, 16 / 10, 1600],
  "dish-yucca": [431, 16 / 10, 1600],
  "dish-branzino": [436, 16 / 10, 1600],
  "events-lounge": [425, 16 / 9, 2000],
  "sp-dining": [36, 4 / 5, 1000],
  "sp-bar": [120, 4 / 5, 1000],
  "sp-lounge": [35, 4 / 5, 1000],
  "sp-door": [127, 4 / 5, 1000],
  // menu
  "menu-hero": [433, 16 / 9, 2000],
  "m-dinner": [430, 16 / 10, 1600],
  "m-cocktails": [442, 16 / 10, 1600, undefined, 0.5],
  "m-brunch": [3, 16 / 10, 1600],
  "m-dessert": [439, 16 / 10, 1600],
  "m-happy": [91, 16 / 10, 1600, undefined, 0.5],
  "st-threshold": [429, 4 / 5, 1100],
  "st-passage": [435, 4 / 5, 1100],
  "st-dryaged": [438, 4 / 5, 1100],
  // about
  "about-hero": [423, 16 / 9, 2000],
  "about-mural": [424, 3 / 2, 1600],
  "ab-connection": [71, 16 / 10, 1600],
  "ab-cuisine": [72, 16 / 10, 1600],
  "ab-atmosphere": [61, 16 / 10, 1600, undefined, 0.55],
  "about-michael": [UP + "micheal.webp", 4 / 5, 900, "top"],
  // events
  "events-hero": [38, 16 / 9, 2000],
  "ev-dinner": [8, 16 / 10, 1600],
  "ev-milestone": [17, 16 / 10, 1600],
  "ev-social": [16, 16 / 10, 1600],
  "ev-corporate": [UP + "CMB_7411.webp", 16 / 10, 1600],
  "ed-fountain": [33, 4 / 5, 900],
  "ed-dessert": [37, 4 / 5, 900],
  "ed-candle": [42, 4 / 5, 900],
  "ed-bottle": [46, 4 / 5, 900],
  "ed-station": [54, 4 / 5, 900],
  "ed-chef": [115, 4 / 5, 900],
  "ev-feast": [392, 16 / 9, 2000],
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
  [58, "Nights", "Silhouette against the red video wall"],
  [60, "Nights", "DJ at the decks"],
  [75, "Nights", "Performer in a silver fringe costume above the room"],
  [63, "Nights", "The bar full at night under the ceiling lights"],
  [61, "Nights", "Champagne poured over a table of flutes"],
  [71, "Nights", "Champagne toast beside the pearl-strung mural"],
  [91, "Cocktails", "Espresso martini with the Cielo logo on the foam"],
  [86, "Nights", "Bottle presented at the table"],
  [51, "Cocktails", "Bartender building a drink at the bar"],
  [70, "Cocktails", "Bartender shaking a cocktail"],
  [44, "Cocktails", "Latin Fashioned card beside a gold table lamp"],
  [35, "Venue", "Lounge with a floral mural and string lights"],
  [36, "Venue", "Candlelit corner table"],
  [39, "Venue", "Red neon wings, half angel and half devil"],
  [120, "Venue", "Back bar bottles lit inside an arch"],
  [127, "Venue", "Neon wings behind the front window"],
  [122, "Venue", "Cielo logo on a staff T-shirt"],
  [38, "Events", "Candlelit buffet with a silver fountain"],
  [45, "Events", "Silver fountain and glassware on an event table"],
  [72, "Food", "Whole branzino carried to the table"],
  [335, "Holiday", "Roast turkey with squash and herbs"],
  [369, "Holiday", "Holiday feast laid along the dining table"],
  [260, "Holiday", "Sliced prime rib on a wooden board"],
  [222, "Holiday", "Herb-crusted rack of lamb with flowers"],
  [244, "Holiday", "Glazed salmon on lemon and rosemary"],
  [304, "Holiday", "Golden squash soup in a black bowl"],
  [177, "Holiday", "Roasted carrots with edible flowers"],
  [151, "Holiday", "Roasted cauliflower and broccoli"],
  [164, "Holiday", "Green beans in a white bowl"],
  [189, "Holiday", "Baked gratin in a casserole dish"],
  [205, "Holiday", "Baked macaroni with a browned crust"],
  [270, "Holiday", "Beet and pear salad"],
  [285, "Holiday", "Grilled romaine salad"],
  [295, "Holiday", "Stuffed cabbage rolls"],
  [323, "Holiday", "Croquettes with herb cream on a black plate"],
  [329, "Holiday", "Cornbread with butter"],
  [414, "Holiday", "Roasted sweet potato rounds"],
  [367, "Holiday", "The whole holiday table seen from above"],
  [402, "Holiday", "Prime rib, close up"],
  [409, "Holiday", "Rack of lamb among the side dishes"],
  [347, "Holiday", "Chocolate dessert with berry sorbet"],
  [358, "Holiday", "Apple pie with ice cream"],
  [346, "Holiday", "Crème brûlée with strawberries"],
  [165, "Holiday", "Pecan pie"],
  [355, "Holiday", "Four desserts on a marble table"],
  [422, "Venue", "Staircase to the entrance with neon angel wings"],
];
const path = (s) => (typeof s === "number" ? [".jpg", ".jpeg"].map((e) => `${SRC}/${s}${e}`).find((p) => fs.existsSync(p)) : s);

if (SRC) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, [src, ratio, maxW, pos, vy]] of Object.entries(CROPS)) {
    const file = path(src);
    const meta = await sharp(file).rotate().metadata();
    const [W, H] = meta.orientation >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
    let w = W, h = Math.round(W / ratio), left = 0, top = 0;
    if (h > H) { h = H; w = Math.round(H * ratio); }
    let img = sharp(file).rotate();
    if (typeof pos === "number" || typeof vy === "number") {
      // pos: where the crop is centred across the photo; vy: where it is centred down the photo (both 0..1).
      left = Math.max(0, Math.min(W - w, Math.round(W * (typeof pos === "number" ? pos : 0.5) - w / 2)));
      top = Math.max(0, Math.min(H - h, Math.round(H * (typeof vy === "number" ? vy : 0.5) - h / 2)));
      img = img.extract({ left, top, width: w, height: h });
    }
    for (const width of [Math.min(maxW, w), Math.round(Math.min(maxW, w) / 2)]) {
      const o = { fit: "cover", position: typeof pos === "string" ? pos : typeof pos === "number" || typeof vy === "number" ? "centre" : "attention" };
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
