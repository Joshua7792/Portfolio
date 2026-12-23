import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { NewTabHint } from "@/components/ui/new-tab-hint";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Card, CardAction } from "@/content/schema";
import repoStats from "@/content/repo-stats.json";
import { CaseMedia } from "@/components/case-study/case-media";
import { cardMedia } from "@/lib/card-media";
import { assetExists, requireAsset } from "@/lib/assets";
import { cardRepos, languageShares, visibleActions } from "@/lib/rails";
import { cssVars } from "@/lib/css-vars";
import styles from "./project-card.module.css";

const PICTURE_SIZES = "(min-width: 700px) 560px, 84vw";

/** Interface labels per action kind (exempt from sourcing, build-log R-6 ruling 5). */
const LABEL: Record<Exclude<CardAction["kind"], "private">, string> = { open: "Open project", demo: "Run demo", code: "View code" };
const ICON: Record<Exclude<CardAction["kind"], "private">, IconName> = { open: "arrow-right", demo: "arrow-up-right", code: "external" };

function Action({ action, cardName }: { action: CardAction; cardName: string }) {
  if (action.kind === "private") return <li className={`t-label ${styles.note}`}>{action.label}</li>;
  const label = "label" in action && action.label ? action.label : LABEL[action.kind];
  // The card name rides along in the accessible name, so a list of links reads "View code: printf in C", not "View code" x 20.
  const content = <>
    <span>{label}<span className="sr-only">: {cardName}</span></span>
    <Icon className={styles.actionIcon} name={ICON[action.kind]} />
  </>;
  return (
    <li>
      {action.kind === "code"
        ? <a className={styles.action} href={action.href} rel="noopener noreferrer" target="_blank">{content}<NewTabHint /></a>
        : <Link className={styles.action} href={action.href} prefetch={false}>{content}</Link>}
    </li>
  );
}

/**
 * One portfolio card (PLAN.md §2.5): status, name, summary, tags, then the numbers (GitHub language shares for public
 * code, sourced stats otherwise) and an action list pinned to the bottom. A demo action renders only when its build
 * output exists. Server component: the language data never reaches the browser bundle.
 */
export function ProjectCard({ card }: { card: Card }) {
  const headingId = `card-${card.slug}`;
  const languages = languageShares(repoStats.repos, cardRepos(card.actions));
  const actions = visibleActions(card.actions, assetExists);
  const media = cardMedia(card.slug);
  return (
    <article aria-labelledby={headingId} className={styles.card}>
      {/* Decorative here: the card's text says the same, and the case page shows the picture with its description. */}
      {media && <div aria-hidden="true" className={styles.media} style={cssVars({ "--focus": media.focus, "--zoom": String(media.zoom) })}>
        <CaseMedia alt="" available={requireAsset(media.src)} className={styles.picture} sizes={PICTURE_SIZES} src={media.src} />
      </div>}
      {card.status && <div className={styles.status}><StatusBadge status={card.status} /></div>}
      <h4 className={styles.name} id={headingId}>{card.name}</h4>
      <p className={`t-small ${styles.summary}`}>{card.summary}</p>
      <ul aria-label="Tags" className={styles.tags}>
        {card.tags.map((tag) => <li className="chip t-label" key={tag}>{tag}</li>)}
      </ul>
      {languages.length > 0 && <div className={styles.languages}>
        <div aria-hidden="true" className={styles.bar}>
          {languages.map((entry) => <span key={entry.language} style={{ width: `${entry.percent}%` }} />)}
        </div>
        <ul aria-label="Languages on GitHub" className={styles.legend}>
          {languages.map((entry) => <li className="t-label" key={entry.language}><span aria-hidden="true" className={styles.dot} />{entry.language} {entry.percent}%</li>)}
        </ul>
      </div>}
      {card.stats.length > 0 && <dl className={styles.stats}>
        {card.stats.map((stat) => (
          <div className={styles.stat} key={stat.label}>
            <dt className="t-small">{stat.label}</dt>
            <dd className={styles.value}>{stat.value}</dd>
          </div>
        ))}
      </dl>}
      <ul className={styles.actions}>
        {actions.map((action) => <Action action={action} cardName={card.name} key={`${action.kind}-${"href" in action ? action.href : action.label}`} />)}
      </ul>
    </article>
  );
}
