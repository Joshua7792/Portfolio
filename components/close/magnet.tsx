"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "@/lib/motion";

const FINE = "(hover: hover) and (pointer: fine)";
const REDUCE = "(prefers-reduced-motion: reduce)";

/** Distance from (x, y) to a rect's nearest edge (0 inside). */
export function distanceToRect(x: number, y: number, rect: { left: number; top: number; right: number; bottom: number }): number {
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  return Math.hypot(dx, dy);
}

/**
 * The page's one magnetic element (TOKENS §4: strength 0.28, radius 120px, lerp 0.15), the close CTA. Active only with
 * a fine hovering pointer and motion allowed; it then listens to the pointer only while the close is on screen.
 * It moves this wrapper (transform only), never the button, so the button's own press scale still works. It measures
 * its parent, which does not move, so the pull never feeds back into the measurement. data-magnet says on / off.
 * The parent's rect is cached and re-read only after a scroll, a resize or a visibility change, so a frame of the
 * easing loop reads no layout while the page is still.
 */
export function Magnet({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const anchor = el?.parentElement;
    if (!el || !anchor) return;
    const fine = window.matchMedia(FINE), reduce = window.matchMedia(REDUCE);
    const { strength, radius, lerp } = motion.magnet;
    let x = 0, y = 0, tx = 0, ty = 0, px = 0, py = 0, raf = 0, listening = false, inView = false;
    let rect: DOMRect | null = null;
    const invalidate = () => { rect = null; };

    const frame = () => {
      raf = 0;
      const box = (rect ??= anchor.getBoundingClientRect());
      const near = distanceToRect(px, py, box) <= radius;
      tx = near ? (px - (box.left + box.width / 2)) * strength : 0;
      ty = near ? (py - (box.top + box.height / 2)) * strength : 0;
      x += (tx - x) * lerp;
      y += (ty - y) * lerp;
      const settled = Math.abs(tx - x) < 0.1 && Math.abs(ty - y) < 0.1;
      if (settled) [x, y] = [tx, ty];
      el.style.transform = x === 0 && y === 0 ? "" : `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      if (!settled) raf = requestAnimationFrame(frame);
    };
    const onMove = (event: PointerEvent) => {
      px = event.clientX;
      py = event.clientY;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      invalidate();
      if (on) {
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("scroll", invalidate, { passive: true });
        window.addEventListener("resize", invalidate, { passive: true });
      } else {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("scroll", invalidate);
        window.removeEventListener("resize", invalidate);
      }
    };
    const update = () => {
      const active = fine.matches && !reduce.matches;
      el.setAttribute("data-magnet", active ? "on" : "off");
      listen(active && inView);
      if (!active) {
        cancelAnimationFrame(raf);
        raf = 0;
        x = y = 0;
        el.style.transform = "";
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      invalidate();
      if (!inView) [px, py] = [-1e6, -1e6];
      update();
      if (!inView && !raf) raf = requestAnimationFrame(frame);
    });
    observer.observe(anchor);
    fine.addEventListener("change", update);
    reduce.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      fine.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
      listen(false);
      cancelAnimationFrame(raf);
      el.style.transform = "";
    };
  }, []);

  return <span className={className} data-magnet="off" ref={ref}>{children}</span>;
}
