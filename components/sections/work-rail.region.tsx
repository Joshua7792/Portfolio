"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import styles from "./work-rail.module.css";

type RailScrollerProps = {
  /** The rail's heading and intro (server-rendered). */
  header: ReactNode;
  headingId: string;
  label: string;
  trackId: string;
  /** Card width step for this rail (work-rail.module.css). */
  size: "lead" | "wide" | "compact";
  /** The cards, each an <li>. */
  children: ReactNode;
};

const EDGE = 1;

/**
 * One category rail: a labelled region holding a native horizontal scroller (snap, swipe, trackpad, Tab into a card),
 * prev/next <button>s that page by the cards in view, and a decorative progress line between the header and the cards
 * (it sits on the cards' shared top edge, so a rail of uneven card heights never leaves it floating below the short
 * ones). The buttons use aria-disabled at the ends and when nothing overflows, so a keyboard user's focus stays put.
 * Until the client has measured an overflow the controls and the line are hidden (server HTML and no-JS included) but
 * keep their space, so nothing shifts. The thumb moves by transform only. data-lenis-prevent-horizontal hands sideways gestures
 * to the browser while Lenis keeps smoothing vertical wheel over the rail.
 */
export function RailScroller({ header, headingId, label, trackId, size, children }: RailScrollerProps) {
  const track = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const max = element.scrollWidth - element.clientWidth;
      const x = Math.min(Math.max(element.scrollLeft, 0), Math.max(max, 0));
      setMounted(true);
      setOverflow(max > EDGE);
      setAtStart(x <= EDGE);
      setAtEnd(x >= max - EDGE);
      const barWidth = bar.current?.clientWidth ?? 0;
      if (thumb.current && barWidth > 0 && max > EDGE) {
        const thumbWidth = Math.max(barWidth * (element.clientWidth / element.scrollWidth), 24);
        thumb.current.style.width = `${thumbWidth}px`;
        thumb.current.style.transform = `translateX(${(x / max) * (barWidth - thumbWidth)}px)`;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    schedule();
    element.addEventListener("scroll", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("scroll", schedule);
      observer.disconnect();
    };
  }, []);

  const page = (direction: 1 | -1) => {
    const element = track.current;
    const first = element?.firstElementChild as HTMLElement | null;
    if (!element || !first) return;
    const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0;
    const step = first.offsetWidth + gap;
    const perView = Math.max(1, Math.floor((element.clientWidth + gap) / step));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({ left: direction * perView * step, behavior: reduced ? "auto" : "smooth" });
  };

  const controlsShown = mounted && overflow;
  return (
    <div aria-labelledby={headingId} className={styles.rail} data-size={size} role="region">
      <div className={`container ${styles.head}`}>
        <div className={styles.headText}>{header}</div>
        <div className={styles.controls} data-shown={controlsShown}>
          <button aria-controls={trackId} aria-disabled={atStart || !overflow} aria-label={`Previous ${label} projects`}
            className="button button-secondary button-icon-only" onClick={() => { if (overflow && !atStart) page(-1); }} type="button">
            <Icon className="button-icon" name="arrow-left" />
          </button>
          <button aria-controls={trackId} aria-disabled={atEnd || !overflow} aria-label={`Next ${label} projects`}
            className="button button-secondary button-icon-only" onClick={() => { if (overflow && !atEnd) page(1); }} type="button">
            <Icon className="button-icon" name="arrow-right" />
          </button>
        </div>
      </div>
      <div className="container">
        <div aria-hidden="true" className={styles.progress} data-shown={controlsShown} ref={bar}>
          <span className={styles.thumb} ref={thumb} />
        </div>
      </div>
      <ul className={styles.track} data-lenis-prevent-horizontal="" id={trackId} ref={track}>{children}</ul>
    </div>
  );
}
