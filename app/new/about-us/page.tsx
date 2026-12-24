import { Film, FlipCard, Reveal, Reviews } from "../_components/client";
import { Closing, Eyebrow, Head, PageHero, Pic, ReserveButton, ReviewsHead } from "../_components/ui";
import { getContent } from "../_data";
import { film } from "../_media";

export async function generateMetadata() {
  return (await getContent()).newAbout.seo;
}

export default async function About() {
  const { newAbout: a, newShared: s } = await getContent();
  return (
    <>
      <PageHero {...a.hero}>
        <ReserveButton />
      </PageHero>

      <section className="sec">
        <div className="wrap two">
          <Reveal className="prose">
            <Eyebrow>{a.who.label}</Eyebrow>
            <p className="big">{a.who.lead}</p>
            <p>{a.who.text}</p>
          </Reveal>
          <Reveal className="shot" delay={120}>
            <Pic img={a.who.photo} />
          </Reveal>
        </div>
      </section>

      <section className="sec bg-wine">
        <div className="wrap">
          <Reveal>
            <p className="quote">
              {a.story.title} <em>{a.story.em}</em> {a.story.after}
            </p>
          </Reveal>
          <div className="two" style={{ marginTop: "clamp(40px,6vw,80px)" }}>
            <Reveal className="prose">
              <p>{a.story.text1}</p>
              <p>{a.story.text2}</p>
              <p className="big">{a.story.closingLine}</p>
            </Reveal>
            <Reveal className="frame" delay={120}>
              <Film {...film(a.story.film)} />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <Head center {...a.beliefs} />
          <div className="values">
            {a.beliefs.cards.map((v, i) => (
              <Reveal key={i} delay={i * 90}>
                <FlipCard
                  label={v.title}
                  front={
                    <div className="vf">
                      <small>{v.number}</small>
                      <h3>{v.title}</h3>
                    </div>
                  }
                  back={
                    <>
                      <h3>{v.title}</h3>
                      <p>{v.text}</p>
                    </>
                  }
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec bg-2">
        <div className="wrap two">
          <Reveal className="prose">
            <Eyebrow>{a.night.label}</Eyebrow>
            <h2 className="title">
              {a.night.title} <em>{a.night.em}</em>
            </h2>
            <p>{a.night.text}</p>
          </Reveal>
          <Reveal className="prose" delay={120}>
            <div className="shot" style={{ borderRadius: 28, overflow: "hidden", border: "1px solid var(--line)", maxWidth: 420 }}>
              <Pic img={a.founder.photo} />
            </div>
            <Eyebrow>{a.founder.label}</Eyebrow>
            <h3 className="title" style={{ fontSize: "clamp(30px,3.4vw,46px)" }}>
              {a.founder.name}
            </h3>
            <p>{a.founder.text}</p>
          </Reveal>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <ReviewsHead />
          <Reviews appId={s.business.reviewsWidgetId} />
        </div>
      </section>
      <Closing />
    </>
  );
}
