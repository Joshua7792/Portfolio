"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import type { MetaContent, StagesContent } from "@/content/schema";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { useCurrentStage } from "./use-current-stage";
import styles from "./top-strip.module.css";

type TopStripProps = { stages: StagesContent; meta: MetaContent };

/** "Joshua Santiago" → "JS". */
const monogram = (name: string) => name.split(/\s+/).map((part) => part[0] ?? "").join("").toUpperCase();

/**
 * The 56px strip (SCORE.md §7): every route below 1024, and case-study / demo routes at every width (globals.css
 * .chrome-strip switch). Sticky in flow; --strip-h and --chrome-top in globals.css already account for it.
 * Monogram, then the context slot, then the menu button. On "/" the slot names the current stage (read from
 * html[data-sc-current]; text only, not a live region). On every other route it is a back link to the work section,
 * named by the "work" stage label because site.ts has no dedicated back-link string.
 */
export function TopStrip({ stages, meta }: TopStripProps) {
  const home = usePathname() === "/";
  const current = useCurrentStage();
  const items = stages.items.map((stage) => ({ label: stage.label, href: `#${stage.id}` }));
  // Before the runtime reports (first paint, no JS) nothing is current: the slot stays empty rather than naming a stage.
  const stage = stages.items.find((item) => item.id === current);
  const work = stages.items.find((stage) => stage.id === "work");
  return (
    <header className={styles.strip}>
      <div className={`container ${styles.inner}`}>
        <Link aria-label={`${monogram(meta.name)}, ${meta.name}`} className={styles.monogram} href="/">{monogram(meta.name)}</Link>
        {home ? (
          <p className={`t-rail ${styles.context}`}>
            {stage && <span className={styles.stage} key={stage.id}>{stage.label}</span>}
          </p>
        ) : (
          <Link className={`t-rail ${styles.back}`} href="/#work"><Icon name="arrow-left" /><span>{work?.label}</span></Link>
        )}
        {/* Plain values only: the client menu must not import content/site.ts. */}
        <MobileMenu ctaLabel={stages.ctaLabel} currentId={home ? stage?.id : undefined} items={items} name={meta.name} resumeHref={meta.links.resumePdf} />
      </div>
    </header>
  );
}
