import type { StructureResolver } from "sanity/structure";
import { newDesignTitles } from "./schemaTypes/newDesign";

export const structure: StructureResolver = (S) =>
  S.list()
    .title("Cielo")
    .items([
      S.listItem().title("Pages").schemaType("page").child(S.documentTypeList("page").title("Pages").defaultOrdering([{ field: "path", direction: "asc" }])),
      S.divider(),
      S.listItem().title("Header, footers & popups").schemaType("elementorTemplate").child(S.documentTypeList("elementorTemplate").title("Header, footers & popups")),
      S.listItem().title("Archive pages").schemaType("archivePage").child(S.documentTypeList("archivePage").title("Archive pages")),
      S.divider(),
      S.listItem()
        .title("New design (/new)")
        .id("newDesign")
        .child(
          S.list()
            .title("New design (/new)")
            .items(Object.entries(newDesignTitles).map(([id, title]) => S.listItem().title(title).id(id).child(S.document().schemaType(id).documentId(id)))),
        ),
      S.divider(),
      S.listItem().title("Site settings").id("siteSettings").child(S.document().schemaType("siteSettings").documentId("siteSettings")),
      S.listItem().title("404 page").id("notFound").child(S.document().schemaType("notFoundPage").documentId("notFound")),
      S.listItem().title("Search results").id("searchPage").child(S.document().schemaType("searchPage").documentId("searchPage")),
    ]);
