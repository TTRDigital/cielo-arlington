import { Arrow, FlipCard, Reveal } from "../_components/client";
import { Closing, Eyebrow, Head, PageHero, Pic } from "../_components/ui";
import { getContent } from "../_data";

export async function generateMetadata() {
  return (await getContent()).newEvents.seo;
}

export default async function Events() {
  const { newEvents: e, newShared: s } = await getContent();
  const mail = s.business.eventsEmail;
  return (
    <>
      <PageHero {...e.hero}>
        <a className="btn btn-gold" href="#request">
          {e.hero.button} <Arrow />
        </a>
        <a className="btn btn-line" href={`mailto:${mail}`}>
          {mail}
        </a>
      </PageHero>

      <section className="sec">
        <div className="wrap two">
          <Reveal className="prose">
            <Eyebrow>{e.intro.label}</Eyebrow>
            <p className="big">{e.intro.lead}</p>
          </Reveal>
          <Reveal className="prose" delay={120}>
            <p>{e.intro.text1}</p>
            <p>{e.intro.text2}</p>
          </Reveal>
        </div>
      </section>

      <section className="sec bg-wine">
        <div className="wrap">
          <Head center {...e.types} />
          <div className="cards">
            {s.eventTypes.map((t, i) => (
              <Reveal key={i} delay={i * 90}>
                <FlipCard
                  label={t.name}
                  front={
                    <>
                      <Pic img={t.photo} sizes="(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 25vw" />
                      <span className="flip-n">{String(i + 1).padStart(2, "0")}</span>
                      <div className="flip-cap">
                        <h3>{t.name}</h3>
                      </div>
                    </>
                  }
                  back={
                    <>
                      <h3>{t.name}</h3>
                      <p>{t.text}</p>
                      <a className="tlink" href="#request">
                        {e.types.linkLabel} <Arrow />
                      </a>
                    </>
                  }
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec bg-cream">
        <div className="wrap">
          <Head {...e.included} />
          <div className="menu-list">
            {e.included.items.map((x, i) => (
              <Reveal key={i} className="menu-row">
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{x.title}</h3>
                  <p>{x.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <Head center {...e.details} />
          <div className="mosaic">
            {e.details.photos.map((x, i) => (
              <Reveal key={i} delay={(i % 3) * 80}>
                <Pic img={x.photo} sizes="(max-width: 620px) 50vw, 33vw" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <Pic img={e.feast.photo} sizes="100vw" />
        <Reveal className="wrap band-in">
          <Eyebrow>{e.feast.label}</Eyebrow>
          <h2 className="title">
            {e.feast.title} <em>{e.feast.em}</em>
          </h2>
          <p className="lede">{e.feast.text}</p>
        </Reveal>
      </section>

      <section className="sec" id="request">
        <div className="wrap">
          <Head center {...e.request} />
          <div className="embed">
            <iframe src={s.business.eventRequestForm} title="Private event request form" loading="lazy" />
          </div>
          <div className="callout" style={{ marginTop: 28 }}>
            <div>
              <h2>{e.callout.title}</h2>
              <p>
                {e.callout.text}{" "}
                <a className="mail" href={`mailto:${mail}`}>
                  {mail}
                </a>
              </p>
            </div>
            <a className="btn btn-gold" href={`mailto:${mail}`}>
              {e.callout.button} <Arrow />
            </a>
          </div>
        </div>
      </section>
      <Closing />
    </>
  );
}
