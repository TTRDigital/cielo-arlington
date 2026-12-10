/**
 * Cielo's Sanity project. The project ID is public (it is in every image URL).
 * It is pinned on purpose: the hosting environment's NEXT_PUBLIC_SANITY_PROJECT_ID
 * belongs to another site and must never point this site at the wrong project,
 * so that variable is not read anywhere.
 * Set NEXT_PUBLIC_CIELO_SANITY_DATASET to use another dataset (e.g. staging).
 */
export const projectId = "TODO_SANITY_PROJECT_ID";
export const dataset = process.env.NEXT_PUBLIC_CIELO_SANITY_DATASET || "production";
export const apiVersion = "2025-02-19";
/** False until the real project ID is pinned above: the site then serves its built-in copy (content/seed.json). */
export const projectConfigured = /^[a-z0-9]{8}$/.test(projectId);
