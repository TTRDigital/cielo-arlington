import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Arrow, Reveal } from "./client";
import type { Img } from "../_content";
import { getContent } from "../_data";
import { picture, telHref } from "../_media";

/** A photo slot: the built-in file, or the editor's upload from the CMS. */
export function Pic({ img, sizes = "(max-width: 800px) 100vw, 50vw", eager = false, className = "" }: { img?: Img; sizes?: string; eager?: boolean; className?: string }) {
  const p = picture(img);
  if (!p) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={p.src} srcSet={p.srcSet} sizes={sizes} width={p.width} height={p.height} alt={p.alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return children ? <span className="eyebrow">{children}</span> : null;
}

type Heading = { label?: string; title: string; em?: string; after?: string; text?: string };

/** Section heading: small label, serif title with one emphasised phrase, optional intro. */
export function Head({ label, title, em, after, text, center = false }: Heading & { center?: boolean }) {
  return (
    <Reveal className={`head ${center ? "head-c" : ""}`}>
      <Eyebrow>{label}</Eyebrow>
      <h2 className="title">
        {title} {em && <em>{em}</em>} {after}
      </h2>
      {text && <p className="lede">{text}</p>}
    </Reveal>
  );
}

export async function ReserveButton({ children, className = "btn btn-gold" }: { children?: ReactNode; className?: string }) {
  const { newShared: s } = await getContent();
  return (
    <a className={className} href={s.business.reserveUrl} target="_blank" rel="noopener">
      {children || s.labels.reserve} <Arrow />
    </a>
  );
}

export function PageHero({ label, title, em, after, text, photo, children }: Heading & { photo: Img; children?: ReactNode }) {
  return (
    <section className="ph">
      <Pic img={photo} sizes="100vw" eager className="ph-bg" />
      <div className="ph-shade" />
      <div className="wrap ph-in">
        <Eyebrow>{label}</Eyebrow>
        <h1 className="display">
          {title} {em && <em>{em}</em>} {after}
        </h1>
        {text && <p className="lede">{text}</p>}
        {children && <div className="btns">{children}</div>}
      </div>
    </section>
  );
}

export function Marquee({ words }: { words: string[] }) {
  const row = (
    <div className="mq-row" aria-hidden="true">
      {words.map((w, i) => (
        <span key={i}>
          {w}
          <i>✦</i>
        </span>
      ))}
    </div>
  );
  return (
    <div className="mq">
      <p className="sr">{words.join(", ")}</p>
      <div className="mq-track">
        {row}
        {row}
      </div>
    </div>
  );
}

/** Closing band on every page. */
export async function Closing() {
  const { newShared: s } = await getContent();
  const c = s.closing;
  return (
    <section className="closing">
      <div className="glow glow-rose" />
      <div className="glow glow-gold" />
      <Reveal className="wrap closing-in">
        <Eyebrow>{c.label}</Eyebrow>
        <h2 className="display">
          {c.title} <em>{c.em}</em> {c.after}
        </h2>
        <p className="lede">{c.text}</p>
        <div className="btns">
          <ReserveButton />
          <Link className="btn btn-line" href="/new/events/">
            {c.eventsButton}
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

/** Google reviews block (the same widget as the current site). */
export async function ReviewsHead() {
  const { newShared: s } = await getContent();
  return <Head center {...s.reviews} />;
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((f, i) => (
        <details key={i} open={i === 0}>
          <summary>
            <span>{String(i + 1).padStart(2, "0")}</span>
            {f.q}
            <b aria-hidden="true" />
          </summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function faqSchema(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export async function Footer() {
  const { newShared: s } = await getContent();
  const { business: b, footer: f, navigation: n } = s;
  return (
    <footer className="ft">
      <div className="wrap ft-in">
        <div className="ft-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/wp-content/uploads/2026/06/ceilo-logo.svg" alt={b.name} width={150} height={60} loading="lazy" />
          <p>{f.tagline}</p>
        </div>
        <div>
          <h3>{f.visitTitle}</h3>
          <a href={b.mapsUrl} target="_blank" rel="noopener">
            {b.street}
            <br />
            {b.city}
          </a>
          <a href={telHref(b.phone)}>{b.phone}</a>
        </div>
        <div>
          <h3>{f.exploreTitle}</h3>
          <Link href="/new/menu/">{n.menus}</Link>
          <Link href="/new/about-us/">{n.about}</Link>
          <Link href="/new/gallery/">{n.gallery}</Link>
          <Link href="/new/contact-us/">{n.contact}</Link>
        </div>
        <div>
          <h3>{f.bookTitle}</h3>
          <a href={b.reserveUrl} target="_blank" rel="noopener">
            {f.reservations}
          </a>
          <Link href="/new/events/">{f.privateEvents}</Link>
          <a href={`mailto:${b.eventsEmail}`}>{b.eventsEmail}</a>
          <a href={b.instagram} target="_blank" rel="noopener">
            {f.instagram}
          </a>
        </div>
      </div>
      <div className="wrap ft-base">
        <span>
          © {new Date().getFullYear()} {f.copyright}
        </span>
        <span>{f.place}</span>
      </div>
    </footer>
  );
}

export type StackItem = { photo: Img; title: string; kicker?: string; text?: string; points?: string[]; pairs?: { name: string; text: string }[]; cta?: { label: string; href: string; newTab?: boolean } };

/**
 * Stacking cards: each card pins near the top of the screen and the next one slides up over it,
 * a little lower each time so the earlier titles stay visible as tabs.
 */
export function Stack({ items }: { items: StackItem[] }) {
  return (
    <ol className="stack">
      {items.map((it, i) => (
        <li key={i} className="stack-item" style={{ "--i": i } as CSSProperties}>
          <article className="stack-card">
            <Pic img={it.photo} sizes="(max-width: 1300px) 100vw, 1240px" />
            <div className="stack-shade" aria-hidden="true" />
            <div className="stack-head">
              <span className="stack-n">
                {String(i + 1).padStart(2, "0")} <i>/ {String(items.length).padStart(2, "0")}</i>
              </span>
              <h3>{it.title}</h3>
            </div>
            <div className="glass stack-glass">
              {it.kicker && <small>{it.kicker}</small>}
              {it.text && <p>{it.text}</p>}
              {it.points && it.points.length > 0 && (
                <ul>
                  {it.points.map((p, j) => (
                    <li key={j}>{p}</li>
                  ))}
                </ul>
              )}
              {it.pairs && it.pairs.length > 0 && (
                <ul className="stack-pairs">
                  {it.pairs.map((p, j) => (
                    <li key={j}>
                      <b>{p.name}</b>
                      <span>{p.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              {it.cta && (
                <a className="tlink" href={it.cta.href} {...(it.cta.newTab ? { target: "_blank", rel: "noopener" } : {})}>
                  {it.cta.label} <Arrow />
                </a>
              )}
            </div>
          </article>
        </li>
      ))}
    </ol>
  );
}
