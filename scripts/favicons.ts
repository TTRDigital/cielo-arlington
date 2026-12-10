/**
 * Favicon set at the site root, rendered from the vector logo (ceilo-logo-2.svg, the gold "cielo"
 * wordmark) on the dark background of the WordPress site icon, so the icon looks the same as before
 * but is sharp at every size.
 *
 *   npm run favicons
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = new URL("..", import.meta.url).pathname;
const SVG = readFileSync(join(ROOT, "public/wp-content/uploads/2026/06/ceilo-logo-2.svg"));
const OLD = join(ROOT, "public/wp-content/uploads/2026/06/cielo-favicon.png");

// Background colour of the old site icon (its corner pixel).
const { data: px } = await sharp(OLD).extract({ left: 4, top: 4, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
const BG = `#${[px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

/** Wordmark centered on a dark square; `fill` is the share of the side the wordmark takes. */
async function icon(size: number, fill: number) {
  const width = Math.round(size * fill);
  const mark = await sharp(SVG, { density: Math.ceil((72 * width) / 154) * 2 }).resize({ width }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: BG } }).composite([{ input: mark, gravity: "center" }]).png().toBuffer();
}

const out = (f: string, b: Buffer) => writeFileSync(join(ROOT, "public", f), b);
out("icon-32.png", await icon(32, 0.9));
out("icon-192.png", await icon(192, 0.78));
out("icon-512.png", await icon(512, 0.78));
out("apple-touch-icon.png", await icon(180, 0.76));

// favicon.ico with 16, 32 and 48 px PNG images.
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => icon(s, 0.92)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s, e);
  header.writeUInt8(s, e + 1);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
out("favicon.ico", Buffer.concat([header, ...pngs]));

out(
  "site.webmanifest",
  Buffer.from(
    JSON.stringify(
      {
        name: "Cielo Supper Club",
        short_name: "Cielo",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
        theme_color: BG,
        background_color: BG,
        display: "browser",
      },
      null,
      2,
    ),
  ),
);
console.log("favicons written, background", BG);
