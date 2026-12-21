import { defineArrayMember, defineField, defineType, type FieldDefinition } from "sanity";
import { nodesField } from "./content";

const DEV = "dev";
const devFieldset = { name: DEV, title: "Developer (page layout)", options: { collapsible: true, collapsed: true } };

/** Read-only fields shared by every routed document. */
const layoutFields: FieldDefinition[] = [
  defineField({ name: "wpId", title: "WordPress ID", type: "number", fieldset: DEV, readOnly: true }),
  defineField({ name: "bodyClass", title: "Body classes", type: "text", rows: 2, fieldset: DEV }),
  defineField({ name: "frameTpl", title: "Page template", type: "text", rows: 4, fieldset: DEV, readOnly: true }),
  defineField({
    name: "shell",
    title: "Page skeleton",
    type: "string",
    fieldset: DEV,
    description: "Key of the stylesheet/script skeleton in lib/generated/shells.json. New pages: copy it from a page with the same design.",
  }),
];

const pathField = defineField({
  name: "path",
  title: "URL path",
  type: "string",
  description: "Starts and ends with a slash, e.g. /about-us/ (the home page is /). Changing it changes the page address.",
  validation: (r) => r.required().regex(/^\/([a-z0-9-]+\/)*$/, { name: "path like /about-us/" }),
});

/** The footer and popups a routed document prints. */
const templateFields: FieldDefinition[] = [
  defineField({ name: "footer", title: "Footer", type: "reference", to: [{ type: "elementorTemplate" }], description: "The home page has its own short footer; every other page uses the full one.", fieldset: DEV }),
  defineField({ name: "popups", title: "Popups", type: "array", of: [defineArrayMember({ type: "reference", to: [{ type: "elementorTemplate" }] })], fieldset: DEV }),
  defineField({ name: "elementorTitle", title: "Elementor document title", type: "string", fieldset: DEV, readOnly: true }),
];

const seoField = defineField({ name: "seo", title: "SEO", type: "seo", options: { collapsible: true, collapsed: false } });

export const seo = defineType({
  name: "seo",
  title: "SEO",
  type: "object",
  fieldsets: [
    { name: "social", title: "Social sharing (Open Graph)", options: { collapsible: true, collapsed: true } },
    { name: "advanced", title: "Advanced", options: { collapsible: true, collapsed: true } },
  ],
  fields: [
    defineField({ name: "title", title: "Title tag", type: "string", validation: (r) => r.max(70).warning("Google shows about 60 characters") }),
    defineField({ name: "description", title: "Meta description", type: "text", rows: 3, validation: (r) => r.max(170).warning("Google shows about 155 characters") }),
    defineField({ name: "canonical", title: "Canonical URL", type: "url" }),
    defineField({ name: "robots", title: "Robots", type: "string", initialValue: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" }),
    defineField({ name: "ogTitle", title: "Share title", type: "string", fieldset: "social" }),
    defineField({ name: "ogDescription", title: "Share description", type: "text", rows: 2, fieldset: "social" }),
    defineField({ name: "ogImage", title: "Share image URL", type: "string", fieldset: "social" }),
    defineField({ name: "ogImageWidth", title: "Share image width", type: "string", fieldset: "social" }),
    defineField({ name: "ogImageHeight", title: "Share image height", type: "string", fieldset: "social" }),
    defineField({ name: "ogImageType", title: "Share image type", type: "string", fieldset: "social" }),
    defineField({ name: "ogType", title: "og:type", type: "string", fieldset: "social" }),
    defineField({ name: "ogUrl", title: "og:url", type: "string", fieldset: "social" }),
    defineField({ name: "ogLocale", title: "og:locale", type: "string", fieldset: "social" }),
    defineField({ name: "ogSiteName", title: "og:site_name", type: "string", fieldset: "social" }),
    defineField({ name: "articlePublisher", title: "article:publisher", type: "string", fieldset: "social" }),
    defineField({ name: "articleAuthor", title: "article:author", type: "string", fieldset: "social" }),
    defineField({ name: "publishedTime", title: "Published time", type: "string", fieldset: "advanced" }),
    defineField({ name: "modifiedTime", title: "Modified time", type: "string", fieldset: "advanced" }),
    defineField({ name: "author", title: "Author meta", type: "string", fieldset: "advanced" }),
    defineField({ name: "twitterCard", title: "Twitter card", type: "string", fieldset: "advanced" }),
    defineField({ name: "twitterTitle", title: "Twitter title", type: "string", fieldset: "advanced" }),
    defineField({
      name: "twitterMisc",
      title: "Twitter labels",
      type: "array",
      fieldset: "advanced",
      of: [defineArrayMember({ type: "object", fields: [defineField({ name: "label", type: "string" }), defineField({ name: "data", type: "string" })] })],
    }),
    defineField({ name: "schema", title: "Schema (JSON-LD)", type: "text", rows: 6, fieldset: "advanced" }),
  ],
});

export const page = defineType({
  name: "page",
  title: "Page",
  type: "document",
  fieldsets: [devFieldset],
  groups: [
    { name: "content", title: "Content", default: true },
    { name: "seo", title: "SEO" },
  ],
  fields: [
    defineField({ name: "title", title: "Title", type: "string", group: "content", validation: (r) => r.required() }),
    { ...pathField, group: "content" },
    { ...nodesField("content", "Content"), group: "content", hidden: ({ document }: { document?: Record<string, unknown> }) => Boolean(document?.body && !(document?.content as unknown[])?.length) },
    defineField({
      name: "body",
      title: "Text",
      type: "richText",
      group: "content",
      description: "Pages written in the WordPress block editor (not Elementor).",
      hidden: ({ document }) => !document?.body,
    }),
    { ...seoField, group: "seo" },
    defineField({
      name: "ancestorPaths",
      title: "Parent page paths",
      type: "array",
      of: [defineArrayMember({ type: "string" })],
      fieldset: DEV,
      description: "Used to highlight the parent menu item.",
    }),
    defineField({ name: "headingHtml", title: "Page heading (H1, HTML)", type: "text", rows: 2, group: "content", description: "Pages that use the theme's own layout (Event Request) print this heading above the content.", hidden: ({ document }) => document?.headingHtml == null }),
    defineField({ name: "excerptHtml", title: "Excerpt (search results)", type: "text", rows: 3, group: "seo", description: "Shown under the page title in the site's search results." }),
    defineField({ name: "published", title: "Published", type: "datetime", fieldset: DEV }),
    defineField({ name: "modified", title: "Last modified", type: "datetime", fieldset: DEV }),
    defineField({ name: "parent", title: "Parent page", type: "reference", to: [{ type: "page" }], weak: true, fieldset: DEV }),
    defineField({ name: "wpTemplate", title: "WordPress template", type: "string", fieldset: DEV, readOnly: true }),
    ...templateFields,
    ...layoutFields,
  ],
  preview: { select: { title: "title", subtitle: "path" } },
  orderings: [{ title: "Path", name: "path", by: [{ field: "path", direction: "asc" }] }],
});

export const archivePage = defineType({
  name: "archivePage",
  title: "Archive page",
  type: "document",
  fieldsets: [devFieldset],
  fields: [
    defineField({ name: "title", title: "Title", type: "string" }),
    defineField({ name: "kind", title: "Lists", type: "string", options: { list: ["category", "author"] }, readOnly: true }),
    pathField,
    defineField({ name: "headingHtml", title: "Page heading (H1, HTML)", type: "text", rows: 2 }),
    seoField,
    ...templateFields,
    ...layoutFields,
  ],
  preview: { select: { title: "title", subtitle: "path" } },
});

export const notFoundPage = defineType({
  name: "notFoundPage",
  title: "404 page",
  type: "document",
  fieldsets: [devFieldset],
  fields: [
    defineField({ name: "title", title: "Title", type: "string" }),
    defineField({ name: "headingHtml", title: "Heading (H1, HTML)", type: "text", rows: 2 }),
    defineField({ name: "messageHtml", title: "Message (HTML)", type: "text", rows: 3 }),
    seoField,
    ...templateFields,
    ...layoutFields,
  ],
});

export const searchPage = defineType({
  name: "searchPage",
  title: "Search results",
  type: "document",
  fieldsets: [devFieldset],
  fields: [
    defineField({ name: "title", title: "Title", type: "string" }),
    defineField({ name: "emptyHtml", title: "Message when nothing is found (HTML)", type: "text", rows: 2 }),
    defineField({ name: "perPage", title: "Results shown", type: "number", initialValue: 10 }),
    { ...seoField, description: "{q} stands for the search words." },
    ...templateFields,
    defineField({ name: "frameTpl", title: "Results template", type: "text", rows: 4, fieldset: DEV, readOnly: true }),
    defineField({ name: "cardTpl", title: "Result template", type: "text", rows: 3, fieldset: DEV, readOnly: true }),
    defineField({ name: "emptyFrameTpl", title: "No results template", type: "text", rows: 4, fieldset: DEV, readOnly: true }),
    defineField({ name: "shell", title: "Results skeleton", type: "string", fieldset: DEV }),
    defineField({ name: "emptyShell", title: "No results skeleton", type: "string", fieldset: DEV }),
    defineField({ name: "bodyClass", title: "Body classes (results)", type: "text", rows: 2, fieldset: DEV }),
    defineField({ name: "emptyBodyClass", title: "Body classes (no results)", type: "text", rows: 2, fieldset: DEV }),
  ],
});

export const elementorTemplate = defineType({
  name: "elementorTemplate",
  title: "Header, footers & popups",
  type: "document",
  fieldsets: [devFieldset],
  fields: [
    defineField({ name: "title", title: "Name", type: "string" }),
    defineField({ name: "kind", title: "Type", type: "string", readOnly: true }),
    nodesField("content", "Content"),
    defineField({ name: "wpId", title: "Elementor ID", type: "number", fieldset: DEV, readOnly: true }),
    defineField({ name: "tpl", title: "Template", type: "text", rows: 4, fieldset: DEV, readOnly: true }),
  ],
  preview: { select: { title: "title", subtitle: "kind" } },
});

export const formSetting = defineType({
  name: "formSetting",
  title: "Form",
  type: "object",
  fields: [
    defineField({ name: "name", title: "Form name", type: "string" }),
    defineField({
      name: "formKey",
      title: "Form ID",
      type: "string",
      description: "ID of the Fluent Forms form (the contact form is 3).",
      validation: (r) => r.required(),
    }),
    defineField({ name: "redirect", title: "Thank-you page", type: "string", description: "Optional: a page to open after a successful submission, e.g. /thank-you/. Leave empty to show the message in place of the form." }),
    defineField({ name: "message", title: "Success message", type: "text", rows: 2, description: "Shown in place of the form after a successful submission (HTML allowed)." }),
    defineField({ name: "emailTo", title: "Send submissions to", type: "array", of: [{ type: "string" }], description: "Every address here gets an email for each submission.", validation: (rule) => rule.unique() }),
    defineField({ name: "emailFrom", title: "Sender", type: "string", description: "Optional, e.g. Cielo Website <website@cieloarlington.com>. Must be a sender verified with the email service." }),
    defineField({ name: "tag", title: "Lead tag", type: "string", description: "Sent to GoHighLevel with the lead." }),
  ],
  preview: { select: { title: "name", subtitle: "message" } },
});

export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site settings",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Site name", type: "string" }),
    defineField({ name: "siteUrl", title: "Site URL", type: "url" }),
    defineField({ name: "header", title: "Header", type: "reference", to: [{ type: "elementorTemplate" }] }),
    defineField({ name: "footer", title: "Footer (default)", type: "reference", to: [{ type: "elementorTemplate" }] }),
    defineField({
      name: "businessSchema",
      title: "Business schema (JSON-LD)",
      type: "text",
      rows: 12,
      description: "Business details for Google (Restaurant: phone, address, hours, cuisine, menus, reservations, social profiles). Printed in every page's structured data.",
      validation: (r) =>
        r.custom((v) => {
          if (!v) return true;
          try {
            JSON.parse(String(v));
            return true;
          } catch {
            return "Must be valid JSON";
          }
        }),
    }),
    defineField({ name: "forms", title: "Forms", description: "What each website form shows after a successful submission.", type: "array", of: [defineArrayMember({ type: "formSetting" })] }),
  ],
  preview: { prepare: () => ({ title: "Site settings" }) },
});
