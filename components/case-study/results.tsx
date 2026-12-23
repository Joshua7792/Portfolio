import type { CaseStudy } from "@/content/schema";
import { StatTile } from "@/components/ui/stat-tile";
import { CaseSection } from "./case-section";
import styles from "./results.module.css";

/** The case's numbers, three across from 768 up, directly under the meta band. No reveal: they are part of the first read. */
export function Results({ study }: { study: CaseStudy }) {
  return (
    <CaseSection heading="Results" id="results">
      <ul className={styles.grid}>
        {study.results.map((result) => (
          <li className={styles.item} key={result.label}>
            <StatTile label={result.label} value={result.value} />
          </li>
        ))}
      </ul>
    </CaseSection>
  );
}
