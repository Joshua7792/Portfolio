import { Reveal } from "@/components/ui/reveal";
import type { CertificationsContent, EducationContent } from "@/content/schema";
import styles from "./education.module.css";

/** Content stores each certification as "Name, Date"; the date is the last comma-separated part. */
function splitCertification(item: string): { name: string; date: string } {
  const cut = item.lastIndexOf(", ");
  return cut === -1 ? { name: item, date: "" } : { name: item.slice(0, cut), date: item.slice(cut + 2) };
}

/** Education and certifications: the compressed admin block of the record act (feel.md §5), two columns from 1024. */
export function Education({ education, certifications }: { education: EducationContent; certifications: CertificationsContent }) {
  return (
    <div className={styles.columns}>
      <div>
        <Reveal>
          <h3 className="t-h3" id="education-heading">{education.heading}</h3>
        </Reveal>
        <ul className={styles.list}>
          {education.entries.map((entry, index) => (
            <li key={`${entry.school}-${entry.credential}`}>
              <Reveal className={styles.row} index={Math.min(index, 2)}>
                <p className={`t-label text-faint ${styles.date}`}>{entry.period}</p>
                <p className={`t-body ${styles.credential}`}>{entry.credential}</p>
                <p className={`t-small ${styles.muted}`}>{entry.school}</p>
                {entry.line ? <p className={`t-small ${styles.muted}`}>{entry.line}</p> : null}
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <Reveal index={1}>
          <h3 className="t-h3" id="certifications-heading">{certifications.heading}</h3>
        </Reveal>
        <ul className={styles.list}>
          {certifications.items.map((item, index) => {
            const { name, date } = splitCertification(item);
            return (
              <li key={item}>
                <Reveal className={styles.row} index={Math.min(index + 1, 3)}>
                  {date ? <p className={`t-label text-faint ${styles.date}`}>{date}</p> : null}
                  <p className={`t-body ${styles.credential}`}>{name}</p>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
