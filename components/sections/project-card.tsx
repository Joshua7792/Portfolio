import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ImageFrame } from "@/components/ui/image-frame";
import { StatusBadge } from "@/components/ui/status-badge";
import { stackItems, type Project } from "@/content/schema";
import { requireAsset } from "@/lib/assets";
import styles from "./project-card.module.css";

/** `rail` is the one variant: a panel on the work rail (and on its reduced-motion grid), sized by the rail's --card-w. */
type CardVariant = "rail";

/* Rendered widths: the rail's --card-w (30vw, capped), a half-width grid cell from 768 (reduced motion), 82vw on phones. */
const RAIL_SIZES = "(min-width: 1920px) 34rem, (min-width: 1024px) 30vw, (min-width: 768px) 45vw, 82vw";

/** The card's stack line is comma-separated, 4 items max (the case-study meta row lists them all). */
const CARD_STACK_ITEMS = 4;

type ProjectCardProps = { project: Project; variant: CardVariant };

/** One project panel. The title link's overlay makes the whole card one link target. */
export function ProjectCard({ project, variant }: ProjectCardProps) {
  const coverPath = `work/${project.slug}/cover.webp`;
  return (
    <article className={styles.card} data-variant={variant}>
      {/* Eager so the clipped rail has the covers before a panel scrolls in, but low priority so they never compete with the hero.
          ImageFrame has no priority-low prop (not this lane's file), so the available case renders the same frame here. */}
      {requireAsset(`/${coverPath}`) ? (
        <div className={`image-frame ${styles.cover}`}>
          <Image alt={project.coverAlt} fetchPriority="low" fill loading="eager" sizes={RAIL_SIZES} src={`/${coverPath}`} />
        </div>
      ) : (
        <ImageFrame alt={project.coverAlt} className={styles.cover} placeholderLabel={coverPath} sizes={RAIL_SIZES} src={`/${coverPath}`} />
      )}
      <div className={styles.body}>
        <div className={styles.meta}>
          <StatusBadge status={project.status} />
          <Icon className={styles.icon} name="arrow-up-right" />
        </div>
        <h3 className={`t-h3 ${styles.title}`}>
          <Link className={styles.link} href={`/work/${project.slug}`}>{project.title}</Link>
        </h3>
        <p className={`t-body ${styles.oneLine}`}>{project.oneLine}</p>
        <p className={`t-label ${styles.stack}`}>{stackItems(project.stack).slice(0, CARD_STACK_ITEMS).join(", ")}</p>
      </div>
    </article>
  );
}
