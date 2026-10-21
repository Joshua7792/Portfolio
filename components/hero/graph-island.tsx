"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/scroll/use-reduced-motion";

type Nav = Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };

/** SCORE.md §5.2 fallbacks: saveData, deviceMemory ≤ 2 or no Canvas 2D keep the static poster. */
function canRun(): boolean {
  const nav = navigator as Nav;
  if (!document.documentElement.classList.contains("motion")) return false;
  if (nav.connection?.saveData) return false;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) return false;
  return typeof CanvasRenderingContext2D !== "undefined";
}

const PHONE = "(max-width: 767px)";

/**
 * The hero canvas (TECH.md §3 "Systems graph"). Renders an empty, transparent <canvas> over the server poster. When
 * motion is allowed, it loads the renderer with a dynamic import() after the page is idle (requestIdleCallback, 1.2s
 * timeout) so the graph never competes with the LCP, then the renderer fades the canvas in over the poster. The phone
 * breakpoint picks the phone network (same rule as the poster's CSS); crossing it restarts with the other one, also
 * while the first import is still in flight (the renderer then starts with the variant current at resolution).
 * A failed import keeps the static poster, which is the designed fallback.
 */
export function GraphIsland({ className }: { className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (reduced || !canvas || !canRun()) return;
    const phone = window.matchMedia(PHONE);
    let stop: (() => void) | null = null;
    let disposed = false, requested = false;
    const start = () => {
      requested = true;
      import("./graph-canvas")
        .then(({ startGraph }) => {
          if (disposed) return;
          stop?.();
          stop = startGraph(canvas, { phone: phone.matches });
        })
        .catch(() => {
          // Chunk failed to load (offline, deploy skew): the server poster stays, which is the no-JS look.
        });
    };
    const hasIdle = "requestIdleCallback" in window;
    const idle = hasIdle ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 300);
    const onBreakpoint = () => { if (requested) start(); };
    phone.addEventListener("change", onBreakpoint);
    return () => {
      disposed = true;
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      phone.removeEventListener("change", onBreakpoint);
      stop?.();
      stop = null;
    };
  }, [reduced]);

  return <canvas className={className} ref={ref} />;
}
