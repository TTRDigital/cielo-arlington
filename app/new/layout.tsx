import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { Header } from "./_components/client";
import { Footer } from "./_components/ui";
import { nav, site } from "./_content";
import "./new.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], variable: "--f-serif", display: "swap" });
const sans = Jost({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--f-sans", display: "swap" });

/** The redesign is a preview: it stays out of search engines until it replaces the current pages. */
export const metadata: Metadata = {
  metadataBase: new URL("https://cieloarlington.com"),
  title: { default: "Cielo Supper Club | Arlington, VA", template: "%s | Cielo Supper Club" },
  description: "Divine dining, wicked indulgence. Brunch, dinner, cocktails and DJs at Cielo Supper Club in Clarendon, Arlington, VA.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#0a0708", width: "device-width", initialScale: 1 };

export default function NewLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header nav={nav} reserveUrl={site.reserveUrl} phone={site.phone} phoneHref={site.phoneHref} />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
