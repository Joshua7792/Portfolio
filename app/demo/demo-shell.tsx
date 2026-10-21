import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseCta } from "@/components/case-study/case-cta";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { site } from "@/content/site";
import { getCase } from "@/lib/cases";
import { demoAvailable, demoFile } from "@/lib/demos";
import styles from "./demo.module.css";

/**
 * One demo page: the case study it belongs to, its route and the data notice (D4). Every demo runs in an opaque origin
 * with scripts only (sandbox="allow-scripts", no allow-same-origin): the framed page cannot reach this page's DOM or
 * storage.
 */
export type DemoSpec = { slug: string; path: string; notice: string };

function demoContent({ slug, path }: DemoSpec) {
  const found = getCase(slug);
  const src = demoFile(path);
  if (!found || !src) throw new Error(`Demo ${path} has no case study or no build path.`);
  return { study: found.study, src, available: demoAvailable(path) };
}

/** Own title, canonical and social card, so a shared demo link does not show the home page preview. */
export function demoMetadata(spec: DemoSpec): Metadata {
  const { study } = demoContent(spec);
  const title = `${study.title} demo | ${site.meta.name}`;
  const image = { url: `/work/${spec.slug}/cover.webp`, alt: study.coverAlt };
  return {
    title,
    description: study.oneLine,
    alternates: { canonical: spec.path },
    openGraph: { title, description: study.oneLine, type: "website", siteName: site.meta.name, url: spec.path, images: [image] },
    twitter: { card: "summary_large_image", title, description: study.oneLine, images: [image.url] },
  };
}

/**
 * Demo shell: data notice, header, sandboxed iframe. A demo whose build output is missing 404s (the cards
 * and the case page hide their links to it), so no placeholder ever ships.
 */
export function DemoShell({ spec }: { spec: DemoSpec }) {
  const { study, src, available } = demoContent(spec);
  if (!available) notFound();

  return <>
    <aside aria-label="Data notice" className={styles.banner}>
      <div className={`container ${styles.bannerInner}`}>
        <span aria-hidden="true" className={styles.bannerDot} />
        <p className="t-label">{spec.notice}</p>
      </div>
    </aside>
    <section aria-labelledby="demo-title" className={styles.header}>
      <div className="container">
        <Link className={`t-label ${styles.back}`} href={`/work/${spec.slug}`} prefetch={false}>
          <Icon className={styles.backIcon} name="arrow-left" />
          <span>Case study</span>
        </Link>
        <h1 className={`t-h2 ${styles.title}`} id="demo-title">{study.title}</h1>
        <p className={`t-lead ${styles.lead}`}>{study.oneLine}</p>
        <Button className={styles.fullScreen} href={src} size="md" target="_blank" variant="secondary">
          <Icon className="button-icon" name="external" />
          <span>Open full screen</span>
        </Button>
      </div>
    </section>
    <section aria-label="Interactive demo" className={styles.frameBand}>
      <div className="container">
        <p className={`t-label ${styles.mobileNote}`}>Best viewed on desktop.</p>
        <div className={styles.frame}>
          <iframe className={styles.iframe} loading="lazy" sandbox="allow-scripts" src={src} title={`${study.title}, demo data`} />
        </div>
        <p className={`t-label ${styles.caption}`}>{study.demoNote}</p>
      </div>
    </section>
    <CaseCta />
  </>;
}
