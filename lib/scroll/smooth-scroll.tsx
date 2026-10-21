"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { motion } from "@/lib/motion";
import { devCount, requestTick, setScrollTo } from "./acts";

const REDUCE = "(prefers-reduced-motion: reduce)";
const FINE = "(pointer: fine)";

/**
 * Site-wide wheel smoothing (TECH.md §3). Lenis exists only while motion is allowed (html.motion, i.e. no
 * prefers-reduced-motion) and the pointer is fine; it is created and destroyed live as either changes. Touch and
 * keyboard scrolling stay native. Its scroll event drives the act runtime's tick.
 */
export function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const html = document.documentElement;
    const reduce = window.matchMedia(REDUCE);
    const fine = window.matchMedia(FINE);

    function start() {
      if (lenisRef.current) return;
      const lenis = new Lenis({ ...motion.lenis, autoRaf: true });
      lenis.on("scroll", requestTick);
      setScrollTo((y) => lenis.scrollTo(y, { immediate: true, force: true }));
      lenisRef.current = lenis;
      devCount(window, "lenis", 1);
    }
    function stop() {
      const lenis = lenisRef.current;
      if (!lenis) return;
      lenisRef.current = null;
      setScrollTo(null);
      lenis.destroy();
      devCount(window, "lenis", -1);
    }
    function sync() {
      const wanted = !reduce.matches && html.classList.contains("js") && fine.matches;
      if (wanted) start();
      else stop();
    }

    sync();
    reduce.addEventListener("change", sync);
    fine.addEventListener("change", sync);
    return () => {
      reduce.removeEventListener("change", sync);
      fine.removeEventListener("change", sync);
      stop();
    };
  }, []);

  // Back/forward must keep the position the browser restores, so remember which path a history traversal targets.
  // popstate fires before the router commits the new pathname. A wheel glide still in flight would ignore the
  // browser's restore and carry on to its old target (measured: Back within ~1 s of a wheel landed at 600, not 6000),
  // so stop it; stop() + start() is Lenis's public way to drop the glide and resync to the native position.
  const traversedTo = useRef<string | null>(null);
  const previousPath = useRef<string | null>(null);
  useEffect(() => {
    const onPopState = () => {
      traversedTo.current = window.location.pathname;
      const lenis = lenisRef.current;
      if (lenis) { lenis.stop(); lenis.start(); }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // A push navigation to a new path starts at the top: the router already scrolled there, so bring Lenis's own target
  // along or it glides back. Never on first mount (a reload keeps its restored position), never on a history
  // traversal (the browser restores it), never with a hash (the anchor decides).
  useEffect(() => {
    const previous = previousPath.current;
    previousPath.current = pathname;
    if (previous === null || previous === pathname) return; // first mount, or StrictMode re-running it
    const traversal = traversedTo.current === pathname;
    traversedTo.current = null;
    if (traversal || window.location.hash) return;
    lenisRef.current?.scrollTo(0, { immediate: true, force: true });
  }, [pathname]);

  return null;
}
