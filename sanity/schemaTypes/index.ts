import { itemTypes, nodeTypes, richText, wpImage } from "./content";
import { newDesignDocs, newDesignTypes, newFile, newImage, newVideo } from "./newDesign";
import { archivePage, elementorTemplate, formSetting, notFoundPage, page, searchPage, seo, siteSettings } from "./documents";

export const schemaTypes = [
  siteSettings,
  page,
  archivePage,
  notFoundPage,
  searchPage,
  elementorTemplate,
  seo,
  formSetting,
  wpImage,
  richText,
  ...nodeTypes,
  ...itemTypes,
  ...newDesignDocs,
  newImage,
  newVideo,
  newFile,
];

/** Documents that exist once and cannot be created, duplicated or deleted. */
export const singletonTypes = new Set(["siteSettings", "notFoundPage", "searchPage", ...newDesignTypes]);
