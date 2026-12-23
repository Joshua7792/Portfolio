import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { DownloadIcon } from "@/components/ui/icon";
import type { HeroContent, StageId } from "@/content/schema";
import { cssVars } from "@/lib/css-vars";
import { buildGraph, type GraphVariant } from "@/lib/graph/layout";
import { posterSvg } from "@/lib/graph/poster";
import { litRoute } from "@/lib/graph/routes";
import { GraphIsland } from "./graph-island";
import styles from "./hero.module.css";
import { RotatingLead } from "./rotating-lead";

const ID: StageId = "intro";

type HeroProps = { content: HeroContent; resumeHref: string };

const poster = (id: GraphVariant["id"]): string => {
  const graph = buildGraph(id);
  return posterSvg(graph, litRoute(graph), {
    svg: `${styles.poster} ${id === "phone" ? styles.posterPhone : styles.posterDesktop}`,
    edgeFar: styles.edgeFar, edgeNear: styles.edgeNear, nodeFar: styles.nodeFar, nodeNear: styles.nodeNear,
    hub: styles.hub, route: styles.route,
  });
};

/**
 * Built once per server process: the same seeded network the canvas island rebuilds in the browser. Inserted with
 * dangerouslySetInnerHTML below; safe because the string holds only numbers from the seeded layout and our own CSS
 * module class names (lib/graph/poster.ts). Never interpolate content strings (site.ts, CMS, URL input) into it.
 */
const POSTERS = poster("desktop") + poster("phone");

/**
 * Act 1, Recognition (SCORE.md §5): the systems graph behind four text elements (name, lead, sub, CTA).
 *
 * Layers (§5.1): accent light field, then the graph field (server SVG poster, canvas island over it once idle), then
 * the copy. The name is split into per-character spans on the server and rises with CSS under html.motion, so it needs
 * no client JS; the h1 keeps its plain name as its accessible label. Reduced motion, no JS and saveData keep the poster.
 */
export function Hero({ content, resumeHref }: HeroProps) {
  const words = content.name.split(" ").map((word, w, all) => ({ word, start: all.slice(0, w).join("").length }));
  return (
    <section aria-labelledby={`${ID}-heading`} className={styles.hero} data-sc-act="flow" id={ID}>
      <div aria-hidden="true" className={styles.graph} data-graph-layer="">
        <div className={styles.glow} data-graph-glow="" />
        <div className={styles.field}>
          <div className={styles.posters} dangerouslySetInnerHTML={{ __html: POSTERS }} data-graph-posters="" />
          <GraphIsland className={styles.canvas} />
        </div>
      </div>
      <div className={`container ${styles.copy}`}>
        <h1 aria-label={content.name} className={`t-display ${styles.name}`} id={`${ID}-heading`}>
          {words.map(({ word, start }, w) => (
            <Fragment key={start}>
              {w > 0 ? " " : null}
              <span aria-hidden="true" className={styles.word}>
                {[...word].map((char, c) => <span className={styles.char} key={c} style={cssVars({ "--i": String(start + c) })}>{char}</span>)}
              </span>
            </Fragment>
          ))}
        </h1>
        <div className={styles.deck}>
          <RotatingLead after={content.lead.after} before={content.lead.before} className={`t-lead measure ${styles.lead}`}
            full={content.lead.full} words={content.lead.words} />
          <p className={`t-body text-soft ${styles.sub}`}>{content.sub}</p>
          <div className={styles.cta}>
            <Button download href={resumeHref} size="lg">{content.ctaLabel}<DownloadIcon /></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
