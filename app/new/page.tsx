import Link from "next/link";
import { Arrow, Film, FlipCard, Reveal, Reviews, Stepper } from "./_components/client";
import { Closing, Eyebrow, Faq, Head, Marquee, Pic, ReserveButton, faqSchema } from "./_components/ui";
import { chapters, dishes, eventTypes, eventsCopy, faqs, menus, site } from "./_content";

export const metadata = { title: { absolute: "Cielo Supper Club | Dining, Cocktails & Nightlife in Arlington, VA" } };

export default function Home() {
  const dinner = menus[0];
  return (
    <>
      {/* 1. Hero */}
      <section className="hero">
        <Pic name="hero-dining" alt="Cielo dining room beneath the cloud video wall" sizes="100vw" eager className="hero-bg" />
        <div className="hero-shade" />
        <div className="wrap hero-in">
          <div className="hero-copy">
            <Eyebrow>Supper club · Clarendon, Arlington</Eyebrow>
            <h1 className="display">
              <span>Divine Dining.</span>
              <span>
                Wicked <em>Indulgence.</em>
              </span>
            </h1>
            <p className="lede">A curated experience for the sophisticated and the bold. Join us for brunch, dinner, cocktails, and DJs.</p>
            <div className="btns">
              <ReserveButton />
              <Link className="btn btn-line" href="/new/menu/">
                View the menus
              </Link>
            </div>
          </div>
          <div className="reel">
            <Film src="/new/video/dinner.mp4" poster="/new/video/dinner.jpg" />
            <span className="reel-tag">Tonight at Cielo</span>
          </div>
        </div>
        <div className="hero-strip">
          <ul className="wrap">
            <li>
              <small>Find us</small>
              <a href={site.mapsUrl} target="_blank" rel="noopener">
                {site.street}, Arlington
              </a>
            </li>
            <li>
              <small>Call</small>
              <a href={site.phoneHref}>{site.phone}</a>
            </li>
            <li>
              <small>Reservations</small>
              <a href={site.reserveUrl} target="_blank" rel="noopener">
                Book on OpenTable
              </a>
            </li>
            <li>
              <small>Private events</small>
              <Link href="/new/events/">Plan your evening</Link>
            </li>
          </ul>
        </div>
      </section>

      {/* 2. Marquee */}
      <Marquee words={["Brunch", "Dinner", "Cocktails", "DJs", "Private Events", "Late Night"]} />

      {/* 3. Introduction */}
      <section className="sec">
        <div className="wrap intro">
          <Reveal className="frame">
            <Film src="/new/video/brunch.mp4" poster="/new/video/brunch.jpg" />
          </Reveal>
          <Reveal className="intro-copy" delay={120}>
            <Eyebrow>Our kitchen</Eyebrow>
            <h2 className="title">
              Flavors Worth <em>Sinning For</em>
            </h2>
            <p className="lede">Our menu is a fusion of American and Spanish flavors. A little heavenly, a little sinful—every bite tells both stories.</p>
            <p className="lede">Our menu celebrates the flavors of Latin America through bold ingredients, modern techniques, and dishes designed to be shared. Every plate is crafted to bring people together and leave a lasting impression.</p>
            <a className="btn btn-gold" href={dinner.pdf} target="_blank" rel="noopener">
              Our menu <Arrow />
            </a>
            <ul className="facts">
              <li>
                <b>5</b>
                <span>Menus, brunch to late night</span>
              </li>
              <li>
                <b>60</b>
                <span>Days dry-aged steaks</span>
              </li>
              <li>
                <b>4</b>
                <span>Cocktail chapters</span>
              </li>
            </ul>
          </Reveal>
        </div>
      </section>

      {/* 4. An evening at Cielo: scroll story */}
      <section className="sec bg-2">
        <div className="wrap">
          <Head label="From first light to last call" title="One room," em="four moods" text="Cielo changes as the day goes on. Scroll through it." />
          <Stepper
            steps={[
              { kicker: "Late morning", title: "Brunch", text: "Short Rib Benedict, Sweet Potato Chicken & Waffle and mimosas three ways: Heaven, Purgatory or Hell.", img: <Pic name="eve-brunch" alt="French toast and a mimosa at brunch" />, cta: { label: "Brunch menu", href: menus[2].pdf } },
              { kicker: "Dinner for the saints", title: "Dinner", text: "Our menu celebrates the flavors of Latin America through bold ingredients, modern techniques, and dishes designed to be shared.", img: <Pic name="eve-dinner" alt="Whole grilled branzino on a white plate" />, cta: { label: "Dinner menu", href: dinner.pdf } },
              { kicker: "Cocktails for the naughty", title: "Cocktails", text: "Each cocktail is thoughtfully composed—measured, balanced, and grounded in quality. There’s no excess here—just the quiet temptation of something made well, and made to be remembered.", img: <Pic name="eve-cocktails" alt="Martini with olives and a sidecar on ice" />, cta: { label: "Cocktail menu", href: menus[1].pdf } },
              { kicker: "By night", title: "Nightlife", text: "By night, Cielo transforms. High-resolution LED walls and an elite sound system create a captivating backdrop for music, cocktails, and connection.", img: <Pic name="eve-night" alt="DJ silhouetted against the video wall" />, cta: { label: "About Cielo", href: "/new/about-us/" } },
            ]}
          />
        </div>
      </section>

      {/* 5. Signature dishes */}
      <section className="sec">
        <div className="wrap">
          <div className="split-head">
            <Head label="From the dinner menu" title="Dinner for" em="the saints" />
            <Reveal delay={100}>
              <p className="lede">Four plates guests ask for by name, described the way the menu describes them.</p>
              <a className="tlink" href={dinner.pdf} target="_blank" rel="noopener">
                See the full dinner menu <Arrow />
              </a>
            </Reveal>
          </div>
          <div className="dishes">
            {dishes.map((d) => (
              <Reveal key={d.name} className="dish">
                <Pic name={d.img} alt={d.alt} sizes="(max-width: 1300px) 100vw, 1240px" />
                <div className="dish-in">
                  <h3>{d.name}</h3>
                  <div className="glass">
                    <small>{d.tag}</small>
                    <p>{d.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Cocktail chapters: flip cards */}
      <section className="sec bg-wine">
        <div className="wrap">
          <Head center label="The cocktail list" title="Cocktails for" em="the naughty" text="The list is written in four chapters. Turn a card over to see what is poured in each." />
          <div className="cards">
            {chapters.map((c, i) => (
              <Reveal key={c.name} delay={i * 90}>
                <FlipCard
                  label={c.name}
                  front={
                    <>
                      <Pic name={c.img} alt={c.alt} sizes="(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 25vw" />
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
                        {c.drinks.map(([n, t]) => (
                          <li key={n}>
                            <b>{n}</b>
                            {t}
                          </li>
                        ))}
                      </ul>
                      <a className="tlink" href={menus[1].pdf} target="_blank" rel="noopener">
                        Full list <Arrow />
                      </a>
                    </>
                  }
                />
              </Reveal>
            ))}
          </div>
          <p className="hint">Hover or tap a card to turn it over</p>
        </div>
      </section>

      {/* 7. Private events */}
      <section className="band">
        <Pic name="events-lounge" alt="Lounge with a round tufted sofa and cocktail tables" sizes="100vw" />
        <Reveal className="wrap band-in">
          <Eyebrow>Private events</Eyebrow>
          <h2 className="title">
            More than <em>gatherings</em>
          </h2>
          <p className="lede">{eventsCopy}</p>
          <ul className="chips">
            {eventTypes.map((e) => (
              <li key={e.name}>{e.name}</li>
            ))}
          </ul>
          <div className="btns">
            <Link className="btn btn-gold" href="/new/events/">
              Plan your event <Arrow />
            </Link>
            <a className="btn btn-line" href={`mailto:${site.eventsEmail}`}>
              {site.eventsEmail}
            </a>
          </div>
        </Reveal>
      </section>

      {/* 8. Reviews */}
      <section className="sec bg-2">
        <div className="wrap">
          <Head center label="Google reviews" title="See why Arlington" em="loves Cielo" />
          <Reviews appId={site.reviewsApp} />
        </div>
      </section>

      {/* 9. Visit */}
      <section className="sec">
        <div className="wrap visit">
          <Reveal>
            <Head label="Visit" title="In the heart of" em="Clarendon" text="Just steps from the Clarendon Metro." />
            <ul className="visit-list">
              <li>
                <small>Address</small>
                <a href={site.mapsUrl} target="_blank" rel="noopener">
                  {site.street}, {site.city}
                </a>
              </li>
              <li>
                <small>Phone</small>
                <a href={site.phoneHref}>{site.phone}</a>
              </li>
              <li>
                <small>Reservations</small>
                <a href={site.reserveUrl} target="_blank" rel="noopener">
                  OpenTable
                </a>
              </li>
              <li>
                <small>Events</small>
                <a href={`mailto:${site.eventsEmail}`}>{site.eventsEmail}</a>
              </li>
            </ul>
          </Reveal>
          <Reveal className="map" delay={120}>
            <iframe src={site.mapEmbed} title="Map showing Cielo Supper Club" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </Reveal>
        </div>
      </section>

      {/* 10. Questions */}
      <section className="sec bg-cream">
        <div className="wrap">
          <Head center label="Good to know" title="Before you" em="arrive" />
          <Faq items={faqs} />
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(faqs)) }} />
      </section>

      <Closing />
    </>
  );
}
