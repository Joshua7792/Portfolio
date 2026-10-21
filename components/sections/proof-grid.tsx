import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Reveal } from "@/components/ui/reveal";
import type { Project, ProofGridContent } from "@/content/schema";
import styles from "./proof-grid.module.css";

/** The schema already rejects a proof row that targets no case study; this keeps a broken link from rendering a raw slug. */
function caseTitle(projectTitles: Map<string, string>, slug: string): string {
  const title = projectTitles.get(slug);
  if (!title) throw new Error(`Proof row links to an unknown case study: ${slug}`);
  return title;
}

/**
 * The fit ledger, inside the How I work act: each row sets one thing the role asks against what was built, and links
 * the case study that holds the evidence. The heading names both columns, so the ledger carries no column labels of its
 * own. One link per row; its overlay makes the whole row the target. Plain reveal, no per-row trace.
 */
export function ProofGrid({ content, projects }: { content: ProofGridContent; projects: Project[] }) {
  const { heading, rows } = content;
  const projectTitles = new Map(projects.map((project) => [project.slug, project.title]));
  return (
    <section aria-labelledby="proof-heading" className={styles.ledger} id="proof">
      <Reveal>
        <h3 className={`t-h3 ${styles.heading}`} id="proof-heading">{heading}</h3>
      </Reveal>
      <ul className={styles.rows}>
        {rows.map((row, index) => {
          const slug = row.href.slice("/work/".length);
          return (
            <li className={styles.item} key={`${row.href}-${row.label}`}>
              <Reveal index={index}>
                <div className={styles.row}>
                  <div className={styles.asks}>
                    <p className={`t-label text-faint ${styles.label}`}>{row.label}</p>
                    <p className={`t-h3 ${styles.asksText}`}>{row.asks}</p>
                  </div>
                  <div className={styles.built}>
                    <p className="t-body">{row.built}</p>
                    <Link className={`t-label ${styles.link}`} href={row.href}>
                      {caseTitle(projectTitles, slug)}
                      <Icon className={styles.icon} name="arrow-right" />
                    </Link>
                  </div>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
