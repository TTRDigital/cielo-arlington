import Link from "next/link";
import { Arrow, Film, FlipCard, Reveal, Reviews, Stepper } from "./_components/client";
import { Closing, Eyebrow, Faq, Head, Marquee, Pic, ReserveButton, ReviewsHead, Stack, faqSchema } from "./_components/ui";
import { getContent, linkHref } from "./_data";
import { film, telHref } from "./_media";

export async function generateMetadata() {
  const { newHome: h } = await getContent();
  return { title: { absolute: h.seo.title }, description: h.seo.description };
}

export default async function Home() {
  const { newHome: h, newShared: s } = await getContent();
  const b = s.business;
  const menuPdf = (key: string) => linkHref(`menu:${key}`, s.menus);
  return (
    <>
      {/* 1. Hero */}
      <section className="hero">
        <Pic img={h.hero.photo} sizes="100vw" eager className="hero-bg" />
        <Film {...film(h.hero.film)} className="hero-film" />
        <div className="hero-shade" />
        <div className="wrap hero-in">
          <div className="hero-copy">
            <Eyebrow>{h.hero.label}</Eyebrow>
            <h1 className="display">
              <span>{h.hero.line1}</span>
              <span>
                {h.hero.line2} <em>{h.hero.em}</em>
              </span>
            </h1>
            <p className="lede">{h.hero.text}</p>
            <div className="btns">
              <ReserveButton />
              <Link className="btn btn-line" href="/new/menu/">
                {h.hero.menusButton}
              </Link>
            </div>
          </div>
          <div className="reel">
            <Film {...film(h.hero.film)} />
            <span className="reel-tag">{h.hero.filmTag}</span>
          </div>
        </div>
        <div className="hero-strip">
          <ul className="wrap">
            <li>
              <small>{h.strip.findLabel}</small>
              <a href={b.mapsUrl} target="_blank" rel="noopener">
                {b.street}, {b.city.split(",")[0]}
              </a>
            </li>
            <li>
              <small>{h.strip.callLabel}</small>
              <a href={telHref(b.phone)}>{b.phone}</a>
            </li>
            <li>
              <small>{h.strip.reserveLabel}</small>
              <a href={b.reserveUrl} target="_blank" rel="noopener">
                {h.strip.reserveText}
              </a>
            </li>
            <li>
              <small>{h.strip.eventsLabel}</small>
              <Link href="/new/events/">{h.strip.eventsText}</Link>
            </li>
          </ul>
        </div>
      </section>

      {/* 2. Marquee */}
      <Marquee words={h.marquee} />

      {/* 3. Introduction */}
      <section className="sec">
        <div className="wrap intro">
          <Reveal className="frame">
            <Film {...film(h.intro.film)} />
          </Reveal>
          <Reveal className="intro-copy" delay={120}>
            <Eyebrow>{h.intro.label}</Eyebrow>
            <h2 className="title">
              {h.intro.title} <em>{h.intro.em}</em>
            </h2>
            <p className="lede">{h.intro.text1}</p>
            <p className="lede">{h.intro.text2}</p>
            <a className="btn btn-gold" href={menuPdf("dinner")} target="_blank" rel="noopener">
              {h.intro.button} <Arrow />
            </a>
            <ul className="facts">
              {h.intro.facts.map((f, i) => (
                <li key={i}>
                  <b>{f.number}</b>
                  <span>{f.text}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* 4. An evening at Cielo: scroll story */}
      <section className="sec bg-2">
        <div className="wrap">
          <Head {...h.moods} />
          <Stepper
            steps={h.moods.steps.map((st) => ({
              kicker: st.kicker,
              title: st.title,
              text: st.text,
              img: <Pic img={st.photo} />,
              cta: st.link && st.linkLabel ? { label: st.linkLabel, href: linkHref(st.link, s.menus) } : undefined,
            }))}
          />
        </div>
      </section>

      {/* 5. Signature dishes */}
      <section className="sec">
        <div className="wrap">
          <div className="split-head">
            <Head label={h.dinner.label} title={h.dinner.title} em={h.dinner.em} />
            <Reveal delay={100}>
              <p className="lede">{h.dinner.text}</p>
              <a className="tlink" href={menuPdf("dinner")} target="_blank" rel="noopener">
                {h.dinner.linkLabel} <Arrow />
              </a>
            </Reveal>
          </div>
          <Stack items={h.dinner.dishes.map((d) => ({ photo: d.photo, title: d.name, kicker: d.tag, text: d.text }))} />
        </div>
      </section>

      {/* Films from the room */}
      <section className="sec bg-2 films-sec">
        <div className="wrap">
          <Head {...h.films} />
        </div>
        <div className="films" tabIndex={0} role="group" aria-label={`${h.films.title} ${h.films.em}`}>
          {h.films.clips.map((c, i) => (
            <figure key={i} className="film">
              <Film {...film(c.film)} />
              {c.caption && <figcaption>{c.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </section>

      {/* 6. Cocktail chapters: flip cards */}
      <section className="sec bg-wine">
        <div className="wrap">
          <Head center {...h.cocktails} />
          <div className="cards">
            {s.cocktailChapters.map((c, i) => (
              <Reveal key={i} delay={i * 90}>
                <FlipCard
                  label={c.name}
                  front={
                    <>
                      <Pic img={c.photo} sizes="(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 25vw" />
                      <span className="flip-n">{String(i + 1).padStart(2, "0")}</span>
                      <div className="flip-cap">
                        <small>{c.mood}</small>
                        <h3>{c.name}</h3>
                        <p>{c.text}</p>
                      </div>
                    </>
                  }
                  back={
                    <>
                      <h3>{c.name}</h3>
                      <ul>
                        {c.drinks.map((d, j) => (
                          <li key={j}>
                            <b>{d.name}</b>
                            {d.text}
                          </li>
                        ))}
                      </ul>
                      <a className="tlink" href={menuPdf("cocktails")} target="_blank" rel="noopener">
                        {h.cocktails.linkLabel} <Arrow />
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

      {/* The venue, space by space */}
      <section className="sec">
        <div className="wrap">
          <Head center {...h.venue} />
          <div className="spaces">
            {h.venue.spaces.map((x, i) => (
              <Reveal key={i} delay={i * 80} className="space">
                <Pic img={x.photo} sizes="(max-width: 620px) 50vw, 25vw" />
                <h3>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {x.name}
                </h3>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Private events */}
      <section className="band">
        <Pic img={h.events.photo} sizes="100vw" />
        <Reveal className="wrap band-in">
          <Eyebrow>{h.events.label}</Eyebrow>
          <h2 className="title">
            {h.events.title} <em>{h.events.em}</em>
          </h2>
          <p className="lede">{h.events.text}</p>
          <ul className="chips">
            {s.eventTypes.map((e, i) => (
              <li key={i}>{e.name}</li>
            ))}
          </ul>
          <div className="btns">
            <Link className="btn btn-gold" href="/new/events/">
              {h.events.button} <Arrow />
            </Link>
            <a className="btn btn-line" href={`mailto:${b.eventsEmail}`}>
              {b.eventsEmail}
            </a>
          </div>
        </Reveal>
      </section>

      {/* 8. Reviews */}
      <section className="sec bg-2">
        <div className="wrap">
          <ReviewsHead />
          <Reviews appId={b.reviewsWidgetId} />
        </div>
      </section>

      {/* 9. Visit */}
      <section className="sec">
        <div className="wrap visit">
          <Reveal>
            <Head label={h.visit.label} title={h.visit.title} em={h.visit.em} text={h.visit.text} />
            <ul className="visit-list">
              <li>
                <small>{h.visit.addressLabel}</small>
                <a href={b.mapsUrl} target="_blank" rel="noopener">
                  {b.street}, {b.city}
                </a>
              </li>
              <li>
                <small>{h.visit.phoneLabel}</small>
                <a href={telHref(b.phone)}>{b.phone}</a>
              </li>
              <li>
                <small>{h.visit.reserveLabel}</small>
                <a href={b.reserveUrl} target="_blank" rel="noopener">
                  {h.visit.reserveText}
                </a>
              </li>
              <li>
                <small>{h.visit.eventsLabel}</small>
                <a href={`mailto:${b.eventsEmail}`}>{b.eventsEmail}</a>
              </li>
            </ul>
          </Reveal>
          <Reveal className="map" delay={120}>
            <iframe src={b.mapEmbed} title={`Map showing ${b.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </Reveal>
        </div>
      </section>

      {/* 10. Questions */}
      <section className="sec bg-cream">
        <div className="wrap">
          <Head center {...h.questions} />
          <Faq items={s.questions} />
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(s.questions)).replace(/</g, "\\u003c") }} />
      </section>

      <Closing />
    </>
  );
}
