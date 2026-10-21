import { Button } from "@/components/ui/button";
import { DownloadIcon } from "@/components/ui/icon";
import { Port } from "@/components/ui/port";
import type { CtaContent, FooterLink, StageId } from "@/content/schema";
import { cssVars } from "@/lib/css-vars";
import { CLOSE_SPECS, closeSvg, layoutClose } from "@/lib/graph/close";
import { buildGraph } from "@/lib/graph/layout";
import styles from "./close.module.css";
import { CloseStage } from "./close-stage";
import { Magnet } from "./magnet";

const ID: StageId = "resume";

type ClosePortProps = { content: CtaContent; resumeHref: string; links: FooterLink[] };

const network = (id: "desktop" | "phone"): string => closeSvg(layoutClose(buildGraph(id), CLOSE_SPECS[id]), {
  svg: `${styles.net} ${id === "phone" ? styles.netPhone : styles.netDesktop}`,
  net: styles.dim, edge: styles.edge, node: styles.node, route: styles.route, source: styles.source,
});

/**
 * Built once per server process from the hero's seed. Inserted with dangerouslySetInnerHTML below; safe because the
 * string holds only numbers from the seeded layout and our own CSS module class names (lib/graph/close.ts closeSvg).
 * Never interpolate content strings (site.ts, CMS, URL input) into it.
 */
const NETWORK = network("desktop") + network("phone");
const ROUTES = CLOSE_SPECS.desktop.anchors.length;

/**
 * Act 7, Commitment (SCORE.md §6): the output port. The hero network returns dim, moved toward the centre, and one
 * route per cluster lights between p 0.10 and 0.70, each ending under the button; then the act holds. The only centred
 * act. The button sits on the stage's centre line (equal grid rows above and below), which is where every trace ends.
 *
 * Drawing is server SVG + CSS from --sc-p; the client parts are small: CloseStage publishes the verify state and hold,
 * Magnet pulls the one CTA toward a fine pointer. Phones and reduced motion: no pin, the network shows fully lit.
 * The greet-and-hold cues sit on the two text blocks only, not on the button row: the traces end under the opaque button,
 * and a cue box around it would make the harness grade text against lit route pixels the button hides.
 */
export function ClosePort({ content, resumeHref, links }: ClosePortProps) {
  const profiles = links.filter((link) => link.href.startsWith("https://"));
  return (
    <section aria-labelledby={`${ID}-heading`} className={styles.close} data-sc-act="pin" id={ID} style={cssVars({ "--span": "1.3" })}>
      <CloseStage className={styles.stage} routes={ROUTES}>
        <div aria-hidden="true" className={styles.network} dangerouslySetInnerHTML={{ __html: NETWORK }} />
        <div className={`container ${styles.content}`}>
          <div className={styles.top} data-sc-cue="0 1 0 0" data-sc-rise="0">
            <h2 className={`t-h2 port-anchor ${styles.heading}`} id={`${ID}-heading`}><Port />{content.heading}</h2>
            <p className={`t-body text-soft ${styles.body}`}>{content.body}</p>
          </div>
          <div className={styles.port}>
            <Magnet className={styles.magnet}>
              <Button download href={resumeHref} size="lg">{content.buttonLabel}<DownloadIcon /></Button>
            </Magnet>
          </div>
          <ul className={styles.links} data-sc-cue="0 1 0 0" data-sc-rise="0">
            {profiles.map((link) => <li key={link.href}><a className="text-link t-small" href={link.href} rel="noreferrer">{link.label}</a></li>)}
          </ul>
        </div>
      </CloseStage>
    </section>
  );
}
