// Reads the typed content object out of content/site.ts without a TypeScript loader (site.ts is "server-only").
// The object is plain JSON passed to siteSchema.parse(...); this finds that call and walks to the matching close brace,
// skipping braces inside strings, so a reformat, a comment or an export after the object does not break the read.
import { readFileSync } from "node:fs";

const MARKER = "siteSchema.parse(";

/** The JSON text of the object passed to siteSchema.parse(...) in `source`. Throws when it cannot be found. */
export function extractSiteJson(source) {
  const call = source.indexOf(MARKER);
  if (call < 0) throw new Error(`content/site.ts: "${MARKER}" not found`);
  const start = source.indexOf("{", call + MARKER.length);
  if (start < 0) throw new Error("content/site.ts: no object after siteSchema.parse(");
  let depth = 0;
  let inString = false;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (ch === "\\") i += 1;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("content/site.ts: the content object never closes");
}

/** The parsed content object (unvalidated JSON; the zod schema runs in the app and in tests/schema.test.mjs). */
export function readSiteData(codeRoot = new URL("../../", import.meta.url)) {
  return JSON.parse(extractSiteJson(readFileSync(new URL("content/site.ts", codeRoot), "utf8")));
}
