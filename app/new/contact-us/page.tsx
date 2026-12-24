import { Arrow, ContactForm, Reveal } from "../_components/client";
import { Closing, Faq, Head, PageHero } from "../_components/ui";
import { faqs, site } from "../_content";

export const metadata = { title: "Contact Us", description: "Call, write or visit Cielo Supper Club at 1137 N Highland St, Arlington, VA 22201." };

export default function Contact() {
  return (
    <>
      <PageHero label="Contact" title="Get in touch" em="with us" img="contact-hero" alt="Bar at Cielo with velvet stools and pendant lights" />
      <section className="sec">
        <div className="wrap contact">
          <Reveal className="info-cards">
            <a className="info" href={site.phoneHref}>
              <small>Phone</small>
              <b>{site.phone}</b>
              <span>Tap to call</span>
            </a>
            <a className="info" href={site.mapsUrl} target="_blank" rel="noopener">
              <small>Address</small>
              <b>
                {site.street}, {site.city}
              </b>
              <span>Steps from the Clarendon Metro. Open in Maps</span>
            </a>
            <a className="info" href={site.reserveUrl} target="_blank" rel="noopener">
              <small>Reservations</small>
              <b>Book on OpenTable</b>
              <span>Choose a date, time and party size</span>
            </a>
            <a className="info" href={`mailto:${site.eventsEmail}`}>
              <small>Private events & large bookings</small>
              <b>{site.eventsEmail}</b>
              <span>For private events or large bookings, please contact us here</span>
            </a>
            <a className="info" href={site.instagram} target="_blank" rel="noopener">
              <small>Instagram</small>
              <b>@cielosupperclub</b>
              <span>See what is happening this week</span>
            </a>
          </Reveal>
          <Reveal className="form-card" delay={120}>
            <h2>Write full details about your question</h2>
            <ContactForm />
          </Reveal>
        </div>
      </section>
      <section className="sec-tight bg-2">
        <div className="wrap">
          <div className="map">
            <iframe src={site.mapEmbed} title="Map showing Cielo Supper Club" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
          <p className="note">
            <a className="tlink" href={site.mapsUrl} target="_blank" rel="noopener">
              Get directions <Arrow />
            </a>
          </p>
        </div>
      </section>
      <section className="sec bg-cream">
        <div className="wrap">
          <Head center label="Good to know" title="Common" em="questions" />
          <Faq items={faqs} />
        </div>
      </section>
      <Closing />
    </>
  );
}
