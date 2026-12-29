import { Arrow, ContactForm, Reveal } from "../_components/client";
import { Closing, Faq, Head, PageHero } from "../_components/ui";
import { getContent } from "../_data";
import { telHref } from "../_media";
import { NewJsonLd, newMetadata } from "../_seo";

export async function generateMetadata() {
  return newMetadata("/new/contact-us/", (await getContent()).newContact.seo);
}

export default async function Contact() {
  const { newContact: c, newShared: s } = await getContent();
  const b = s.business;
  const k = c.cards;
  const { title: formTitle, ...words } = c.form;
  return (
    <>
      <NewJsonLd path="/new/contact-us/" />
      <PageHero {...c.hero} />
      <section className="sec">
        <div className="wrap contact">
          <Reveal className="info-cards">
            <a className="info" href={telHref(b.phone)}>
              <small>{k.phoneLabel}</small>
              <b>{b.phone}</b>
              <span>{k.phoneNote}</span>
            </a>
            <a className="info" href={b.mapsUrl} target="_blank" rel="noopener">
              <small>{k.addressLabel}</small>
              <b>
                {b.street}, {b.city}
              </b>
              <span>{k.addressNote}</span>
            </a>
            <a className="info" href={b.reserveUrl} target="_blank" rel="noopener">
              <small>{k.reserveLabel}</small>
              <b>{k.reserveText}</b>
              <span>{k.reserveNote}</span>
            </a>
            <a className="info" href={`mailto:${b.eventsEmail}`}>
              <small>{k.eventsLabel}</small>
              <b>{b.eventsEmail}</b>
              <span>{k.eventsNote}</span>
            </a>
            <a className="info" href={b.instagram} target="_blank" rel="noopener">
              <small>{k.instagramLabel}</small>
              <b>{b.instagramHandle}</b>
              <span>{k.instagramNote}</span>
            </a>
          </Reveal>
          <Reveal className="form-card" delay={120}>
            <h2>{formTitle}</h2>
            <ContactForm t={words} />
          </Reveal>
        </div>
      </section>
      <section className="sec-tight bg-2">
        <div className="wrap">
          <div className="map">
            <iframe src={b.mapEmbed} title={`Map showing ${b.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
          <p className="note">
            <a className="tlink" href={b.mapsUrl} target="_blank" rel="noopener">
              {c.directions} <Arrow />
            </a>
          </p>
        </div>
      </section>
      <section className="sec bg-cream">
        <div className="wrap">
          <Head center {...c.questions} />
          <Faq items={s.questions} />
        </div>
      </section>
      <Closing />
    </>
  );
}
