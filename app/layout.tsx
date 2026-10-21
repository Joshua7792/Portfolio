import type { Metadata } from "next";
// Global CSS first: component modules imported below must come later in the cascade so they win ties with globals.
import "lenis/dist/lenis.css";
import "./globals.css";
import { Fragment_Mono } from "next/font/google";
import localFont from "next/font/local";
import { Footer } from "@/components/layout/footer";
import { StageRail } from "@/components/layout/stage-rail";
import { TopStrip } from "@/components/layout/top-strip";
import { site } from "@/content/site";
import { SmoothScroll } from "@/lib/scroll/smooth-scroll";
import { siteUrl } from "@/lib/site-url";

// TOKENS §2.1. Bricolage is variable on wght, opsz and wdth; the role classes in globals.css pick the instance.
// Self-hosted glyph subset (ASCII + the symbols in tests/font-subset.test.mjs, every axis and feature kept): 95 KB
// instead of Google's 131 KB latin file, which Lighthouse charges to LCP. Rebuild steps: app/fonts/README.md.
const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-subset.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-sans",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
});
const fragmentMono = Fragment_Mono({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-mono" });

/* TECH §4: one decision before first paint. "js" gates hidden initial states; "motion" gates pins, Lenis, cues and
   rises. Reduced-motion and no-JS visitors get the static page with no layout shift on hydration. */
const HEAD_SCRIPT = 'document.documentElement.classList.add("js"); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.documentElement.classList.add("motion");';

export const metadata: Metadata = {
  // OG and canonical URLs resolve against this origin (lib/site-url: domain env, else the Vercel host, else localhost).
  metadataBase: siteUrl(),
  title: site.meta.siteTitle,
  description: site.meta.siteDescription,
  // og.png (1200x630) is the site-wide social preview; case studies override it with their cover.
  openGraph: { title: site.meta.ogTitle, description: site.meta.ogDescription, type: "website", siteName: site.meta.name,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: site.meta.name }] },
  twitter: { card: "summary_large_image", title: site.meta.ogTitle, description: site.meta.ogDescription, images: ["/og.png"] },
};

/**
 * Root layout (lane L0, frozen). Chrome: the stage rail and the top strip are both rendered; globals.css shows the
 * rail on "/" at ≥ 1024 (a page whose <main> holds acts) and the strip everywhere else. Both get plain serialisable
 * props, so either can be a client island. Tab order: skip link, chrome, main, footer.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // suppressHydrationWarning: the head script adds classes to <html> before hydration.
  return <html lang="en" className={`${bricolage.variable} ${fragmentMono.variable}`} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} /></head>
    <body>
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="chrome-rail"><StageRail meta={site.meta} stages={site.stages} /></div>
      <div className="chrome-strip"><TopStrip meta={site.meta} stages={site.stages} /></div>
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer content={site.footer} meta={site.meta} stages={site.stages} />
      <SmoothScroll />
    </body>
  </html>;
}
