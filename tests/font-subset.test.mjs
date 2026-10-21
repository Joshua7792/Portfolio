// The display font is a self-hosted glyph subset (app/fonts/README.md). A character outside it renders in the Arial
// fallback, so every character the copy and the components can render must be in SUBSET, and the CSS role stacks must
// name the family next/font/local actually generates.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// Keep in sync with the pyftsubset --unicodes list in app/fonts/README.md.
const SUBSET = [[0x20, 0x7e], 0xa0, 0xa7, 0xa9, 0xab, 0xb1, 0xb7, 0xbb, 0xd7, 0xe1, 0xe9, 0x2013, 0x2014, 0x2018, 0x2019, 0x201c,
  0x201d, 0x2022, 0x2026, 0x2192, 0x2212, 0x2264, 0x2265];
const covered = (code) => SUBSET.some((entry) => (Array.isArray(entry) ? code >= entry[0] && code <= entry[1] : code === entry));

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const filesIn = (dir, ext) => readdirSync(new URL(dir, root), { recursive: true })
  .filter((name) => name.endsWith(ext)).map((name) => `${dir}/${name.replaceAll("\\", "/")}`);

test("every character in the copy and components is in the font subset", () => {
  const files = ["content/site.ts", "lib/cases.ts", ...filesIn("components", ".tsx"), ...filesIn("app", ".tsx")];
  const missing = [];
  for (const file of files) {
    for (const ch of read(file)) {
      const code = ch.codePointAt(0);
      // Whitespace controls (tab, newline) never reach a glyph.
      if (code >= 0x20 && !covered(code)) missing.push(`${file}: U+${code.toString(16).toUpperCase().padStart(4, "0")} ${ch}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test("the CSS role stacks name the family next/font/local generates", () => {
  const family = /const (\w+) = localFont\(/.exec(read("app/layout.tsx"))?.[1];
  assert.ok(family, "app/layout.tsx defines the display font with localFont");
  const css = read("app/globals.css");
  assert.match(css, new RegExp(`--font-display: "${family}", "Bricolage Display Fallback"`));
  assert.match(css, new RegExp(`--font-heading: "${family}", "Bricolage Heading Fallback"`));
});
