"use client";

import { useEffect, useRef } from "react";
import { motion } from "@/lib/motion";
import styles from "./hero.module.css";

type RotatingLeadProps = { before: string; words: string[]; after: string; full: string; className: string };

/**
 * The hero lead with one rotating slot (SCORE.md §5.2, TECH.md §3): technology → AI → automation, 3.2s dwell, 450ms
 * swap, ONE pass, then it rests on the full sentence for good (WCAG 2.2.2, R-3 B1).
 *
 * The markup is the same on the server, after hydration, under reduced motion and without JS, so nothing is swapped
 * after hydration and the LCP text is final at first paint. CSS picks what shows: html.motion shows the live line from
 * first paint, everyone else the full sentence. Both sit in one grid cell, so the paragraph is as tall as the taller of
 * the two under any text spacing (R-3 S2), and the three words share one inline-grid cell, so the slot is as wide as the
 * widest word in the loaded font. The full sentence is the paragraph's accessible text (sr-only); the visible layers
 * are aria-hidden. The pass starts after document.fonts.ready and pauses off-screen and on a hidden tab.
 */
export function RotatingLead({ before, words, after, full, className }: RotatingLeadProps) {
  const host = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = host.current;
    const stack = el?.querySelector<HTMLElement>("[data-lead-stack]");
    if (!el || !stack || !document.documentElement.classList.contains("motion")) return;
    const items = [...stack.querySelectorAll<HTMLElement>("[data-word]")];
    const live = stack.querySelector<HTMLElement>("[data-lead-live]");
    const rest = stack.querySelector<HTMLElement>("[data-lead-full]");
    if (!live || !rest || items.length === 0) return;
    const animated = [...items, live, rest];
    let current = 0, timer = 0, visible = false, ready = false, disposed = false, done = false;

    const slide = (out: HTMLElement, next: HTMLElement) => {
      const d = motion.distance.wordSlide;
      out.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: `translateY(-${d})` }],
        { duration: motion.ms.word, easing: motion.easing.inOut });
      next.animate([{ opacity: 0, transform: `translateY(${d})` }, { opacity: 1, transform: "translateY(0)" }],
        { duration: motion.ms.word, easing: motion.easing.out });
    };
    const step = () => {
      timer = 0;
      if (current < items.length - 1) {
        const out = items[current];
        current += 1;
        out.removeAttribute("data-on");
        items[current].setAttribute("data-on", "");
        slide(out, items[current]);
        schedule();
        return;
      }
      // End of the pass: the whole line gives way to the full sentence, and nothing moves again.
      done = true;
      stack.setAttribute("data-rest", "");
      slide(live, rest);
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = !done && ready && visible && !document.hidden ? window.setTimeout(step, motion.ms.wordDwell + motion.ms.word) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
    observer.observe(el);
    document.addEventListener("visibilitychange", schedule);
    document.fonts.ready.then(() => { if (!disposed) { ready = true; schedule(); } });
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      animated.forEach((item) => item.getAnimations().forEach((animation) => animation.cancel()));
    };
  }, []);

  return (
    <p className={className} ref={host}>
      <span className="sr-only">{full}</span>
      <span aria-hidden="true" className={styles.leadStack} data-lead-stack="">
        <span className={styles.leadFull} data-lead-full="">{full}</span>
        <span className={styles.leadLive} data-lead-live="">
          {before}
          <span className={styles.slot} data-slot="">
            {words.map((word, i) => <span className={styles.slotWord} data-on={i === 0 ? "" : undefined} data-word="" key={word}>{word}</span>)}
          </span>
          {after}
        </span>
      </span>
    </p>
  );
}
