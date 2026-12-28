import { Arrow, Reveal, Stepper } from "../_components/client";
import { Closing, Head, PageHero, Pic, ReserveButton, Stack } from "../_components/ui";
import { getContent, linkHref } from "../_data";
import { fileUrl } from "../_media";
import { NewJsonLd, newMetadata } from "../_seo";

export async function generateMetadata() {
  return newMetadata("/new/menu/", (await getContent()).newMenu.seo);
}

export default async function MenuPage() {
  const { newMenu: m, newShared: s } = await getContent();
  return (
    <>
      <NewJsonLd path="/new/menu/" />
      <PageHero {...m.hero}>
        <a className="btn btn-gold" href="#menus">
          {m.hero.button} <Arrow />
        </a>
        <ReserveButton className="btn btn-line" />
      </PageHero>

      <section className="sec" id="menus">
        <div className="wrap">
          <Head center {...m.cards} />
          <Stack items={s.menus.map((x) => ({ photo: x.photo, title: x.name, kicker: x.line, points: x.points, cta: { label: m.cards.linkLabel, href: fileUrl(x.pdf), newTab: true } }))} />
        </div>
      </section>

      <section className="sec bg-2">
        <div className="wrap">
          <Head {...m.chapters} />
          <Stepper
            steps={m.chapters.steps.map((st) => ({
              kicker: st.kicker,
              title: st.title,
              text: st.text,
              img: <Pic img={st.photo} />,
              cta: st.link && st.linkLabel ? { label: st.linkLabel, href: linkHref(st.link, s.menus) } : undefined,
            }))}
          />
        </div>
      </section>

      <section className="sec bg-cream">
        <div className="wrap">
          <Head {...m.list} />
          <div className="menu-list">
            {s.menus.map((x, i) => (
              <Reveal key={i} className="menu-row">
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{x.name}</h3>
                  <p>{x.line}</p>
                </div>
                <a className="tlink" href={fileUrl(x.pdf)} target="_blank" rel="noopener" aria-label={`${m.list.linkLabel}: ${x.name}`}>
                  {m.list.linkLabel} <Arrow />
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <Closing />
    </>
  );
}
