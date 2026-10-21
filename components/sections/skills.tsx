import { Chip } from "@/components/ui/chip";
import { Reveal } from "@/components/ui/reveal";
import type { SkillsContent } from "@/content/schema";
import styles from "./skills.module.css";

type SkillsProps = { content: SkillsContent };

/**
 * Skills, a block inside the record act (not its own stage): the tools grouped by the job they do, compressed into one
 * label column and one chip column per group, revealed at short stagger (feel.md §5: administrative content is compact).
 */
export function Skills({ content }: SkillsProps) {
  return (
    <div>
      <Reveal>
        <h3 className={`t-h3 ${styles.heading}`}>{content.heading}</h3>
      </Reveal>
      <dl className={styles.groups}>
        {content.groups.map((group, index) => (
          <Reveal className={styles.group} index={Math.min(index, 3)} key={group.label}>
            <dt className="t-label text-soft">{group.label}</dt>
            <dd className={styles.items}>
              <ul className={styles.chips}>
                {group.items.map((item) => <li key={item}><Chip>{item}</Chip></li>)}
              </ul>
            </dd>
          </Reveal>
        ))}
      </dl>
    </div>
  );
}
