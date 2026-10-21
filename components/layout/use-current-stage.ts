"use client";

import { useSyncExternalStore } from "react";

const ATTR = "data-sc-current";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [ATTR] });
  return () => observer.disconnect();
}

const read = () => document.documentElement.getAttribute(ATTR);

/**
 * The act that owns the viewport middle line, as published by the frozen act runtime on <html data-sc-current>.
 * Null on the server, before hydration, with no JS, and while the runtime is not running (every route but "/").
 */
export function useCurrentStage(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
