# Fonts

`bricolage-grotesque-subset.woff2` is Bricolage Grotesque (SIL OFL 1.1, see `OFL.txt`), variable on `opsz` 12-96,
`wght` 200-800 and `wdth` 75-100, cut down to the glyphs the site renders: 95.3 KB (with á é since 2026-10-21) instead of the 131 KB latin file
Google serves. Every axis and OpenType feature is kept.

Source: the latin woff2 that `next/font/google` downloaded for
`Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz", "wdth"] })` (2026-10-21).

Rebuild (fonttools + brotli):

```
pyftsubset <source>.woff2 --flavor=woff2 --layout-features='*' --output-file=bricolage-grotesque-subset.woff2 \
  --unicodes="U+0020-007E,U+00A0,U+00A7,U+00A9,U+00AB,U+00B1,U+00B7,U+00BB,U+00D7,U+00E1,U+00E9,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+2192,U+2212,U+2264,U+2265"
```

New copy with a character outside that list fails `tests/font-subset.test.mjs`: add the code point to the list here
and in the test, then rebuild the file.
