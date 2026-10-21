"use client";

import { useEffect, useRef, type ReactNode } from "react";

type RailRegionProps = { children: ReactNode; className: string; labelledBy: string };

/**
 * The work rail's stage: the pan window (`data-sc-stage`, parent of the `data-sc-pan` track) and a labelled region in
 * every mode. Where it really scrolls natively (phones), it also becomes keyboard-reachable: `tabindex="0"` and
 * `data-lenis-prevent` belong only to an element that scrolls on its own. `tabindex="0"` ships in the server HTML so
 * the swipe region is keyboard-reachable without JS; once mounted it is removed whenever the window is not a native
 * scroller (pinned clip, or the flow grid), because a pinned (overflow: clip) window must stay out of the tab order and
 * Lenis must keep smoothing the wheel over it. The attributes follow layout (computed overflow and size), not data,
 * so they are written on the element rather than through React state.
 */
export function RailRegion({ children, className, labelledBy }: RailRegionProps) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = element.current;
    if (!stage) return;
    const update = () => {
      const overflow = getComputedStyle(stage).overflowX;
      const scrolls = (overflow === "auto" || overflow === "scroll") && stage.scrollWidth > stage.clientWidth + 1;
      if (scrolls) {
        stage.setAttribute("tabindex", "0");
        stage.setAttribute("data-lenis-prevent", "");
      } else {
        stage.removeAttribute("tabindex");
        stage.removeAttribute("data-lenis-prevent");
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    if (stage.firstElementChild) observer.observe(stage.firstElementChild);
    // html.motion flips with the reduced-motion query (acts runtime), possibly after this listener: re-read next frame.
    const queries = [matchMedia("(min-width: 768px) and (min-height: 640px)"), matchMedia("(prefers-reduced-motion: reduce)")];
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    queries.forEach((query) => query.addEventListener("change", later));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      queries.forEach((query) => query.removeEventListener("change", later));
    };
  }, []);

  return <div aria-labelledby={labelledBy} className={className} data-sc-stage="" ref={element} role="region" tabIndex={0}>{children}</div>;
}
