import type { CertificationsContent, EducationContent, ExperienceContent, SkillsContent, StageId } from "@/content/schema";
import { Education } from "./education";
import { Experience } from "./experience";
import styles from "./record.module.css";
import { Skills } from "./skills";

const ID: StageId = "record";

type RecordProps = {
  experience: ExperienceContent;
  education: EducationContent;
  certifications: CertificationsContent;
  skills: SkillsContent;
};

/**
 * Act 6, Record (SCORE.md §4.2): flow + draw. The experience timeline draws its rail through the roles as the middle of
 * the viewport crosses them (experience.module.css), then skills, education and certifications follow as one compressed
 * block at short stagger. The section is labelled by the Experience heading; the blocks inside are plain divs, so there
 * is one landmark. Both ends sit next to pinned acts, so the outer padding is halved (devices.md §8).
 */
export function Record({ experience, education, certifications, skills }: RecordProps) {
  return (
    <section aria-labelledby="experience-heading" className={styles.record} data-sc-act="flow" id={ID}>
      <Experience content={experience} />
      <div className={`container ${styles.admin}`}>
        <Skills content={skills} />
        <Education certifications={certifications} education={education} />
      </div>
    </section>
  );
}
