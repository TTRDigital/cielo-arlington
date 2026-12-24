import { Arrow, FlipCard, Reveal } from "../_components/client";
import { Closing, Eyebrow, Head, PageHero, Pic } from "../_components/ui";
import { eventTypes, eventsCopy, site } from "../_content";

export const metadata = { title: "Private Events", description: "Host an intimate dinner, milestone celebration, social affair or corporate event at Cielo Supper Club in Arlington, VA." };

const included = [
  ["01", "Chef-curated menus", "Inspired by the flavors of Latin America."],
  ["02", "Handcrafted cocktails", "Composed by our bar team for your guests."],
  ["03", "Live entertainment", "Music and atmosphere set for your evening."],
  ["04", "Personalized service", "Attentive hospitality from arrival to last call."],
];

export default function Events() {
  return (
    <>
      <PageHero label="Private events" title="Immersive experiences," em="unforgettable moments" img="events-hero" alt="Staircase and neon angel wings at the Cielo entrance">
        <a className="btn btn-gold" href="#request">
          Request your date <Arrow />
        </a>
        <a className="btn btn-line" href={`mailto:${site.eventsEmail}`}>
          {site.eventsEmail}
        </a>
      </PageHero>

      <section className="sec">
        <div className="wrap two">
          <Reveal className="prose">
            <Eyebrow>Hosting at Cielo</Eyebrow>
            <p className="big">{eventsCopy.split(". ")[0]}.</p>
          </Reveal>
          <Reveal className="prose" delay={120}>
            <p>{eventsCopy.split(". ").slice(1).join(". ")}</p>
            <p>From chef-curated menus inspired by the flavors of Latin America to handcrafted cocktails, live entertainment, and attentive, personalized service, every detail is thoughtfully designed to create an experience that is both sophisticated and unforgettable.</p>
          </Reveal>
        </div>
      </section>

      <section className="sec bg-wine">
        <div className="wrap">
          <Head center label="What we host" title="Four ways to" em="gather" text="Turn a card over, then send us your date." />
          <div className="cards">
            {eventTypes.map((e, i) => (
              <Reveal key={e.name} delay={i * 90}>
                <FlipCard
                  label={e.name}
                  front={
                    <>
                      <Pic name={e.img} alt={e.alt} sizes="(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 25vw" />
                      <span className="flip-n">{String(i + 1).padStart(2, "0")}</span>
                      <div className="flip-cap">
                        <h3>{e.name}</h3>
                      </div>
                    </>
                  }
                  back={
                    <>
                      <h3>{e.name}</h3>
                      <p>{e.text}</p>
                      <a className="tlink" href="#request">
                        Request this <Arrow />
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
          <Head label="Every event" title="Thoughtfully" em="designed" />
          <div className="menu-list">
            {included.map(([n, t, d]) => (
              <Reveal key={n} className="menu-row">
                <span>{n}</span>
                <div>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" id="request">
        <div className="wrap">
          <Head center label="Event request" title="Tell us about" em="your event" text="Send the form and our events team will reply with options." />
          <div className="embed">
            <iframe src={site.tripleseat} title="Private event request form" loading="lazy" />
          </div>
          <div className="callout" style={{ marginTop: 28 }}>
            <div>
              <h2>Private Events & Large Bookings</h2>
              <p>
                For private events or large bookings, please contact us at{" "}
                <a className="mail" href={`mailto:${site.eventsEmail}`}>
                  {site.eventsEmail}
                </a>
              </p>
            </div>
            <a className="btn btn-gold" href={`mailto:${site.eventsEmail}`}>
              Email us <Arrow />
            </a>
          </div>
        </div>
      </section>
      <Closing />
    </>
  );
}
