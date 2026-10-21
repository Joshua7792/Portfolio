import { Button } from "@/components/ui/button";
import { DownloadIcon } from "@/components/ui/icon";
import { site } from "@/content/site";
import styles from "./case-cta.module.css";

/** Resume close for the case and demo pages. The id is not `resume`: the home route stays mounted under Next 16 and owns that one. */
export function CaseCta() {
  const { heading, body, buttonLabel } = site.cta;
  return (
    <section aria-labelledby="case-cta-heading" className={styles.section} id="case-resume">
      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          <h2 className={`t-h2 ${styles.heading}`} id="case-cta-heading">{heading}</h2>
          <p className={`t-body ${styles.body}`}>{body}</p>
        </div>
        {/* `download` without target="_blank": with both, Firefox can leave an empty tab behind. */}
        <Button className={styles.button} download href={site.meta.links.resumePdf} size="lg">
          <span>{buttonLabel}</span>
          <DownloadIcon />
        </Button>
      </div>
    </section>
  );
}
