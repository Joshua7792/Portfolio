"use client";

import { useEffect } from "react";
import { startActs } from "./acts";

/**
 * Mounts the act runtime for the page it is rendered in (home only). Renders nothing. Unmounting (route change)
 * destroys the runtime; startActs destroys any previous instance first, so StrictMode's double effect and
 * back-and-forth navigation still leave exactly one alive.
 */
export function ScrollActs() {
  useEffect(() => {
    const root = document.getElementById("main") ?? document.body;
    const runtime = startActs({ root, win: window });
    return () => runtime.destroy();
  }, []);
  return null;
}
