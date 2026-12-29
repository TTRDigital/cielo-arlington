/** Turns the photo, film and file slots of the redesign's content into addresses a browser can load. */
import { dataset, projectId } from "@/sanity/env";
import type { Doc, Img, Upload, Vid } from "./_content";
import sizes from "./_images.json";
import { altFor } from "@/lib/seo-overrides";

const CDN = "https://cdn.sanity.io";
export type Picture = { src: string; srcSet: string; width: number; height: number; alt: string; full: string; thumb: string };

/** An uploaded image's reference is image-<id>-<width>x<height>-<format>. */
export function uploadedImage(upload?: Upload) {
  const m = /^image-([A-Za-z0-9]+)-(\d+)x(\d+)-([a-z0-9]+)$/.exec(upload?.asset?._ref || "");
  return m ? { base: `${CDN}/images/${projectId}/${dataset}/${m[1]}-${m[2]}x${m[3]}.${m[4]}`, width: Number(m[2]), height: Number(m[3]) } : null;
}

/** An uploaded file's reference is file-<id>-<extension>. */
export function uploadedFile(upload?: Upload) {
  const m = /^file-([A-Za-z0-9]+)-([a-z0-9]+)$/.exec(upload?.asset?._ref || "");
  return m ? `${CDN}/files/${projectId}/${dataset}/${m[1]}.${m[2]}` : null;
}

export function picture(img?: Img): Picture | null {
  if (!img) return null;
  // A photo with no alt text takes it from seo/overrides.json, by any of its addresses, if the file has it. Its own text always stays.
  const altOf = (...srcs: string[]) => img.alt || altFor([...srcs, img.file]) || "";
  const up = uploadedImage(img.upload);
  if (up) {
    const widths = [...new Set([640, 1100, 1600, 2000].map((w) => Math.min(w, up.width)))];
    const at = (w: number) => `${up.base}?w=${w}&auto=format&q=75`;
    const alt = altOf(up.base, at(widths[widths.length - 1]));
    return { src: at(widths[widths.length - 1]), srcSet: widths.map((w) => `${at(w)} ${w}w`).join(", "), width: up.width, height: up.height, alt, full: at(widths[widths.length - 1]), thumb: at(widths[0]) };
  }
  const size = (sizes as Record<string, number[]>)[img.file];
  if (!size) return null;
  const [width, height, small] = size;
  const l = `/new/img/${img.file}-l.webp`;
  const s = `/new/img/${img.file}-s.webp`;
  return { src: l, srcSet: `${s} ${small}w, ${l} ${width}w`, width, height, alt: altOf(l, s), full: l, thumb: s };
}

export function film(v: Vid) {
  const p = uploadedImage(v.posterUpload);
  return { src: uploadedFile(v.upload) || v.video, poster: p ? `${p.base}?w=900&auto=format&q=75` : v.poster };
}

export const fileUrl = (d: Doc) => uploadedFile(d.upload) || d.href;

/** "(571) 728-2444" -> "tel:+15717282444" */
export function telHref(phone: string) {
  const d = phone.replace(/\D/g, "");
  return `tel:+${d.length === 10 ? "1" : ""}${d}`;
}
