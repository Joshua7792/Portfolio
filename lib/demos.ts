import { assetExists } from "@/lib/assets";
import { DEMO_FILES } from "@/lib/rails";

/*
 * Build-time demo checks. A demo page and every link to it exist only when its static build is in public/ (a missing
 * build hides the Run demo action instead of linking a 404).
 */

/** The public file a demo page frames, or null for an unknown demo path. */
export function demoFile(href: string): string | null {
  return Object.hasOwn(DEMO_FILES, href) ? DEMO_FILES[href] : null;
}

/** True when `href` (e.g. "/demo/jacobs-platform") is a known demo whose build output exists. */
export function demoAvailable(href: string | null): href is string {
  const file = href ? demoFile(href) : null;
  return Boolean(file && assetExists(file));
}

/** Every demo page that can be served right now, for the sitemap. */
export function availableDemos(): string[] {
  return Object.keys(DEMO_FILES).filter((href) => demoAvailable(href));
}
