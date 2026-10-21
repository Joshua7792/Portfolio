import { dotClearance } from "@/lib/graph/clearance";
import { ambientAllowed, clockStep, shouldRest } from "@/lib/graph/idle";
import { buildGraph } from "@/lib/graph/layout";
import { hubParents, litRoute, pointAlong, routeTo } from "@/lib/graph/routes";
import { edgeGroups, fitSlice, nearestNode, POINTER, stepPointer, writeFrame, type Fit } from "@/lib/graph/scene";
import { motion } from "@/lib/motion";
import { subscribe } from "@/lib/scroll/acts";

/**
 * Canvas 2D renderer of the hero graph (SCORE.md §5.2 / §5.3). Loaded by graph-island.tsx with a dynamic import(), so
 * it is its own chunk. Draws the same network as the server poster from the same pure modules; frame 0 is the poster.
 *
 * Budget rules (§5.3): DPR capped at 2; typed arrays allocated once, nothing allocated per frame; edges stroked in at
 * most 4 alpha buckets per tier; the loop runs only while the hero is on screen and the tab is visible, and it rests
 * (desktop and phones) once nothing has happened for 4.5s and no pulse is in flight (lib/graph/idle.ts, WCAG 2.2.2).
 * Phones cap at 30fps. No layout reads per frame: sizes come from the ResizeObserver, the field's page offset is cached
 * on resize and on pointer entry, and the frame only adds the current scroll to it.
 */

type DevSc = {
  runtimes: number;
  lenis: number;
  graphFrames?: number;
  graphFirstFrame?: { variant: string; points: Array<[number, number]> };
  graphStats?: () => { frames: number; p95: number; max: number; nodes: number; samples: number };
};
const DEV = process.env.NODE_ENV !== "production";
const devSc = (): DevSc => {
  const host = window as unknown as { __sc?: DevSc };
  return (host.__sc ??= { runtimes: 0, lenis: 0 });
};

const PULSE_FADE_MS = 600;
const PHONE_FRAME_MS = 1000 / 30 - 1;
const FADE_IN_MS = 420;
const GLOW_RATE = 0.2;
const EXIT_DIM = 0.6;
const DOT_RADIUS = 2.5;
const BOX_REMEASURE_MS = 1000;
const MAX_BOXES = 64;

export function startGraph(canvas: HTMLCanvasElement, { phone }: { phone: boolean }): () => void {
  const ctx = canvas.getContext("2d");
  const field = canvas.parentElement;
  const section = canvas.closest("section");
  if (!ctx || !field || !section) return () => {};
  const layer = section.querySelector<HTMLElement>("[data-graph-layer]");
  const posters = section.querySelector<HTMLElement>("[data-graph-posters]");
  const glow = section.querySelector<HTMLElement>("[data-graph-glow]");

  const graph = buildGraph(phone ? "phone" : "desktop");
  const n = graph.nodes.length;
  const parents = hubParents(graph);
  const groups = edgeGroups(graph).map((group) => ({ alpha: group.alpha, edges: Uint16Array.from(group.edges) }));
  const far = Uint16Array.from(graph.nodes.flatMap((node, i) => (node.tier === 0 ? [i] : [])));
  const near = Uint16Array.from(graph.nodes.flatMap((node, i) => (node.tier === 1 && i !== graph.hub ? [i] : [])));
  const radius = Float32Array.from(graph.nodes, (node) => node.r);
  const root = getComputedStyle(document.documentElement);
  const color = (name: string) => root.getPropertyValue(name).trim();
  const ink = { line: color("--line-strong"), faint: color("--ink-faint"), soft: color("--ink-soft"), accent: color("--accent") };
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const ambientMs = phone ? motion.graph.ambientMsPhone : motion.graph.ambientMs;
  const speed = motion.graph.pulsePxPerSecond / 1000;

  const base = new Float32Array(2 * n);
  const disp = new Float32Array(2 * n);
  const pos = new Float32Array(2 * n);
  const routePts = new Float32Array(2 * n);
  const head = new Float32Array(2);
  const route = new Int16Array(n);
  const samples = new Float32Array(300);
  const boxes = new Float32Array(4 * MAX_BOXES);
  let boxCount = 0, boxesAt = -Infinity;

  let fit: Fit = { s: 1, ox: 0, oy: 0 };
  let width = 0, height = 0, dpr = 1;
  let visible = false, hidden = document.hidden, stopped = false;
  let raf = 0, first = true, clock = 0, lastDraw = 0, lastInteraction = performance.now();
  let fieldLeft = 0, fieldTop = 0;
  let pointerX = 0, pointerY = 0, pointerActive = false, tapPending = false, lastSource = -1, lastRouteAt = -Infinity;
  let routeLen = 0, pulseStart = 0, pulseArrived = -1, pulseStrength = 1, nextAmbient = 0;
  let glowX = 0, glowY = 0, layerOpacity = 1, frames = 0, sampleCount = 0;
  let fadeTimer = 0;

  /** Light `nodes` (a route to the hub) and send one pulse along it. */
  const startPulse = (nodes: number[], strength: number, now: number) => {
    if (nodes.length < 2) return;
    routeLen = nodes.length;
    nodes.forEach((node, k) => { route[k] = node; });
    pulseStart = now;
    measureBoxes(now);
    pulseArrived = -1;
    pulseStrength = strength;
    nextAmbient = now + ambientMs;
  };
  const pulseLive = (now: number) => routeLen > 0 && (pulseArrived < 0 || now - pulseArrived < PULSE_FADE_MS);

  function draw(now: number, t: number) {
    const scrollY = window.scrollY;
    writeFrame(graph, fit, t, scrollY, base);
    let moving = false;
    if (fine || tapPending) {
      let lx = pointerX, ly = pointerY;
      if (pointerActive || tapPending) {
        lx -= fieldLeft - window.scrollX;
        ly -= fieldTop - scrollY;
      }
      moving = stepPointer(graph, base, disp, lx, ly, pointerActive);
      if (pointerActive) {
        const source = nearestNode(base, n, lx, ly, POINTER.sourceReach);
        if (source >= 0 && source !== graph.hub && source !== lastSource && now - lastRouteAt >= POINTER.minGapMs) {
          startPulse(routeTo(parents, source), 1, now);
          lastRouteAt = now;
        }
        lastSource = source;
      }
      if (tapPending) {
        tapPending = false;
        const source = nearestNode(base, n, lx, ly);
        if (source >= 0 && source !== graph.hub) startPulse(routeTo(parents, source), 1, now);
      }
      if (glow && fine) {
        const tx = pointerActive ? (lx - width / 2) * GLOW_RATE : 0, ty = pointerActive ? (ly - height / 2) * GLOW_RATE : 0;
        const nx = glowX + (tx - glowX) * POINTER.lerp, ny = glowY + (ty - glowY) * POINTER.lerp;
        if (Math.abs(nx - glowX) > 0.05 || Math.abs(ny - glowY) > 0.05) {
          glowX = nx;
          glowY = ny;
          glow.style.transform = `translate3d(${glowX.toFixed(1)}px,${glowY.toFixed(1)}px,0)`;
          moving = true;
        }
      }
    }
    for (let k = 0; k < 2 * n; k += 1) pos[k] = base[k] + disp[k];

    if (routeLen === 0 && now >= nextAmbient && ambientAllowed(now - lastInteraction)) {
      const source = 1 + Math.floor(Math.random() * (n - 1));
      startPulse(routeTo(parents, source), 0.55, now);
    }

    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, width, height);
    ctx!.lineWidth = 1;
    ctx!.strokeStyle = ink.line;
    for (const group of groups) {
      ctx!.globalAlpha = group.alpha;
      ctx!.beginPath();
      for (let k = 0; k < group.edges.length; k += 2) {
        const a = group.edges[k], b = group.edges[k + 1];
        ctx!.moveTo(pos[2 * a], pos[2 * a + 1]);
        ctx!.lineTo(pos[2 * b], pos[2 * b + 1]);
      }
      ctx!.stroke();
    }

    let headVisible = false;
    if (routeLen > 0) {
      if (now - boxesAt > BOX_REMEASURE_MS) measureBoxes(now);
      for (let k = 0; k < routeLen; k += 1) {
        routePts[2 * k] = pos[2 * route[k]];
        routePts[2 * k + 1] = pos[2 * route[k] + 1];
      }
      const total = pointAlong(routePts, routeLen, (now - pulseStart) * speed, head);
      if (pulseArrived < 0 && (now - pulseStart) * speed >= total) pulseArrived = now;
      const fade = pulseArrived < 0 ? 1 : 1 - (now - pulseArrived) / PULSE_FADE_MS;
      if (fade <= 0) routeLen = 0;
      else {
        ctx!.globalAlpha = fade * pulseStrength;
        ctx!.strokeStyle = ink.accent;
        ctx!.lineWidth = 1.5;
        ctx!.beginPath();
        ctx!.moveTo(routePts[0], routePts[1]);
        for (let k = 1; k < routeLen; k += 1) ctx!.lineTo(routePts[2 * k], routePts[2 * k + 1]);
        ctx!.stroke();
        headVisible = pulseArrived < 0;
      }
    }

    const s = fit.s;
    ctx!.globalAlpha = 0.55;
    ctx!.fillStyle = ink.faint;
    ctx!.beginPath();
    for (let k = 0; k < far.length; k += 1) {
      const i = far[k], r = radius[i] * s;
      ctx!.moveTo(pos[2 * i] + r, pos[2 * i + 1]);
      ctx!.arc(pos[2 * i], pos[2 * i + 1], r, 0, Math.PI * 2);
    }
    ctx!.fill();
    ctx!.globalAlpha = 1;
    ctx!.fillStyle = ink.soft;
    ctx!.beginPath();
    for (let k = 0; k < near.length; k += 1) {
      const i = near[k], r = radius[i] * s;
      ctx!.moveTo(pos[2 * i] + r, pos[2 * i + 1]);
      ctx!.arc(pos[2 * i], pos[2 * i + 1], r, 0, Math.PI * 2);
    }
    ctx!.fill();
    ctx!.fillStyle = ink.accent;
    ctx!.beginPath();
    const hub = graph.hub;
    ctx!.arc(pos[2 * hub], pos[2 * hub + 1], radius[hub] * s, 0, Math.PI * 2);
    ctx!.fill();
    if (headVisible) {
      // Never over copy: the dot fades out within CLEARANCE_PAD of any text box (lib/graph/clearance.ts).
      const clear = dotClearance(boxes, boxCount, head[0], head[1], DOT_RADIUS);
      if (clear > 0) {
        ctx!.globalAlpha = clear;
        ctx!.beginPath();
        ctx!.arc(head[0], head[1], DOT_RADIUS, 0, Math.PI * 2);
        ctx!.fill();
      }
    }
    return moving;
  }

  function tick(now: number) {
    raf = 0;
    if (stopped || !visible || hidden || width === 0) return;
    if (phone && !first && now - lastDraw < PHONE_FRAME_MS) {
      raf = requestAnimationFrame(tick);
      return;
    }
    if (!first) clock += clockStep(now - lastInteraction, now - lastDraw);
    const started = DEV ? performance.now() : 0;
    const moving = draw(now, clock);
    lastDraw = now;
    if (DEV) {
      samples[sampleCount % samples.length] = performance.now() - started;
      sampleCount += 1;
      const sc = devSc();
      sc.graphFrames = (sc.graphFrames ?? 0) + 1;
    }
    frames += 1;
    if (first) {
      first = false;
      reveal();
    }
    if (!shouldRest(now - lastInteraction, moving, pulseLive(now))) raf = requestAnimationFrame(tick);
  }

  /** Request one frame; `interaction` also restarts the quiet window, so a resting loop runs for another 4.5s. */
  const kick = (interaction = false) => {
    if (interaction) lastInteraction = performance.now();
    if (!raf && !stopped && visible && !hidden && width > 0) raf = requestAnimationFrame(tick);
  };

  /** First frame drawn: fade the canvas in over the poster, then hide the poster (one image, never a double one). */
  function reveal() {
    canvas.setAttribute("data-live", "true");
    if (DEV) {
      const left = fieldLeft - window.scrollX, top = fieldTop - window.scrollY;
      const points: Array<[number, number]> = [];
      for (let i = 0; i < n; i += 1) points.push([left + pos[2 * i], top + pos[2 * i + 1]]);
      devSc().graphFirstFrame = { variant: graph.variant.id, points };
    }
    fadeTimer = window.setTimeout(() => posters?.setAttribute("data-hidden", "true"), FADE_IN_MS);
  }

  /** The field's page offset (layout read: only on resize and pointer entry, never per frame). */
  function measureField() {
    const rect = field!.getBoundingClientRect();
    fieldLeft = rect.left + window.scrollX;
    fieldTop = rect.top + window.scrollY;
  }

  /** Text boxes of the hero copy in field coordinates (Range rects per text node, button rects). A layout read: only on
   *  resize, at pulse start and once a second while a pulse is in flight, never per frame. */
  function measureBoxes(now: number) {
    boxesAt = now;
    boxCount = 0;
    const copy = section!.querySelector<HTMLElement>(":scope > :not([data-graph-layer])");
    if (!copy) return;
    const origin = field!.getBoundingClientRect();
    const range = document.createRange();
    const add = (r: DOMRect) => {
      if (r.width < 1 || r.height < 1 || boxCount >= MAX_BOXES) return;
      boxes[4 * boxCount] = r.left - origin.left;
      boxes[4 * boxCount + 1] = r.top - origin.top;
      boxes[4 * boxCount + 2] = r.right - origin.left;
      boxes[4 * boxCount + 3] = r.bottom - origin.top;
      boxCount += 1;
    };
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue?.trim()) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) add(r);
    }
    copy.querySelectorAll("a, button").forEach((el) => add(el.getBoundingClientRect()));
  }

  function resize(w: number, h: number) {
    width = w;
    height = h;
    measureField();
    measureBoxes(performance.now());
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    fit = fitSlice(graph.variant.width, graph.variant.height, w, h);
    kick();
  }

  const sizer = new ResizeObserver(([entry]) => resize(entry.contentRect.width, entry.contentRect.height));
  sizer.observe(field);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    kick(true);
  });
  seen.observe(section);
  const onVisibility = () => {
    hidden = document.hidden;
    kick(true);
  };
  document.addEventListener("visibilitychange", onVisibility);

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerActive = true;
    kick(true);
  };
  const onEnter = () => measureField();
  const onLeave = () => {
    pointerActive = false;
    kick(true);
  };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || (event.target as Element).closest("a, button, h1, p")) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    measureField();
    tapPending = true;
    kick(true);
  };
  if (fine) {
    section.addEventListener("pointerenter", onEnter, { passive: true });
    section.addEventListener("pointermove", onMove, { passive: true });
    section.addEventListener("pointerleave", onLeave, { passive: true });
  } else {
    section.addEventListener("pointerdown", onDown, { passive: true });
  }

  // Exit (SCORE §5.1): the graph dims to 40% as the hero leaves, and scroll drives the tier parallax. Scrolling counts
  // as an interaction. The field fills the section, so its observed height is the section's (no offsetHeight read).
  const unsubscribe = subscribe(section, (p) => {
    const vh = window.innerHeight, h = height || 1;
    const dim = Math.min(1, Math.max(0, (p * (h + vh) - vh) / h));
    const next = Math.round((1 - EXIT_DIM * dim) * 1000) / 1000;
    if (layer && next !== layerOpacity) {
      layerOpacity = next;
      layer.style.opacity = next === 1 ? "" : String(next);
    }
    kick(true);
  });

  // The poster's lit route keeps going as the first pulse, so frame 0 shows exactly what the poster shows.
  startPulse(litRoute(graph, parents), 1, performance.now());

  if (DEV) {
    devSc().graphStats = () => {
      const count = Math.min(sampleCount, samples.length);
      const sorted = Array.from(samples.subarray(0, count)).sort((a, b) => a - b);
      return { frames, p95: sorted[Math.floor(count * 0.95)] ?? 0, max: sorted[count - 1] ?? 0, nodes: n, samples: count };
    };
  }

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(fadeTimer);
    sizer.disconnect();
    seen.disconnect();
    unsubscribe();
    document.removeEventListener("visibilitychange", onVisibility);
    section.removeEventListener("pointerenter", onEnter);
    section.removeEventListener("pointermove", onMove);
    section.removeEventListener("pointerleave", onLeave);
    section.removeEventListener("pointerdown", onDown);
    canvas.removeAttribute("data-live");
    posters?.removeAttribute("data-hidden");
    if (layer) layer.style.opacity = "";
    if (glow) glow.style.transform = "";
  };
}
