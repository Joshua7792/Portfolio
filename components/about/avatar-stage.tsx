"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { avatarConfig } from "@/lib/avatar/config";
import { avatarGate, IDLE_FALLBACK_MS, IDLE_TIMEOUT_MS, NEAR_ROOT_MARGIN, WIDE_QUERY } from "@/lib/avatar/gate";
import { useReducedMotion } from "@/lib/scroll/use-reduced-motion";
import styles from "./avatar-stage.module.css";

type Nav = Navigator & { connection?: { saveData?: boolean } };

/** Server and hydration render: false, so the server HTML is the poster-only version (phones, no JS). */
function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** One throwaway context, released at once. Runs only when everything else already allows the 3D stage. */
function hasWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/**
 * The About avatar stage (PLAN.md §2.3). The server renders the poster (<picture>, fixed 4:5 box, so CLS 0) and an empty
 * canvas. On a wide screen, with motion allowed and data saving off, it waits until the stage enters the viewport
 * (NEAR_ROOT_MARGIN), checks WebGL2, then imports the three.js runtime when the page is idle. The runtime cross-fades the canvas
 * in over the poster after its first frame (data-live, opacity only). Phones, reduced motion, no WebGL2, a failed import
 * and no JS all keep the poster, which carries the alt text; the canvas is aria-hidden.
 */
export function AvatarStage({ alt, credit }: { alt: string; credit: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const wide = useMediaQuery(WIDE_QUERY);

  useEffect(() => {
    const stage = stageRef.current, canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const base = { wide, reducedMotion: reduced, saveData: Boolean((navigator as Nav).connection?.saveData) };
    if (avatarGate({ ...base, near: false, webgl2: null }) === "poster") return;

    let disposed = false;
    let stop: ((releaseContext?: boolean) => void) | null = null;
    let idleId = 0;
    const hasIdle = "requestIdleCallback" in window;
    const load = () => {
      import("./avatar-runtime")
        .then(({ startAvatar }) => {
          if (disposed) return;
          stop = startAvatar(canvas, stage, avatarConfig, {
            onFirstFrame: () => { stage.dataset.live = "true"; },
            onError: () => { delete stage.dataset.live; stop = null; },
          });
        })
        .catch(() => {
          // Chunk failed (offline, deploy skew): the poster stays, which is the designed fallback.
        });
    };
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      if (avatarGate({ ...base, near: true, webgl2: hasWebGL2() }) !== "load") return;
      idleId = hasIdle ? window.requestIdleCallback(load, { timeout: IDLE_TIMEOUT_MS }) : window.setTimeout(load, IDLE_FALLBACK_MS);
    }, { rootMargin: NEAR_ROOT_MARGIN });
    near.observe(stage);

    return () => {
      disposed = true;
      near.disconnect();
      if (hasIdle) window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
      // Passive cleanups run after React has removed the DOM, so a detached canvas means a real unmount: drop its WebGL
      // context now instead of waiting for GC. A canvas still in the document (deps changed, or the route is kept in a
      // hidden <Activity> by cacheComponents) keeps its context for the next run.
      stop?.(!canvas.isConnected);
      stop = null;
      delete stage.dataset.live;
    };
  }, [reduced, wide]);

  const { poster } = avatarConfig;
  return (
    <figure className={styles.figure}>
      <div className={styles.stage} ref={stageRef}>
        <span aria-hidden="true" className={styles.ground} />
        {/* A hand-tuned AVIF/WebP pair with alpha; next/image would re-encode it. Fixed width/height keep CLS at 0. */}
        <picture>
          <source srcSet={poster.avif} type="image/avif" />
          <img alt={alt} className={styles.poster} decoding="async" height={poster.height} loading="lazy" src={poster.webp} width={poster.width} />
        </picture>
        <canvas aria-hidden="true" className={styles.canvas} ref={canvasRef} />
      </div>
      <figcaption className={`t-label ${styles.credit}`}>{credit}</figcaption>
    </figure>
  );
}
