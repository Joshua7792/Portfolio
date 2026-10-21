import Link from "next/link";
import type { CaseStudy } from "@/content/schema";
import { StatusBadge } from "@/components/ui/status-badge";
import { Icon } from "@/components/ui/icon";
import styles from "./case-header.module.css";

type CaseHeaderProps = { study: CaseStudy; lead: string };

/** Case-study header: back link, status badge, h1, lead, on the canvas with one static accent light field. */
export function CaseHeader({ study, lead }: CaseHeaderProps) {
  return (
    <section aria-labelledby="case-title" className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link className={`t-label ${styles.back}`} href="/#work">
          <Icon className={styles.backIcon} name="arrow-left" />
          <span>All work</span>
        </Link>
        <div className={styles.badge}><StatusBadge status={study.status} /></div>
        <h1 className={`t-h2 ${styles.title}`} id="case-title">{study.title}</h1>
        <p className={`t-lead ${styles.lead}`}>{lead}</p>
      </div>
    </section>
  );
}
