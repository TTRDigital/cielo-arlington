import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { Header, MobileBar } from "./_components/client";
import { Footer } from "./_components/ui";
import { getContent } from "./_data";
import { telHref } from "./_media";
import { trackerKey, TTR_SCRIPT } from "@/lib/site/ttr-tracker-html";
import "./new.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], variable: "--f-serif", display: "swap" });
const sans = Jost({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--f-sans", display: "swap" });

/** The redesign is a preview: it stays out of search engines until it replaces the current pages. */
export async function generateMetadata(): Promise<Metadata> {
  const { newShared: s } = await getContent();
  return {
    metadataBase: new URL("https://cieloarlington.com"),
    title: { default: s.seo.title, template: `%s | ${s.business.name}` },
    description: s.seo.description,
    robots: { index: false, follow: false },
    icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
  };
}
export const viewport: Viewport = { themeColor: "#0a0708", width: "device-width", initialScale: 1 };

export default async function NewLayout({ children }: { children: React.ReactNode }) {
  const { newShared: s, fromCms } = await getContent();
  const n = s.navigation;
  const siteKey = trackerKey();
  const nav = [
    { label: n.menus, href: "/new/menu/" },
    { label: n.about, href: "/new/about-us/" },
    { label: n.events, href: "/new/events/" },
    { label: n.gallery, href: "/new/gallery/" },
    { label: n.contact, href: "/new/contact-us/" },
  ];
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body data-content={fromCms ? "cms" : "built-in"}>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header nav={nav} name={s.business.name} reserveUrl={s.business.reserveUrl} phone={s.business.phone} phoneHref={telHref(s.business.phone)} labels={s.labels} />
        <main id="main">{children}</main>
        <Footer />
        <MobileBar reserveUrl={s.business.reserveUrl} phoneHref={telHref(s.business.phone)} labels={s.labels} />
        {/* The visit tracker of the current pages (lib/site/ttr-tracker-html.ts). React puts it in the <head>. */}
        {siteKey && <script src={TTR_SCRIPT} data-site={siteKey} async />}
      </body>
    </html>
  );
}
