// Language bytes for every public repo the portfolio cards link to (PLAN.md §2.5, lane P8-L3).
// Usage (from code/): node scripts/fetch-repo-stats.mjs
// Reads the "code" actions in content/site.ts, calls GET /repos/<owner>/<repo>/languages for each, and writes
// content/repo-stats.json (committed; the site never calls GitHub at build or run time). The token comes from
// GITHUB_TOKEN or `gh auth token` and lives only in this process: it is never printed or written to disk.
// A failed repo (HTTP error, network error or timeout) is logged and the rest still run; any failure leaves the JSON
// unchanged and exits 1 with a summary. A rejected token (401) is dropped and the run continues unauthenticated.
import { execFileSync } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";
import { readSiteData } from "./lib/site-data.mjs";

const OWNER = "Joshua7792";
const root = new URL("../", import.meta.url);
const site = readSiteData(root);

const repoUrls = site.work.rails.flatMap((rail) => rail.cards.flatMap((card) => card.actions))
  .filter((action) => action.kind === "code").map((action) => action.href);
const repos = [...new Set(repoUrls.map((href) => new URL(href).pathname.slice(1)))].sort();
// Stats are keyed by repo name alone (lib/rails.ts repoName), which is only unique under one owner.
const foreign = repos.filter((fullName) => fullName.split("/")[0] !== OWNER);
if (foreign.length) {
  process.stderr.write(`Card repos outside ${OWNER}: ${foreign.join(", ")}. Key the stats by owner/repo first.\n`);
  process.exit(1);
}

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const headers = { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "portfolio-repo-stats" };
const auth = token();
if (auth) headers.authorization = `Bearer ${auth}`;

/** One languages call. Returns { bytes } or { error } with a printable reason; never throws. */
async function languages(fullName) {
  let response;
  try {
    response = await fetch(`https://api.github.com/repos/${fullName}/languages`, { headers, signal: AbortSignal.timeout(20000) });
  } catch (error) {
    const reason = error?.name === "TimeoutError" ? "timeout after 20 s" : `network error (${error?.cause?.code ?? error?.message ?? error})`;
    return { error: reason };
  }
  if (response.status === 401 && headers.authorization) {
    delete headers.authorization;
    process.stderr.write("token rejected (401); continuing unauthenticated (60 requests per hour)\n");
    return languages(fullName);
  }
  if (!response.ok) {
    const limited = (response.status === 403 || response.status === 429) && response.headers.get("x-ratelimit-remaining") === "0";
    return { error: limited ? `${response.status} rate limited (resets ${response.headers.get("x-ratelimit-reset") ?? "?"})` : String(response.status) };
  }
  return { bytes: await response.json() };
}

const result = {};
const failed = [];
for (const fullName of repos) {
  const { bytes, error } = await languages(fullName);
  if (error) {
    failed.push(`${fullName}: ${error}`);
    process.stderr.write(`FAIL ${fullName}: ${error}\n`);
    continue;
  }
  // Sorted by bytes, largest first, so the JSON diff stays stable between runs.
  result[fullName.split("/")[1]] = Object.fromEntries(Object.entries(bytes).sort(([, a], [, b]) => b - a));
  process.stdout.write(`ok   ${fullName} (${Object.keys(bytes).length} languages)\n`);
}

if (failed.length) {
  process.stderr.write(`${failed.length} of ${repos.length} repo(s) failed; content/repo-stats.json left unchanged:\n  ${failed.join("\n  ")}\n`);
  process.exit(1);
}

const output = {
  $about: "Bytes per language from the GitHub languages API, one entry per public repo a portfolio card links to. Regenerate with node scripts/fetch-repo-stats.mjs.",
  fetchedAt: new Date().toISOString().slice(0, 10),
  repos: result,
};
// Temp file then rename, so an interrupted write never leaves a half-written JSON behind.
const target = new URL("content/repo-stats.json", root);
const temp = new URL("content/repo-stats.json.tmp", root);
writeFileSync(temp, `${JSON.stringify(output, null, 2)}\n`);
renameSync(temp, target);
process.stdout.write(`wrote content/repo-stats.json: ${Object.keys(result).length} repos\n`);
