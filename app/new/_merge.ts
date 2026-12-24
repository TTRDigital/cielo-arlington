/** Lays the CMS value over the built-in content, slot by slot, so a half-filled document can never break a page. */
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** Uploads live beside the built-in file of a photo, film or document slot. */
const UPLOADS = ["upload", "posterUpload"];

/** The same shape with every word emptied: what a list item added in the CMS starts from. */
export function blank<T>(v: T): T {
  if (typeof v === "string") return "" as T;
  if (Array.isArray(v)) return [] as T;
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)])) as T;
  return v;
}

export function merge<T>(def: T, cms: unknown): T {
  if (typeof def === "string") return (typeof cms === "string" && cms.trim() ? cms : def) as T;
  if (Array.isArray(def)) {
    if (!Array.isArray(cms) || !cms.length) return def;
    // A list in the CMS replaces the built-in list; each item is completed from an empty item, not from item one.
    const shape = def.length ? blank(def[0]) : undefined;
    return cms.filter((x) => x !== null && x !== undefined).map((x) => (shape === undefined ? x : merge(shape, x))) as T;
  }
  if (isObj(def)) {
    const from = isObj(cms) ? cms : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(def)) out[k] = merge(v, from[k]);
    for (const k of UPLOADS) if (isObj(from[k])) out[k] = from[k];
    return out as T;
  }
  return def;
}
