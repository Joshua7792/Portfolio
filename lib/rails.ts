/*
 * Pure helpers for the portfolio rails (lane P8-L3). No imports on purpose: node:test loads this file directly with
 * native type stripping (tests/rails.test.mjs), and the card component calls the same functions at build time.
 */

/** Bytes per language for each repo, as content/repo-stats.json stores them. */
export type RepoBytes = Record<string, Record<string, number>>;
export type LanguageShare = { language: string; percent: number };
type ActionLike = { kind: string; href?: string };

/**
 * Each demo page (/demo/<slug>) and the static build it frames; a demo action shows only when that file exists. The job
 * hazard analysis app has no live demo (Joshua, 2026-10-21): its case page shows a recorded walkthrough instead.
 */
export const DEMO_FILES: Readonly<Record<string, string>> = {
  "/demo/jacobs-platform": "/demo/jacobs-platform/index.html",
};

/** "https://github.com/owner/repo" -> "repo". */
export function repoName(href: string): string {
  return new URL(href).pathname.split("/").filter(Boolean)[1] ?? "";
}

/** The repos a card's code actions point at, in action order. */
export function cardRepos(actions: readonly ActionLike[]): string[] {
  return actions.flatMap((action) => (action.kind === "code" && action.href ? [repoName(action.href)] : []));
}

/**
 * Language shares across a card's repos, largest first. Shares are rounded to one decimal; beyond `top` languages the
 * rest fold into "Other". Repos with no language data (write-up only) add nothing; no data at all returns [].
 */
export function languageShares(stats: RepoBytes, repos: readonly string[], top = 3): LanguageShare[] {
  const totals = new Map<string, number>();
  for (const repo of repos) {
    for (const [language, bytes] of Object.entries(stats[repo] ?? {})) totals.set(language, (totals.get(language) ?? 0) + bytes);
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  if (sum === 0) return [];
  const sorted = [...totals].sort(([, a], [, b]) => b - a);
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((total, [, bytes]) => total + bytes, 0);
  const rows = rest > 0 ? [...head, ["Other", rest] as [string, number]] : head;
  return rows.map(([language, bytes]) => ({ language, percent: Math.round((bytes / sum) * 1000) / 10 }));
}

/** Drops demo actions whose build output is missing (`exists` receives the public path from DEMO_FILES). */
export function visibleActions<T extends ActionLike>(actions: readonly T[], exists: (publicPath: string) => boolean): T[] {
  return actions.filter((action) => {
    if (action.kind !== "demo") return true;
    const file = action.href ? DEMO_FILES[action.href] : undefined;
    return Boolean(file && exists(file));
  });
}
