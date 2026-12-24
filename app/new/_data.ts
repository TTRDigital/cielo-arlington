import "server-only";

import { cache } from "react";
import { sanity } from "@/lib/site/data";
import { DOC_IDS, defaults, type Content } from "./_content";
import { fileUrl } from "./_media";
import { merge } from "./_merge";

/**
 * The redesign's content: the CMS documents (New design in the CMS menu) laid over the built-in
 * copy in _content.ts. One request per page render; refreshed with the rest of the site
 * (every 5 minutes, or at once when the publish webhook is set up).
 */
export const getContent = cache(async (): Promise<Content & { fromCms: boolean }> => {
  const docs = process.env.SITE_CONTENT === "local" ? null : await sanity<{ _id: string }[]>(`*[_id in $ids]`, { ids: DOC_IDS });
  const byId = new Map((docs || []).map((d) => [d._id, d]));
  const out = Object.fromEntries(DOC_IDS.map((id) => [id, merge(defaults[id], byId.get(id))])) as Content;
  return { ...out, fromCms: byId.size > 0 };
});

/** A link written in the CMS: a web address, a page path, or menu:<key> for that menu's current PDF. */
export function linkHref(link: string, menus: Content["newShared"]["menus"]) {
  if (!link.startsWith("menu:")) return link;
  const m = menus.find((x) => x.key === link.slice(5).trim());
  return m ? fileUrl(m.pdf) : "/new/menu/";
}
