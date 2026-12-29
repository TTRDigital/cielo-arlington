import type { Metadata } from "next";
import { overrideFor, overrideSchema } from "@/lib/seo-overrides";

/**
 * The redesign's page metadata with what seo/overrides.json holds for the page laid on top. A title from the file is
 * printed as written (no " | Cielo Supper Club" added). With no entry the page's own metadata is returned unchanged.
 */
export function newMetadata(path: string, own: Metadata): Metadata {
  const o = overrideFor(path);
  if (!o.title && !o.description && !o.canonical) return own;
  const out: Metadata = { ...own };
  if (o.title) out.title = { absolute: o.title };
  if (o.description) out.description = o.description;
  if (o.canonical) out.alternates = { ...own.alternates, canonical: o.canonical };
  const title = o.title || undefined;
  const description = o.description || undefined;
  out.openGraph = { ...own.openGraph, ...(title && { title }), ...(description && { description }), ...(o.canonical && { url: o.canonical }) };
  out.twitter = { ...own.twitter, ...(title && { title }), ...(description && { description }) };
  return out;
}

/** True when the page's structured data comes from seo/overrides.json, so the page leaves its own block out. */
export const schemaReplaced = (path: string) => !!overrideSchema(overrideFor(path));

/** The page's structured data from seo/overrides.json, if it has any there. Every redesign page prints this once. */
export function NewJsonLd({ path }: { path: string }) {
  const data = overrideSchema(overrideFor(path));
  return data ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} /> : null;
}
