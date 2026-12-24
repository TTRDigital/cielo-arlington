import { Arrow, FlipCard, Reveal, Stepper } from "../_components/client";
import { Closing, Head, PageHero, Pic, ReserveButton } from "../_components/ui";
import { getContent, linkHref } from "../_data";
import { fileUrl } from "../_media";

export async function generateMetadata() {
  return (await getContent()).newMenu.seo;
}

export default async function MenuPage() {
  const { newMenu: m, newShared: s } = await getContent();
  return (
    <>
      <PageHero {...m.hero}>
        <a className="btn btn-gold" href="#menus">
          {m.hero.button} <Arrow />
        </a>
        <ReserveButton className="btn btn-line" />
      </PageHero>

      <section className="sec" id="menus">
        <div className="wrap">
          <Head center {...m.cards} />
          <div className="cards cards-5">
            {s.menus.map((x, i) => (
              <Reveal key={i} delay={i * 80}>
                <FlipCard
                  label={x.name}
                  front={
                    <>
                      <Pic img={x.photo} sizes="(max-width: 620px) 100vw, (max-width: 1100px) 33vw, 20vw" />
                      <span className="flip-n">{String(i + 1).padStart(2, "0")}</span>
                      <div className="flip-cap">
                        <small>{x.line}</small>
                        <h3>{x.name}</h3>
                      </div>
                    </>
                  }
                  back={
                    <>
                      <h3>{x.name}</h3>
                      <ul>
                        {x.points.map((p, j) => (
                          <li key={j}>{p}</li>
                        ))}
                      </ul>
                      <a className="tlink" href={fileUrl(x.pdf)} target="_blank" rel="noopener">
                        {m.cards.linkLabel} <Arrow />
                      </a>
                    </>
                  }
                />
              </Reveal>
            ))}
          </div>
          <p className="hint">{s.labels.flipHint}</p>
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
