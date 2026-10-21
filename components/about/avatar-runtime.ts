/*
 * The About avatar's three.js runtime (PLAN.md §2.3). Loaded only through a dynamic import() from avatar-stage.tsx, so
 * three.js is a lazy chunk that phones, reduced-motion visitors and no-WebGL2 browsers never request.
 *
 * Sequence: load the GLB, compile the shaders (compileAsync), render the first frame in the poster's exact pose so the
 * cross-fade shows no jump, and hold it. The first time half the stage is on screen, blend into Wave from its start while
 * turning toward the visitor, play it once, then settle into Idle. Head and neck follow a fine pointer within clamped angles, with damping.
 *
 * Frames (lib/avatar/activity.ts): the loop runs only while the stage is on screen, the tab is visible and something
 * moves. IDLE_HOLD_S after the wave, Idle slows to a still pose and the loop stops (WCAG 2.2.2); a pointer move wakes it
 * for head follow and it sleeps again POINTER_REST_S later. Drawing is capped at 60 fps on faster screens.
 * The returned function disposes everything; pass `releaseContext` when the canvas is leaving the page.
 */
import {
  ACESFilmicToneMapping, AnimationClip, AnimationMixer, DirectionalLight, Euler, HemisphereLight, LoopOnce, Mesh,
  PerspectiveCamera, Quaternion, Scene, SkinnedMesh, Vector3, WebGLRenderer,
  type AnimationAction, type Material, type Object3D, type Texture,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { advance, clipSpeed, greet, initialActivity, isAwake, paceFrame, pointerMoved, waveDone } from "@/lib/avatar/activity";
import type { AvatarConfig } from "@/lib/avatar/config";
import { FINE_POINTER_QUERY, GREET_THRESHOLD } from "@/lib/avatar/gate";
import { damp, frameDelta, lookAt, splitLook, turnYaw, type Look } from "@/lib/avatar/motion";

export type AvatarHooks = {
  /** The first frame is on the canvas: cross-fade from the poster. */
  onFirstFrame: () => void;
  /** Load, decode, compile or the context failed: the poster stays. The runtime has already cleaned up. */
  onError: () => void;
};

/** Seconds: the greeting turn, the blend into Wave and the blend back to Idle. */
const TURN = 0.9;
const WAVE_IN = 0.25;
const WAVE_OUT = 0.45;
/** Damping rate for the look (per second): settles in about half a second, so the head trails the pointer a little. */
const LOOK_RATE = 7;

/** Stops the avatar and frees its GPU resources. `releaseContext` also drops the canvas's WebGL context. */
export type StopAvatar = (releaseContext?: boolean) => void;

export function startAvatar(canvas: HTMLCanvasElement, stage: HTMLElement, config: AvatarConfig, hooks: AvatarHooks): StopAvatar {
  let disposed = false;
  let raf = 0;
  let visible = false;
  let lastMs = 0;
  let dueMs = 0;
  let activity = initialActivity();
  const cleanups: Array<() => void> = [];
  const listen = (target: EventTarget, type: string, fn: EventListener, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  // Same rig as render-poster.mjs, so the live model matches the poster's light.
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x1c2026, 1.4));
  const key = new DirectionalLight(0xfff6ea, 2.6);
  key.position.set(2.5, 4, 5);
  const fill = new DirectionalLight(0xffffff, 0.6);
  fill.position.set(-4, 1.5, 3);
  const rim = new DirectionalLight(0xeaf2ff, 2.2);
  rim.position.set(-2.5, 3, -4);
  scene.add(key, fill, rim);

  const camera = new PerspectiveCamera(config.camera.fov, config.poster.width / config.poster.height, 0.05, 100);
  camera.position.fromArray(config.camera.position);
  camera.lookAt(new Vector3().fromArray(config.camera.target));

  let model: Object3D | null = null;
  let mixer: AnimationMixer | null = null;
  let idle: AnimationAction | null = null;
  let wave: AnimationAction | null = null;
  let current: AnimationAction | null = null;
  let head: Object3D | undefined;
  let neck: Object3D | undefined;
  const baseHead = new Quaternion();
  const baseNeck = new Quaternion();
  let clock = 0;
  let greetRequested = false;
  let greetAt = -1;
  const look: Look = { yaw: 0, pitch: 0 };
  let lookTarget: Look = { yaw: 0, pitch: 0 };
  let pointer: { x: number; y: number } | null = null;

  const fade = (to: AnimationAction, seconds: number) => {
    if (current && current !== to) current.fadeOut(seconds);
    to.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(seconds).play();
    current = to;
  };

  // The canvas bleeds left of the 4:5 stage (CSS) so the waving hand is not cut off. The camera renders the left part of a
  // frame that is symmetric around the stage, so the figure sits exactly where the poster has it.
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const bleed = Math.max(w - stage.clientWidth, 0);
    renderer.setSize(w, h, false);
    camera.setViewOffset(w + bleed, h, 0, 0, w, h);
    camera.updateProjectionMatrix();
    // The loop is asleep: redraw the resting pose at the new size.
    if (model && !raf) {
      try { renderer.render(scene, camera); } catch { fail(); }
    }
  };

  // Extra rotation in the model's frame, converted to the bone's local frame: L' = P^-1 * M * E * M^-1 * P * L.
  const qParent = new Quaternion(), qModel = new Quaternion(), qExtra = new Quaternion(), qTmp = new Quaternion();
  const euler = new Euler(0, 0, 0, "YXZ");
  const turnBone = (bone: Object3D, base: Quaternion, l: Look) => {
    if (!model || !bone.parent) return;
    bone.parent.getWorldQuaternion(qParent);
    model.getWorldQuaternion(qModel);
    qExtra.setFromEuler(euler.set(l.pitch, l.yaw, 0));
    qTmp.copy(qParent).invert().multiply(qModel).multiply(qExtra).multiply(qModel.invert()).multiply(qParent).multiply(base);
    bone.quaternion.copy(qTmp);
  };

  const updateLookTarget = () => {
    if (!pointer) { lookTarget = { yaw: 0, pitch: 0 }; return; }
    const rect = stage.getBoundingClientRect();
    const root = document.documentElement;
    // The head sits in the upper third of the stage; the angle saturates half a viewport away from it.
    lookTarget = lookAt(pointer.x, pointer.y, rect.left + rect.width / 2, rect.top + rect.height * 0.3,
      root.clientWidth / 2, root.clientHeight / 2, config.look.maxYawDeg, config.look.maxPitchDeg);
  };

  const step = (dt: number) => {
    if (!model || !mixer) return;
    clock += dt;
    if (greetRequested && greetAt < 0) {
      greetAt = clock;
      const greeting = wave ?? idle;
      if (greeting) fade(greeting, WAVE_IN);
      activity = greet(activity);
      // No separate wave clip: the greeting is Idle itself, so the idle hold starts now.
      if (!wave) activity = waveDone(activity);
    }
    if (greetAt >= 0) model.rotation.y = turnYaw(clock - greetAt, TURN, config.rotationY, config.greetRotationY);

    // Restore the animated pose before the mixer runs: a clip without a head track would otherwise accumulate the look.
    if (head) head.quaternion.copy(baseHead);
    if (neck) neck.quaternion.copy(baseNeck);
    activity = advance(activity, dt);
    mixer.timeScale = clipSpeed(activity);
    mixer.update(dt);
    if (head) baseHead.copy(head.quaternion);
    if (neck) baseNeck.copy(neck.quaternion);

    updateLookTarget();
    look.yaw = damp(look.yaw, lookTarget.yaw, LOOK_RATE, dt);
    look.pitch = damp(look.pitch, lookTarget.pitch, LOOK_RATE, dt);
    const split = splitLook(look, neck ? config.look.neckShare : 0);
    if (neck) turnBone(neck, baseNeck, split.neck);
    if (head) turnBone(head, baseHead, split.head);
  };

  // A greeting that was requested but has not started yet needs frames, whatever the activity says.
  const wantsFrames = () => isAwake(activity) || (greetRequested && greetAt < 0);

  const frame = (now: number) => {
    raf = 0;
    if (disposed) return;
    const pace = paceFrame(now, dueMs);
    dueMs = pace.due;
    if (pace.draw) {
      try {
        step(frameDelta(now, lastMs || now));
        renderer.render(scene, camera);
      } catch {
        // Lost context mid-frame or a driver error: stop for good and let the poster take over.
        fail();
        return;
      }
      lastMs = now;
      // Asleep: the frame just drawn is the resting pose. resize() redraws it, run() wakes the loop.
      if (!wantsFrames()) return;
    }
    raf = window.requestAnimationFrame(frame);
  };

  const run = () => {
    const should = visible && !document.hidden && model !== null && wantsFrames();
    if (should && !raf) { lastMs = 0; dueMs = 0; raf = window.requestAnimationFrame(frame); }
    if (!should && raf) { window.cancelAnimationFrame(raf); raf = 0; }
  };

  const fail = () => {
    if (disposed) return;
    dispose();
    hooks.onError();
  };

  function dispose(releaseContext = false) {
    if (disposed) return;
    disposed = true;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    for (const off of cleanups.splice(0)) off();
    if (mixer && model) { mixer.stopAllAction(); mixer.uncacheRoot(model); }
    if (model) disposeTree(model);
    scene.clear();
    renderer.dispose();
    // Runs after dispose(), which removed three's own context-lost listener, so nothing is logged. Only when the canvas
    // is leaving the page: a canvas that stays (an effect re-run, a route kept in a hidden <Activity>) goes to the next
    // renderer, and a lost context cannot be reused.
    if (releaseContext) renderer.forceContextLoss();
    model = null;
    mixer = null;
  }

  // Off-screen or hidden tab: no frames. Greeting: once, the first time half the stage is visible.
  const onScreen = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    run();
  });
  onScreen.observe(stage);
  cleanups.push(() => onScreen.disconnect());
  const greetSeen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting && e.intersectionRatio >= GREET_THRESHOLD)) return;
    greetRequested = true;
    greetSeen.disconnect();
    run();
  }, { threshold: GREET_THRESHOLD });
  greetSeen.observe(stage);
  cleanups.push(() => greetSeen.disconnect());
  listen(document, "visibilitychange", run);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  cleanups.push(() => resizeObserver.disconnect());
  listen(canvas, "webglcontextlost", () => fail());

  // Pointer follow: fine pointers only, decided by a media query (and re-decided when it changes). Every pointer change
  // wakes the loop; it sleeps again once the look has settled (activity.ts POINTER_REST_S).
  const fine = window.matchMedia(FINE_POINTER_QUERY);
  const setPointer = (next: { x: number; y: number } | null) => {
    if (next === null && pointer === null) return;
    pointer = next;
    activity = pointerMoved(activity);
    run();
  };
  const onMove = (e: Event) => { const p = e as PointerEvent; setPointer({ x: p.clientX, y: p.clientY }); };
  const onLeave = (e: Event) => { if (!(e as PointerEvent).relatedTarget) setPointer(null); };
  const clearPointer = () => setPointer(null);
  const stopPointer = () => {
    window.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerout", onLeave);
    window.removeEventListener("blur", clearPointer);
    pointer = null;
  };
  let following = false;
  const syncPointer = () => {
    if (fine.matches === following) return;
    following = fine.matches;
    const opts = { passive: true } as const;
    if (following) {
      window.addEventListener("pointermove", onMove, opts);
      document.addEventListener("pointerout", onLeave, opts);
      window.addEventListener("blur", clearPointer);
    } else {
      stopPointer();
    }
  };
  syncPointer();
  fine.addEventListener("change", syncPointer);
  cleanups.push(() => { fine.removeEventListener("change", syncPointer); stopPointer(); following = false; });

  (async () => {
    // The canvas still holds a context that was force-lost: nothing would draw, so keep the poster.
    if (renderer.getContext().isContextLost()) throw new Error("avatar: WebGL context is lost");
    const loader = new GLTFLoader();
    if (config.decoder === "meshopt") {
      const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
      await MeshoptDecoder.ready;
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    const gltf = await loader.loadAsync(config.src);
    if (disposed) { disposeTree(gltf.scene); return; }

    const root = gltf.scene;
    root.scale.setScalar(config.scale);
    root.position.fromArray(config.position);
    root.rotation.set(0, config.rotationY, 0);
    scene.add(root);
    model = root;
    head = root.getObjectByName(config.headBone);
    neck = root.getObjectByName(config.neckBone);

    mixer = new AnimationMixer(root);
    const clip = (name: string) => AnimationClip.findByName(gltf.animations, name);
    const idleClip = clip(config.clips.idle);
    if (!idleClip) throw new Error(`avatar: no clip "${config.clips.idle}"`);
    idle = mixer.clipAction(idleClip);
    const waveClip = clip(config.clips.wave);
    if (waveClip && waveClip !== idleClip) {
      wave = mixer.clipAction(waveClip);
      wave.setLoop(LoopOnce, 1);
      wave.clampWhenFinished = true;
      mixer.addEventListener("finished", (e) => {
        if (e.action !== wave) return;
        if (idle) fade(idle, WAVE_OUT);
        activity = waveDone(activity);
      });
    }

    // Open on the poster's pose, paused, until the greeting. A clone, so it is its own action: the greeting then blends
    // from this pose into Wave's first frame instead of snapping the same action back to time 0.
    const posterClip = clip(config.poster.clip);
    if (posterClip) {
      const pose = mixer.clipAction(posterClip.clone());
      pose.play();
      pose.paused = true;
      pose.time = Math.min(config.poster.time, posterClip.duration);
      current = pose;
    } else {
      idle.play();
      current = idle;
    }
    mixer.update(0);
    if (head) baseHead.copy(head.quaternion);
    if (neck) baseNeck.copy(neck.quaternion);

    await renderer.compileAsync(scene, camera);
    if (disposed) return;
    resize();
    renderer.render(scene, camera);
    hooks.onFirstFrame();
    run();
  })().catch(fail);

  return dispose;
}

/** Frees every geometry, material and texture under `root`, and each skinned mesh's bone texture. */
function disposeTree(root: Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    if (node instanceof SkinnedMesh) node.skeleton.dispose();
    node.geometry.dispose();
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value && typeof value === "object" && (value as Texture).isTexture) (value as Texture).dispose();
      }
      material.dispose();
    }
  });
}
