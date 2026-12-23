// Tech stack tests (lane B8-L2): pyramid row computation and the sourced tile data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { pyramidRows, shallowRows, toRows } from "../components/sections/tech-stack-rows.ts";
import { techStack, techStackSchema } from "../content/tech-stack.ts";

const sum = (rows) => rows.reduce((a, b) => a + b, 0);
const nonIncreasing = (rows) => rows.every((size, i) => i === 0 || rows[i - 1] >= size);

test("pyramid rows: sum equals the tile count, widest first, no empty row (1, 7, 24, 31)", () => {
  for (const n of [1, 7, 24, 31, 32]) {
    const rows = pyramidRows(n);
    assert.equal(sum(rows), n, `n=${n}`);
    assert.ok(nonIncreasing(rows), `n=${n} ${rows}`);
    assert.ok(rows.every((size) => size >= 1), `n=${n} ${rows}`);
  }
  assert.deepEqual(pyramidRows(1), [1]);
  assert.deepEqual(pyramidRows(7), [4, 2, 1]);
  assert.deepEqual(pyramidRows(24), [8, 6, 5, 3, 2]);
  assert.deepEqual(pyramidRows(31), [9, 7, 6, 4, 3, 2]);
  assert.deepEqual(pyramidRows(0), []);
});

test("pyramid rows: maxPerRow adds rows until the widest row fits; bad input throws", () => {
  const rows = pyramidRows(31, 6);
  assert.equal(sum(rows), 31);
  assert.ok(rows[0] <= 6 && nonIncreasing(rows));
  assert.deepEqual(pyramidRows(3, 1), [1, 1, 1]);
  assert.throws(() => pyramidRows(-1));
  assert.throws(() => pyramidRows(2.5));
});

test("shallow rows: sum equals the count, each row at least two shorter, never a lone last tile", () => {
  assert.deepEqual(shallowRows(32, 4), [11, 9, 7, 5]);
  assert.deepEqual(shallowRows(31, 4), [11, 9, 7, 4]);
  for (let n = 24; n <= 32; n += 1) {
    const rows = shallowRows(n, 4);
    assert.equal(sum(rows), n, `n=${n}`);
    assert.ok(rows.every((size, i) => i === 0 || rows[i - 1] - size >= 2) && rows.at(-1) > 1, `n=${n} ${rows}`);
  }
  assert.deepEqual(shallowRows(7, 4), pyramidRows(7), "too few tiles: the default pyramid");
});

test("toRows keeps item order and matches the row sizes", () => {
  const items = Array.from({ length: 24 }, (_, i) => i);
  const rows = toRows(items);
  assert.deepEqual(rows.flat(), items);
  assert.deepEqual(rows.map((r) => r.length), pyramidRows(24));
});

test("data: schema parses, every tile group exists, names are unique, 24 to 32 tiles", () => {
  assert.doesNotThrow(() => techStackSchema.parse(techStack));
  const ids = new Set(techStack.groups.map((g) => g.id));
  assert.deepEqual([...ids], ["ai", "languages", "data", "business", "delivery"]);
  for (const tile of techStack.tiles) assert.ok(ids.has(tile.group), tile.name);
  for (const id of ids) assert.ok(techStack.tiles.some((t) => t.group === id), `group ${id} has tiles`);
  assert.equal(new Set(techStack.tiles.map((t) => t.name)).size, techStack.tiles.length);
  assert.ok(techStack.tiles.length >= 24 && techStack.tiles.length <= 32, String(techStack.tiles.length));
  const bad = structuredClone(techStack);
  bad.tiles[0].group = "nope";
  assert.equal(techStackSchema.safeParse(bad).success, false);
});

test("data: every icon file exists on disk and is recorded in the licence file", () => {
  const licence = readFileSync(new URL("../../artifacts/v3/stack-icons-licence.md", import.meta.url), "utf8");
  const files = techStack.tiles.filter((t) => "file" in t.icon).map((t) => t.icon.file);
  for (const file of files) {
    assert.ok(existsSync(new URL(`../public/stack/${file}.svg`, import.meta.url)), `${file}.svg`);
    assert.ok(licence.includes(`${file}.svg`), `${file}.svg is in the licence file`);
  }
  const onDisk = readdirSync(new URL("../public/stack/", import.meta.url)).filter((f) => f.endsWith(".svg"));
  assert.deepEqual(onDisk.sort(), [...new Set(files)].map((f) => `${f}.svg`).sort(), "no orphan icons");
});

test("data: no banned or unsourced tool names (D17, D26)", () => {
  const banned = /\b(erp|power ?bi|alluvial|aida|gcp|google cloud|terraform|kubernetes)\b/i;
  for (const tile of techStack.tiles) assert.ok(!banned.test(tile.name), tile.name);
  const required = ["Excel", "Word", "SharePoint", "Autodesk Construction Cloud", "Power Automate", "Microsoft 365 admin", "Primavera P6"];
  const business = techStack.tiles.filter((t) => t.group === "business").map((t) => t.name);
  assert.deepEqual(business, required);
  for (const tile of techStack.tiles) assert.ok(tile.name.length <= 30, `${tile.name} is a tile, not a sentence`);
});
