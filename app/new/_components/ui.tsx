import Link from "next/link";
import type { ReactNode } from "react";
import { Arrow, Reveal } from "./client";
import { site } from "../_content";

/** A photo built by scripts/new-assets.mjs: <name>-s.webp (half size) and <name>-l.webp. */
export function Pic({ name, alt, sizes = "(max-width: 800px) 100vw, 50vw", eager = false, className = "" }: { name: string; alt: string; sizes?: string; eager?: boolean; className?: string }) {
  const dims: Record<string, [number, number]> = { hero: [2000, 1125], dish: [1600, 1000], mural: [1600, 1067] };
  const kind = /hero|lounge/.test(name) ? "hero" : name.startsWith("dish") ? "dish" : name.includes("mural") ? "mural" : "";
  const [w, h] = dims[kind] || [900, 1125];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={`/new/img/${name}-l.webp`}
      srcSet={`/new/img/${name}-s.webp ${Math.round(w / 2)}w, /new/img/${name}-l.webp ${w}w`}
      sizes={sizes}
      width={w}
      height={h}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
    />
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="eyebrow">{children}</span>;
}

/** Section heading: small label, serif title with one emphasised phrase, optional intro. */
export function Head({ label, title, em, after, text, center = false, h = "h2" }: { label?: string; title: string; em?: string; after?: string; text?: string; center?: boolean; h?: "h1" | "h2" }) {
  const H = h;
  return (
    <Reveal className={`head ${center ? "head-c" : ""}`}>
      {label && <Eyebrow>{label}</Eyebrow>}
      <H className="title">
        {title} {em && <em>{em}</em>} {after}
      </H>
      {text && <p className="lede">{text}</p>}
    </Reveal>
  );
}

export function ReserveButton({ children = "Reserve a table", className = "btn btn-gold" }: { children?: ReactNode; className?: string }) {
  return (
    <a className={className} href={site.reserveUrl} target="_blank" rel="noopener">
      {children} <Arrow />
    </a>
  );
}

export function PageHero({ label, title, em, after, text, img, alt, children }: { label: string; title: string; em?: string; after?: string; text?: string; img: string; alt: string; children?: ReactNode }) {
  return (
    <section className="ph">
      <Pic name={img} alt={alt} sizes="100vw" eager className="ph-bg" />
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
      {words.map((w) => (
        <span key={w}>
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

/** Closing band on every page. Client copy: "Heavenly Feast. Sinful Luxury." */
export function Closing() {
  return (
    <section className="closing">
      <div className="glow glow-rose" />
      <div className="glow glow-gold" />
      <Reveal className="wrap closing-in">
        <Eyebrow>Leave your halo at the door</Eyebrow>
        <h2 className="display">
          Heavenly <em>Feast.</em> Sinful Luxury.
        </h2>
        <p className="lede">A curated experience for the sophisticated and the bold. Join us for brunch, dinner, cocktails, and DJs.</p>
        <div className="btns">
          <ReserveButton />
          <Link className="btn btn-line" href="/new/events/">
            Plan a private event
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((f, i) => (
        <details key={f.q} open={i === 0}>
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

export function Footer() {
  return (
    <footer className="ft">
      <div className="wrap ft-in">
        <div className="ft-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/wp-content/uploads/2026/06/ceilo-logo.svg" alt="Cielo Supper Club" width={150} height={60} loading="lazy" />
          <p>Divine dining. Wicked indulgence.</p>
        </div>
        <div>
          <h3>Visit</h3>
          <a href={site.mapsUrl} target="_blank" rel="noopener">
            {site.street}
            <br />
            {site.city}
          </a>
          <a href={site.phoneHref}>{site.phone}</a>
        </div>
        <div>
          <h3>Explore</h3>
          <Link href="/new/menu/">Menus</Link>
          <Link href="/new/about-us/">About</Link>
          <Link href="/new/gallery/">Gallery</Link>
          <Link href="/new/contact-us/">Contact</Link>
        </div>
        <div>
          <h3>Book</h3>
          <a href={site.reserveUrl} target="_blank" rel="noopener">
            Reservations
          </a>
          <Link href="/new/events/">Private events</Link>
          <a href={`mailto:${site.eventsEmail}`}>{site.eventsEmail}</a>
          <a href={site.instagram} target="_blank" rel="noopener">
            Instagram
          </a>
        </div>
      </div>
      <div className="wrap ft-base">
        <span>© {new Date().getFullYear()} Cielo Limited. All rights reserved.</span>
        <span>Arlington, Virginia</span>
      </div>
    </footer>
  );
}
