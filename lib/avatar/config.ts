/*
 * The About avatar (PLAN.md §2.3, D27). Every scene value lives here, so swapping the model is: drop a GLB and posters
 * in public/avatar/, then edit this object (artifacts/v3/avatar/SWAP.md). Values mirror artifacts/v3/avatar/avatar.config.json,
 * which render-poster.mjs reads, so the poster and the live stage frame the model identically.
 *
 * No imports on purpose: node:test loads this file directly with native type stripping (tests/avatar.test.mjs).
 */

export type Vec3 = readonly [number, number, number];

export type AvatarConfig = {
  /** GLB under public/. */
  src: string;
  /** "meshopt": the GLB uses EXT_meshopt_compression (needs the WASM decoder). "none": plain or KHR_mesh_quantization only. */
  decoder: "meshopt" | "none";
  /**
   * The static fallback, rendered by render-poster.mjs from `clip` at `time` seconds. The live stage opens on that exact
   * pose so the poster-to-canvas cross-fade shows no jump, then eases into the idle clip.
   */
  poster: { avif: string; webp: string; width: number; height: number; clip: string; time: number };
  /** Uniform scale that makes the idle pose about 1.8 units tall, and the offset that puts the feet on y = 0. */
  scale: number;
  position: Vec3;
  /** Rest yaw in radians (the poster's three-quarter pose). The greeting turns from here toward `greetRotationY`. */
  rotationY: number;
  greetRotationY: number;
  camera: { fov: number; position: Vec3; target: Vec3 };
  /** Clip names exactly as GLTFLoader reports them. Without a wave clip, set `wave` to the idle clip name. */
  clips: { idle: string; wave: string };
  /** three.js runtime bone names (GLTFLoader strips dots: "mixamorig:Head" becomes "mixamorigHead"). */
  headBone: string;
  neckBone: string;
  /** Pointer follow limits in degrees and the share of the turn the neck takes (the head takes the rest). */
  look: { maxYawDeg: number; maxPitchDeg: number; neckShare: number };
};

export const avatarConfig: AvatarConfig = {
  src: "/avatar/avatar.glb",
  // "none": the shipped GLB is KHR_mesh_quantization only. The site's CSP (next.config.ts) has no 'wasm-unsafe-eval',
  // so the meshopt WASM decoder is refused in production. Switch to "meshopt" only together with that CSP token.
  decoder: "none",
  poster: { avif: "/avatar/poster.avif", webp: "/avatar/poster.webp", width: 720, height: 900, clip: "Wave", time: 0.6 },
  scale: 0.4,
  position: [0, 0.008, 0],
  rotationY: -0.5,
  greetRotationY: 0,
  camera: { fov: 30, position: [0, 0.914, 4.8], target: [0, 0.864, 0] },
  clips: { idle: "Idle", wave: "Wave" },
  headBone: "Head",
  neckBone: "Neck",
  look: { maxYawDeg: 25, maxPitchDeg: 15, neckShare: 0.4 },
};
