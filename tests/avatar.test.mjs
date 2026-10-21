// Unit tests for lib/avatar (lane B8-L1): the load gate, the look/damping/turn math and the config shape.
// Run: npm test (node --test, native type stripping; the lib/avatar files have no imports).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const { avatarGate, WIDE_QUERY, FINE_POINTER_QUERY, NEAR_ROOT_MARGIN, GREET_THRESHOLD } = await import("../lib/avatar/gate.ts");
const { DEG, clamp, damp, lookAt, splitLook, easeInOutCubic, turnYaw, frameDelta } = await import("../lib/avatar/motion.ts");
const { avatarConfig } = await import("../lib/avatar/config.ts");

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);
const root = new URL("../", import.meta.url);

/* ---------------------------------------------------------------- gate */

const allowed = { wide: true, reducedMotion: false, saveData: false, near: true, webgl2: true };

test("gate: loads only when wide, motion allowed, data saving off, near and WebGL2", () => {
  assert.equal(avatarGate(allowed), "load");
});

test("gate: phones, reduced motion and save-data keep the poster whatever else is true", () => {
  for (const off of [{ wide: false }, { reducedMotion: true }, { saveData: true }]) {
    for (const near of [true, false]) {
      for (const webgl2 of [true, false, null]) assert.equal(avatarGate({ ...allowed, ...off, near, webgl2 }), "poster", JSON.stringify({ off, near, webgl2 }));
    }
  }
});

test("gate: waits until near, probes WebGL2 only when near, and no WebGL2 means poster", () => {
  assert.equal(avatarGate({ ...allowed, near: false, webgl2: null }), "wait");
  assert.equal(avatarGate({ ...allowed, near: false, webgl2: true }), "wait");
  assert.equal(avatarGate({ ...allowed, webgl2: null }), "probe");
  assert.equal(avatarGate({ ...allowed, webgl2: false }), "poster");
});

test("gate constants: desktop breakpoint, fine pointer, no look-ahead margin, half-visible greeting", () => {
  assert.equal(WIDE_QUERY, "(min-width: 1024px)");
  assert.match(FINE_POINTER_QUERY, /pointer: fine/);
  assert.match(FINE_POINTER_QUERY, /hover: hover/);
  // The stage sits 128px (14%) below the fold at 1440x900: any look-ahead past that loads three on page load.
  assert.equal(NEAR_ROOT_MARGIN, "0px");
  assert.ok(GREET_THRESHOLD > 0 && GREET_THRESHOLD <= 1);
});

/* ---------------------------------------------------------------- motion math */

test("clamp: bounds, passthrough and NaN", () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.25, 0, 1), 0.25);
  assert.equal(clamp(Number.NaN, -1, 1), -1);
});

test("damp: approaches the target, never overshoots, and is frame-rate independent", () => {
  let a = 0;
  for (let i = 0; i < 60; i++) {
    const next = damp(a, 1, 7, 1 / 60);
    assert.ok(next > a && next < 1);
    a = next;
  }
  close(a, 1 - Math.exp(-7), 1e-12);
  let b = 0;
  for (let i = 0; i < 120; i++) b = damp(b, 1, 7, 1 / 120);
  close(a, b, 1e-12);
  assert.equal(damp(0.3, 1, 7, 0), 0.3);
  assert.equal(damp(0.3, 1, 7, -1), 0.3);
  assert.equal(damp(0.3, 1, 0, 0.1), 0.3);
  close(damp(0.3, 1, 1e9, 0.016), 1);
});

test("lookAt: centre is zero, direction signs, clamped to the limits at and beyond the reach", () => {
  const at = (px, py) => lookAt(px, py, 500, 300, 400, 300, 25, 15);
  const zero = at(500, 300);
  close(zero.yaw, 0);
  close(zero.pitch, 0);
  assert.ok(at(700, 300).yaw > 0, "pointer right turns toward screen right");
  assert.ok(at(300, 300).yaw < 0);
  assert.ok(at(500, 500).pitch > 0, "pointer below looks down");
  assert.ok(at(500, 100).pitch < 0);
  close(at(900, 300).yaw, 25 * DEG);
  close(at(5000, -5000).yaw, 25 * DEG);
  close(at(5000, -5000).pitch, -15 * DEG);
  close(at(-5000, 5000).yaw, -25 * DEG);
  close(at(-5000, 5000).pitch, 15 * DEG);
  close(at(700, 450).yaw, 12.5 * DEG);
  close(at(700, 450).pitch, 7.5 * DEG);
});

test("lookAt: a zero reach does not divide by zero", () => {
  const l = lookAt(10, 10, 0, 0, 0, 0, 25, 15);
  assert.ok(Number.isFinite(l.yaw) && Number.isFinite(l.pitch));
  close(l.yaw, 25 * DEG);
});

test("splitLook: neck and head shares add up to the whole look", () => {
  const look = { yaw: 0.4, pitch: -0.2 };
  const { neck, head } = splitLook(look, 0.4);
  close(neck.yaw + head.yaw, look.yaw);
  close(neck.pitch + head.pitch, look.pitch);
  close(neck.yaw, 0.16);
  close(splitLook(look, 2).head.yaw, 0);
  close(splitLook(look, -1).head.yaw, 0.4);
});

test("easeInOutCubic and turnYaw: endpoints, midpoint, monotonic, clamped", () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  close(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(-1), 0);
  assert.equal(easeInOutCubic(2), 1);
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const v = easeInOutCubic(i / 100);
    assert.ok(v >= prev);
    prev = v;
  }
  close(turnYaw(0, 0.9, -0.5, 0), -0.5);
  close(turnYaw(0.45, 0.9, -0.5, 0), -0.25);
  close(turnYaw(0.9, 0.9, -0.5, 0), 0);
  close(turnYaw(5, 0.9, -0.5, 0), 0);
  close(turnYaw(0.1, 0, -0.5, 0), 0);
});

test("frameDelta: seconds, never negative, capped after a long pause", () => {
  close(frameDelta(1016, 1000), 0.016);
  assert.equal(frameDelta(1000, 1000), 0);
  assert.equal(frameDelta(900, 1000), 0);
  assert.equal(frameDelta(60_000, 1000), 0.1);
});

/* ---------------------------------------------------------------- config */

test("config: shape, public paths and limits", () => {
  const c = avatarConfig;
  for (const path of [c.src, c.poster.avif, c.poster.webp]) assert.match(path, /^\/avatar\/[\w.-]+$/);
  assert.match(c.src, /\.glb$/);
  assert.ok(["meshopt", "none"].includes(c.decoder));
  assert.equal(c.poster.width / c.poster.height, 4 / 5, "the stage box is 4:5");
  assert.ok(c.scale > 0);
  assert.equal(c.position.length, 3);
  assert.equal(c.camera.position.length, 3);
  assert.equal(c.camera.target.length, 3);
  assert.ok(c.camera.fov > 0 && c.camera.fov < 90);
  assert.ok(Math.abs(c.rotationY) <= Math.PI && Math.abs(c.greetRotationY) <= Math.PI);
  for (const name of [c.clips.idle, c.clips.wave, c.poster.clip, c.headBone, c.neckBone]) assert.ok(typeof name === "string" && name.length > 0);
  assert.ok(c.poster.time >= 0);
  assert.equal(c.look.maxYawDeg, 25);
  assert.equal(c.look.maxPitchDeg, 15);
  assert.ok(c.look.neckShare >= 0 && c.look.neckShare <= 1);
});

test("config: matches artifacts/v3/avatar/avatar.config.json, which renders the poster", () => {
  const src = JSON.parse(readFileSync(new URL("../artifacts/v3/avatar/avatar.config.json", root), "utf8"));
  const c = avatarConfig;
  assert.equal(c.src, src.src);
  // decoder deliberately differs: the artifact is meshopt, the shipped file is quantize-only (CSP, see config.ts).
  assert.deepEqual({ avif: c.poster.avif, webp: c.poster.webp, width: c.poster.width, height: c.poster.height, clip: c.poster.clip, time: c.poster.time },
    { avif: src.poster.avif, webp: src.poster.webp, width: src.poster.width, height: src.poster.height, clip: src.poster.clip, time: src.poster.time });
  assert.equal(c.scale, src.scale);
  assert.deepEqual([...c.position], src.position);
  assert.equal(c.rotationY, src.rotationY);
  assert.deepEqual({ fov: c.camera.fov, position: [...c.camera.position], target: [...c.camera.target] }, src.camera);
  assert.equal(c.clips.idle, src.clips.idle);
  assert.equal(c.clips.wave, src.clips.wave);
  assert.equal(c.headBone, src.headBone);
  assert.equal(c.neckBone, src.neckBone);
});

test("config: the shipped GLB's compression matches the decoder setting (meshopt only with decoder meshopt)", () => {
  const glb = readFileSync(new URL(`public${avatarConfig.src}`, root));
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
  const jsonLength = glb.readUInt32LE(12);
  assert.equal(glb.toString("ascii", 16, 20), "JSON");
  const gltf = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength));
  const used = gltf.extensionsUsed ?? [];
  const meshopt = used.includes("EXT_meshopt_compression") || used.includes("KHR_meshopt_compression");
  assert.equal(meshopt, avatarConfig.decoder === "meshopt");
  assert.ok(!used.includes("KHR_draco_mesh_compression"), "no Draco decoder is wired");
  const names = gltf.animations.map((a) => a.name);
  for (const clip of [avatarConfig.clips.idle, avatarConfig.clips.wave, avatarConfig.poster.clip]) assert.ok(names.includes(clip), clip);
  const nodes = gltf.nodes.map((n) => n.name);
  assert.ok(nodes.includes(avatarConfig.headBone) && nodes.includes(avatarConfig.neckBone));
});

test("config: the files exist in public/ within budget (GLB <= 1.5 MB, posters <= 80 KB)", () => {
  const size = (path) => statSync(new URL(`public${path}`, root)).size;
  assert.ok(size(avatarConfig.src) <= 1.5 * 1024 * 1024);
  assert.ok(size(avatarConfig.poster.avif) <= 80 * 1024);
  assert.ok(size(avatarConfig.poster.webp) <= 80 * 1024);
});
