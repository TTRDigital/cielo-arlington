import { GalleryWall, type Shot } from "../_components/client";
import { Closing, Eyebrow } from "../_components/ui";
import { getContent } from "../_data";
import { picture } from "../_media";
import { NewJsonLd, newMetadata } from "../_seo";

export async function generateMetadata() {
  return newMetadata("/new/gallery/", (await getContent()).newGallery.seo);
}

export default async function Gallery() {
  const { newGallery: g } = await getContent();
  const list: Shot[] = g.photos.flatMap((x) => {
    const p = picture(x.photo);
    return p ? [{ src: p.thumb, full: p.full, alt: p.alt, tag: x.tag, w: p.width, h: p.height }] : [];
  });
  const tags = [...new Set(list.map((s) => s.tag).filter(Boolean))];
  return (
    <>
      <NewJsonLd path="/new/gallery/" />
      <section className="sec" style={{ paddingTop: 170 }}>
        <div className="wrap">
          <div className="head">
            <Eyebrow>{g.hero.label}</Eyebrow>
            <h1 className="display" style={{ fontSize: "clamp(44px,7vw,100px)" }}>
              {g.hero.title} <em>{g.hero.em}</em>
            </h1>
            <p className="lede">{g.hero.text}</p>
          </div>
          <GalleryWall shots={list} tags={tags} />
        </div>
      </section>
      <Closing />
    </>
  );
}
