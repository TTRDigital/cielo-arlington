import { GalleryWall, type Shot } from "../_components/client";
import { Closing, Eyebrow } from "../_components/ui";
import shots from "../_gallery.json";

export const metadata = { title: "Gallery", description: "Photos of the food, cocktails, brunch and nights at Cielo Supper Club in Arlington, VA." };

export default function Gallery() {
  const list = shots as Shot[];
  const tags = [...new Set(list.map((s) => s.tag))];
  return (
    <>
      <section className="sec" style={{ paddingTop: 170 }}>
        <div className="wrap">
          <div className="head">
            <Eyebrow>Gallery</Eyebrow>
            <h1 className="display" style={{ fontSize: "clamp(44px,7vw,100px)" }}>
              The Essence of <em>Our Kitchen</em>
            </h1>
            <p className="lede">Explore our vibrant gallery showcasing the essence of our restaurant. From mouthwatering dishes to the inviting ambiance, each image tells a story of flavor and warmth.</p>
          </div>
          <GalleryWall shots={list} tags={tags} />
        </div>
      </section>
      <Closing />
    </>
  );
}
