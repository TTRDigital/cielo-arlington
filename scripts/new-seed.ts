/**
 * Puts the redesign's built-in content (app/new/_content.ts) into the CMS, one document per page.
 *
 *   SANITY_WRITE_TOKEN=... npm run new-seed              # only adds documents that are missing
 *   SANITY_WRITE_TOKEN=... npm run new-seed -- --force   # overwrites the CMS with the built-in content
 *   npm run new-seed -- --print                          # prints the documents, writes nothing
 */
import { defaults } from "../app/new/_content.ts";
import { dataset, projectId } from "../sanity/env.ts";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** List items need a stable _key in Sanity. */
function keyed(v: unknown, path: string): unknown {
  if (Array.isArray(v)) return v.map((x, i) => (isObj(x) ? { _key: `${path.split(".").pop()}${i + 1}`, _type: "item", ...(keyed(x, `${path}.${i}`) as object) } : x));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keyed(x, `${path}.${k}`)]));
  return v;
}
export const docs = Object.entries(defaults).map(([id, v]) => ({ _id: id, _type: id, ...(keyed(v, id) as object) }));

if (process.argv[1]?.endsWith("new-seed.ts")) {
  if (process.argv.includes("--print")) {
    console.log(JSON.stringify(docs, null, 1));
  } else {
    const token = process.env.SANITY_WRITE_TOKEN;
    if (!token) throw new Error("Set SANITY_WRITE_TOKEN (an Editor token from sanity.io/manage > API > Tokens).");
    const force = process.argv.includes("--force");
    const res = await fetch(`https://api.sanity.io/v2024-01-01/projects/${projectId}/datasets/${dataset}/mutate`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ mutations: docs.map((d) => (force ? { createOrReplace: d } : { createIfNotExists: d })) }),
    });
    if (!res.ok) throw new Error(`Sanity answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    console.log(`${force ? "Wrote" : "Added where missing"}: ${docs.map((d) => d._id).join(", ")}`);
  }
}
