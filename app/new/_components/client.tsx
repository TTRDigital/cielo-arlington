"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HELD, LATE, LATE_MS, NO_SCRIPT, TOKEN_RENEW_MS } from "@/lib/site/form-guard-html";
import { EARLY_PRESS_SCRIPT, FORM_READY, ripeToken } from "../_early-press";

/** Fades content up when it enters the screen. Content stays visible without JavaScript. */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "li" | "section" }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.add("rv-ready");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (el.classList.add("rv-in"), io.disconnect())),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const T = Tag as any;
  return (
    <T ref={ref} className={`rv ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </T>
  );
}

export type NavItem = { label: string; href: string };

export function Header({ nav, name, reserveUrl, phone, phoneHref, labels }: { nav: NavItem[]; name: string; reserveUrl: string; phone: string; phoneHref: string; labels: { reserve: string; reserveShort: string; call: string } }) {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("nav-open", open);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  const same = (href: string) => path?.replace(/\/$/, "") === href.replace(/\/$/, "");
  return (
    <header className={`hd ${solid || open ? "hd-solid" : ""}`}>
      <div className="hd-in">
        <Link href="/new/" className="hd-logo" aria-label={`${name}, home`} onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/new/logo.svg" alt={name} width={156} height={58} />
        </Link>
        <nav className="hd-nav" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={same(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hd-cta">
          <a className="hd-phone" href={phoneHref}>
            {phone}
          </a>
          <a className="btn btn-gold btn-sm" href={reserveUrl} target="_blank" rel="noopener">
            {labels.reserveShort}
          </a>
          <button className="hd-burger" aria-expanded={open} aria-controls="mnav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
            <span />
            <span />
          </button>
        </div>
      </div>
      <div id="mnav" className="mnav" hidden={!open}>
        <nav aria-label="Mobile">
          {nav.map((n, i) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} style={{ animationDelay: `${60 + i * 50}ms` }} aria-current={same(n.href) ? "page" : undefined}>
              <span className="mnav-n">{String(i + 1).padStart(2, "0")}</span>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mnav-foot">
          <a className="btn btn-gold" href={reserveUrl} target="_blank" rel="noopener">
            {labels.reserve}
          </a>
          <a className="btn btn-line" href={phoneHref}>
            {labels.call} {phone}
          </a>
        </div>
      </div>
    </header>
  );
}

/** A card that turns over: hover on a mouse, tap or Enter/Space otherwise. */
export function FlipCard({ front, back, label, className = "" }: { front: ReactNode; back: ReactNode; label: string; className?: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className={`flip ${on ? "is-on" : ""} ${className}`} onMouseLeave={() => setOn(false)}>
      <div className="flip-in">
        <div className="flip-f" aria-hidden={on}>
          {front}
          <button type="button" className="flip-btn" aria-expanded={on} aria-label={`${label}: show details`} onClick={() => setOn(true)}>
            <span>Turn over</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.500M4 20v-4.5h4.5" />
            </svg>
          </button>
        </div>
        <div className="flip-b" aria-hidden={!on}>
          {back}
          <button type="button" className="flip-x" aria-label={`${label}: back to front`} onClick={() => setOn(false)} tabIndex={on ? 0 : -1}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

export type Step = { kicker: string; title: string; text: string; img: ReactNode; cta?: { label: string; href: string } };

/** Scroll story: the picture stays in place while the steps scroll past and light up in turn. */
export function Stepper({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <div className="stp">
      <div className="stp-vis" aria-hidden="true">
        <div className="stp-frame">
          {steps.map((s, i) => (
            <div key={s.title} className={`stp-img ${i === active ? "on" : ""}`}>
              {s.img}
            </div>
          ))}
          <div className="stp-bar">
            <span className="stp-count">
              {String(active + 1).padStart(2, "0")} <i>/ {String(steps.length).padStart(2, "0")}</i>
            </span>
            <span className="stp-ticks">
              {steps.map((s, i) => (
                <b key={s.title} className={i <= active ? "on" : ""} />
              ))}
            </span>
          </div>
        </div>
      </div>
      <ol className="stp-list">
        {steps.map((s, i) => (
          <li
            key={s.title}
            data-i={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={i === active ? "on" : ""}
          >
            <div className="stp-mob">{s.img}</div>
            <span className="eyebrow">{s.kicker}</span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            {s.cta && (
              <a className="tlink" href={s.cta.href} {...(/^https?:|\.pdf$/.test(s.cta.href) ? { target: "_blank", rel: "noopener" } : {})}>
                {s.cta.label} <Arrow />
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Arrow() {
  return (
    <svg className="arr" width="18" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M0 5h20M16 1l4 4-4 4" />
    </svg>
  );
}

export type Shot = { src: string; full: string; alt: string; tag: string; w: number; h: number };

/** Photo wall with filters and a full-screen viewer (arrow keys, Escape, swipe via buttons). */
const PAGE = 16;

export function GalleryWall({ shots, tags }: { shots: Shot[]; tags: string[] }) {
  const [tag, setTag] = useState("All");
  const [at, setAt] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const all = tag === "All" ? shots : shots.filter((s) => s.tag === tag);
  const list = all.slice(0, shown);
  useEffect(() => {
    if (at === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAt(null);
      if (e.key === "ArrowRight") setAt((a) => (a === null ? a : (a + 1) % list.length));
      if (e.key === "ArrowLeft") setAt((a) => (a === null ? a : (a - 1 + list.length) % list.length));
    };
    window.addEventListener("keydown", key);
    document.documentElement.classList.add("lb-open");
    return () => {
      window.removeEventListener("keydown", key);
      document.documentElement.classList.remove("lb-open");
    };
  }, [at, list.length]);
  return (
    <>
      <div className="gf" role="group" aria-label="Filter photos">
        {["All", ...tags].map((t) => (
          <button key={t} type="button" className={t === tag ? "on" : ""} aria-pressed={t === tag} onClick={() => (setTag(t), setAt(null), setShown(PAGE))}>
            {t}
          </button>
        ))}
      </div>
      <div className="gw">
        {list.map((s, i) => (
          <button key={s.src} type="button" className="gw-i" onClick={() => setAt(i)} aria-label={`Open photo: ${s.alt}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.src} alt={s.alt} width={s.w} height={s.h} loading={i < 6 ? "eager" : "lazy"} decoding="async" />
            <span>{s.tag}</span>
          </button>
        ))}
      </div>
      {all.length > list.length && (
        <p className="gw-more">
          <button type="button" className="btn btn-line" onClick={() => setShown(shown + PAGE)}>
            Show more photos
          </button>
          <span>
            {list.length} / {all.length}
          </span>
        </p>
      )}
      {at !== null && list[at] && (
        <div className="lb" role="dialog" aria-modal="true" aria-label={list[at].alt} onClick={() => setAt(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={list[at].full} alt={list[at].alt} onClick={(e) => e.stopPropagation()} />
          <p className="lb-cap">
            {list[at].alt} <i>{at + 1} / {list.length}</i>
          </p>
          <button type="button" className="lb-x" aria-label="Close" autoFocus onClick={() => setAt(null)}>
            ×
          </button>
          <button type="button" className="lb-p" aria-label="Previous photo" onClick={(e) => (e.stopPropagation(), setAt((at - 1 + list.length) % list.length))}>
            ‹
          </button>
          <button type="button" className="lb-n" aria-label="Next photo" onClick={(e) => (e.stopPropagation(), setAt((at + 1) % list.length))}>
            ›
          </button>
        </div>
      )}
    </>
  );
}

/** Google reviews: the restaurant's existing Elfsight widget, loaded when it scrolls into view. */
export function Reviews({ appId }: { appId: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        if (!document.querySelector('script[src*="elfsightcdn.com/platform.js"]')) {
          const s = document.createElement("script");
          s.src = "https://elfsightcdn.com/platform.js";
          s.async = true;
          document.body.appendChild(s);
        }
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="reviews">
      <div className={`elfsight-app-${appId}`} data-elfsight-app-lazy="" />
    </div>
  );
}

type FormState = { status: "idle" | "sending" | "done" | "error"; message?: string; errors?: Record<string, string> };

/** Contact form. Posts to the same handler as the current site, so spam protection and delivery are shared. */
export type FormWords = { name: string; email: string; phone: string; message: string; button: string; sending: string; sentLabel: string; sentText: string; checkFields: string; failed: string };

export function ContactForm({ t }: { t: FormWords }) {
  const [state, setState] = useState<FormState>({ status: "idle" });
  const token = useRef<Promise<string> | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  useEffect(() => {
    token.current ??= ripeToken();
    formRef.current?.dispatchEvent(new Event(FORM_READY, { bubbles: true }));
    // A page left open for hours: the server marks a message with an old token as possible spam.
    const renew = setInterval(async () => {
      const fresh = await ripeToken();
      if (fresh) token.current = Promise.resolve(fresh);
    }, TOKEN_RENEW_MS);
    return () => clearInterval(renew);
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ status: "sending" });
    // A quick press waits for the token (up to 3.5 seconds), and the guest reads why.
    const notes = [setTimeout(() => setState({ status: "sending", message: HELD }), 0), setTimeout(() => setState({ status: "sending", message: LATE }), LATE_MS)];
    const ticket = await token.current;
    notes.forEach(clearTimeout);
    setState({ status: "sending" });
    const f = new FormData(form);
    const inner = new URLSearchParams();
    inner.set("names[first_name]", String(f.get("name") || ""));
    inner.set("email", String(f.get("email") || ""));
    inner.set("input_mask", String(f.get("phone") || ""));
    inner.set("description", String(f.get("message") || ""));
    inner.set("website_url", String(f.get("website_url") || ""));
    if (ticket) inner.set("ttr_ft", ticket);
    inner.set("_wp_http_referer", "/new/contact-us/");
    const body = new URLSearchParams({ action: "fluentform_submit", form_id: "3", data: inner.toString() });
    try {
      const res = await fetch("/wp-admin/admin-ajax.php", { method: "POST", body, headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" } });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setState({ status: "done", message: json.data?.result?.message || t.sentText });
        return;
      }
      const errors: Record<string, string> = {};
      for (const [k, v] of Object.entries((json?.errors || {}) as Record<string, unknown>)) {
        errors[k] = Array.isArray(v) ? String(v[0]) : typeof v === "object" && v ? String(Object.values(v)[0]) : String(v);
      }
      setState({ status: "error", errors, message: errors.restricted || (Object.keys(errors).length ? t.checkFields : t.failed) });
    } catch {
      setState({ status: "error", message: t.failed });
    }
  }
  if (state.status === "done") {
    return (
      <div className="form-done" role="status">
        <span className="eyebrow">{t.sentLabel}</span>
        <p>{state.message}</p>
      </div>
    );
  }
  const err = (k: string) => state.errors && Object.entries(state.errors).find(([key]) => key.includes(k))?.[1];
  return (
    // method="post": without JavaScript the browser would otherwise put the guest's details in the page's address.
    // data-ttr-skip: the server hands the message to TTR OS, so the visit tracker must not send it too.
    <form ref={formRef} className="form" method="post" onSubmit={submit} noValidate={false} data-keep-press="" data-ttr-skip="">
      <script dangerouslySetInnerHTML={{ __html: EARLY_PRESS_SCRIPT }} />
      <div className="form-row">
        <label>
          <span>{t.name}</span>
          <input name="name" autoComplete="name" required aria-invalid={!!err("name")} />
          {err("name") && <em>{err("name")}</em>}
        </label>
        <label>
          <span>{t.email}</span>
          <input name="email" type="email" autoComplete="email" required aria-invalid={!!err("email")} />
          {err("email") && <em>{err("email")}</em>}
        </label>
      </div>
      <label>
        <span>{t.phone}</span>
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required aria-invalid={!!err("input_mask")} />
        {err("input_mask") && <em>{err("input_mask")}</em>}
      </label>
      <label>
        <span>{t.message}</span>
        <textarea name="message" rows={5} required aria-invalid={!!err("description")} />
        {err("description") && <em>{err("description")}</em>}
      </label>
      <label className="hp" aria-hidden="true">
        Website
        <input name="website_url" tabIndex={-1} autoComplete="off" />
      </label>
      {state.status === "error" && (
        <p className="form-err" role="alert">
          {state.message}
        </p>
      )}
      {/* The script above writes here too, before React is there. */}
      <p className="form-note" role="alert" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: (state.status === "sending" && state.message) || "" }} />
      <noscript>
        <style>{".form [type=submit]{display:none}"}</style>
        <p className="form-err">{NO_SCRIPT}</p>
      </noscript>
      <button className="btn btn-gold" type="submit" disabled={state.status === "sending"}>
        {state.status === "sending" ? t.sending : t.button}
      </button>
    </form>
  );
}

/** Background film: plays muted, only while on screen, and never for visitors who ask for less motion. */
export function Film({ src, poster, className = "" }: { src: string; poster: string; className?: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause())), { threshold: 0.1 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} className={className} src={src} poster={poster} muted loop playsInline preload="none" aria-hidden="true" />;
}

/** Phones: Call and Reserve stay within reach once the visitor has scrolled past the first screen. */
export function MobileBar({ reserveUrl, phoneHref, labels }: { reserveUrl: string; phoneHref: string; labels: { reserve: string; call: string } }) {
  const [on, setOn] = useState(false);
  const path = usePathname();
  useEffect(() => {
    // Stay out of the way while a form is on screen.
    const busy = new Set<Element>();
    const f = () => setOn(window.scrollY > window.innerHeight * 0.7 && busy.size === 0);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? busy.add(e.target) : busy.delete(e.target)));
      f();
    });
    document.querySelectorAll(".embed, .form, .form-card").forEach((e) => io.observe(e));
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => {
      window.removeEventListener("scroll", f);
      io.disconnect();
    };
  }, [path]);
  return (
    <div className={`mbar ${on ? "on" : ""}`} aria-hidden={!on}>
      <a className="btn btn-line" href={phoneHref} tabIndex={on ? 0 : -1}>
        {labels.call}
      </a>
      <a className="btn btn-gold" href={reserveUrl} target="_blank" rel="noopener" tabIndex={on ? 0 : -1}>
        {labels.reserve}
      </a>
    </div>
  );
}
