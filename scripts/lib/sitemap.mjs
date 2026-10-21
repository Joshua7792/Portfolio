// Shared by check-links.mjs and check-a11y.mjs: the routes a gate crawls come from /sitemap.xml, and the case-study
// links on / must match the sitemap's /work/ entries exactly (a card linking a missing case, or an unlinked case page,
// fails the gate instead of being skipped).

/** Pathnames listed in BASE/sitemap.xml. Throws on a non-2xx answer or an empty sitemap. */
export async function readSitemap(base) {
  const res = await fetch(`${base}/sitemap.xml`);
  if (!res.ok) throw new Error(`${base}/sitemap.xml answered ${res.status}`);
  const paths = [...(await res.text()).matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  if (paths.length === 0) throw new Error(`${base}/sitemap.xml lists no URLs`);
  return paths;
}

/** Case-study slugs linked from the home page HTML (href="/work/<slug>"), sorted and unique. */
export function caseSlugsOnHome(html) {
  return [...new Set([...html.matchAll(/href="\/work\/([a-z0-9-]+)"/g)].map((m) => m[1]))].sort();
}

/** Compares the home links with the sitemap. `ok` is false when either list is empty or they differ. */
export function compareCases(homeHtml, sitemapPaths) {
  const linked = caseSlugsOnHome(homeHtml);
  const mapped = sitemapPaths.filter((path) => path.startsWith("/work/")).map((path) => path.slice("/work/".length)).sort();
  return { ok: mapped.length > 0 && linked.join() === mapped.join(), linked, mapped, demos: sitemapPaths.filter((path) => path.startsWith("/demo/")) };
}
