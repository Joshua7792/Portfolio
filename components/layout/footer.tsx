import Link from "next/link";
import type { FooterContent, MetaContent, StagesContent } from "@/content/schema";
import { Brand } from "@/components/layout/brand";
import { NewTabHint } from "@/components/ui/new-tab-hint";
import styles from "./footer.module.css";

/**
 * Site footer. On "/" it clears the fixed rail (main does the same through --rail-w). Stage links are absolute
 * ("/#id") so they work from the case and demo routes; the three profile links come straight from footer.links
 * (https links open a new tab, the resume path downloads).
 */
export function Footer({ content: footer, meta, stages }: { content: FooterContent; meta: MetaContent; stages: StagesContent }) {
  return <footer className={styles.footer}>
    <div className={`container ${styles.inner}`}>
      <div className={styles.top}>
        <Brand name={meta.name} size={28} />
        <nav aria-label="Footer stages" className={styles.stages}>
          {stages.items.map((stage) => <Link className={`t-rail ${styles.link}`} href={`/#${stage.id}`} key={stage.id}>{stage.label}</Link>)}
        </nav>
      </div>
      <div className={styles.bottom}>
        <p className="t-rail text-faint">{footer.line}</p>
        <nav aria-label="Profile links" className={styles.profiles}>
          {footer.links.map((link) => link.href.startsWith("https://")
            ? <a className={`t-rail text-link ${styles.profile}`} href={link.href} key={link.label} rel="noopener noreferrer" target="_blank">{link.label}<NewTabHint /></a>
            : <a className={`t-rail text-link ${styles.profile}`} download href={link.href} key={link.label}>{link.label}</a>)}
        </nav>
      </div>
    </div>
  </footer>;
}
