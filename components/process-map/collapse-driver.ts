/*
 * DOM driver for the process collapse (TECH.md §3, lane L2). Client-only. It never adds a scroll listener: progress
 * comes from the act runtime's subscribe(), and it writes only when a value changed (transform / opacity on the
 * nodes, a few SVG attributes, one text node for the count). Geometry comes from lib/process-map (pure, unit-tested).
 *
 * The live stage exists only while the stage is actually pinned (`position: sticky`). Below the pin gate, under
 * reduced motion, or when the map is too small to draw clear, the driver stays dormant and the static plate shows.
 */
import { getActsRuntime, subscribe } from "@/lib/scroll/acts";
import {
  columnBracket, layoutLoop, layoutTarget, markerPoint, nodeFrames, nodeWidth, pointOnLine, ringArcs, stageWidth,
  type LoopLayout, type MapInput, type Mode, type Placement, type TargetLayout,
} from "@/lib/process-map/layout";
import { DIM, frameAt, verifyState } from "@/lib/process-map/timeline";

export type CollapseData = { absorbedBy: Array<number | null>; stageCount: number; keptExtra: number; figure: number | null };
export type CollapseDriver = { destroy: () => void };

const SVG_NS = "http://www.w3.org/2000/svg";
const PHONE = "(max-width: 767px)";

type Geometry = { input: MapInput; loop: LoopLayout; target: TargetLayout };

const transformOf = (p: Placement) => `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) scale(${p.s.toFixed(4)})`;
/** Tallest box in a list (0 for none; never Math.max() of an empty spread, which is -Infinity). */
const tallest = (els: readonly HTMLElement[]) => Math.ceil(els.reduce((max, el) => Math.max(max, el.offsetHeight), 0));

export function startCollapse(svg: SVGSVGElement, data: CollapseData): CollapseDriver | null {
  const figure = svg.parentElement;
  const stage = figure?.closest<HTMLElement>("[data-sc-stage]");
  const act = figure?.closest<HTMLElement>("[data-sc-act]");
  if (!figure || !stage || !act) return null;

  const all = <T extends Element>(selector: string) => [...figure.querySelectorAll<T>(selector)];
  const beforeEls = all<HTMLElement>('[data-pm="before"] > li');
  const stageEls = all<HTMLElement>('[data-pm="after"] > li');
  const extraEls = all<HTMLElement>('[data-pm="kept"] > li[data-pm-extra]');
  const heading = figure.querySelector<HTMLElement>('[data-pm="kept-heading"]');
  const countEl = figure.querySelector<HTMLElement>("[data-pm-count]");
  const glow = figure.querySelector<HTMLElement>("[data-pm-glow]");
  const arcsG = svg.querySelector<SVGGElement>("[data-pm-arcs]");
  const maskG = svg.querySelector<SVGGElement>("[data-pm-mask]");
  const label = svg.querySelector<SVGTextElement>("[data-pm-label]");
  const line = svg.querySelector<SVGPathElement>("[data-pm-line]");
  const marker = svg.querySelector<SVGCircleElement>("[data-pm-marker]");
  const pulse = svg.querySelector<SVGCircleElement>("[data-pm-pulse]");
  const n = beforeEls.length;
  if (n === 0 || data.stageCount === 0 || n !== data.absorbedBy.length || stageEls.length !== data.stageCount || !arcsG || !maskG || !label || !line || !marker || !pulse) {
    return null;
  }

  const sized = [...beforeEls, ...extraEls, ...stageEls];
  const moved: HTMLElement[] = [...sized, ...(heading ? [heading] : [])];
  // Label and tool line of each before step: hidden while the step is in flight (layout.ts labelOpacity).
  const texts = beforeEls.map((el) => [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement));
  const keptCount = data.absorbedBy.filter((j) => j === null).length + data.keptExtra;
  const finalCount = countEl?.textContent ?? "";

  // Write cache: one string per element and property, so an unchanged frame touches nothing.
  const written = new Map<Element, Map<string, string>>();
  function put(el: Element, key: string, value: string, apply: (v: string) => void) {
    let props = written.get(el);
    if (!props) written.set(el, (props = new Map()));
    if (props.get(key) === value) return;
    props.set(key, value);
    apply(value);
  }
  const style = (el: HTMLElement | SVGElement, prop: string, value: string) =>
    put(el, prop, value, (v) => el.style.setProperty(prop, v));
  const attr = (el: Element, name: string, value: string | null) =>
    put(el, `@${name}`, value ?? "\u0000", (v) => (v === "\u0000" ? el.removeAttribute(name) : el.setAttribute(name, v)));

  let geometry: Geometry | null = null;
  let progress = getActsRuntime()?.getProgress(act) ?? 0;
  let alive = true;
  let live = false;
  // Viewport at which the map was found too small to draw: stay on the plate until the viewport changes (going live
  // and back would otherwise resize the figure and loop through the ResizeObserver).
  let blockedAt = "";
  const viewport = () => `${window.innerWidth}x${window.innerHeight}`;
  const pinned = () => getComputedStyle(stage).position === "sticky";

  /** Back to the static plate: every inline style and attribute the live stage wrote goes. */
  function reset() {
    live = false;
    geometry = null;
    for (const el of moved) {
      for (const prop of ["transform", "opacity", "width", "height", "--pm-fill"]) el.style.removeProperty(prop);
      el.removeAttribute("data-lit");
      el.removeAttribute("data-hit");
    }
    for (const el of texts.flat()) el.style.removeProperty("opacity");
    for (const el of [maskG, label, line, marker, pulse, glow]) {
      el?.style.removeProperty("opacity");
      el?.style.removeProperty("stroke-dashoffset");
    }
    glow?.style.removeProperty("top");
    glow?.style.removeProperty("height");
    arcsG!.replaceChildren();
    maskG!.replaceChildren();
    if (countEl) countEl.textContent = finalCount;
    for (const name of ["data-stage", "data-sc-verify-state", "data-sc-verify-hold"]) stage!.removeAttribute(name);
    for (const name of ["data-pm-mode", "data-pm-dense", "data-pm-boxes", "data-pm-inside"]) figure!.removeAttribute(name);
    written.clear();
  }

  /** Live only while the stage is pinned and the map can be drawn; otherwise the plate. Idempotent. */
  function sync() {
    if (!alive) return;
    if (!pinned()) {
      if (live) reset();
      return;
    }
    if (!live) {
      if (blockedAt === viewport()) return;
      live = true;
      stage!.setAttribute("data-stage", "live");
    }
    measure();
  }

  /** The map cannot be drawn clear at this viewport: show the plate. */
  function block() {
    blockedAt = viewport();
    reset();
  }

  function measure() {
    if (!alive || !live || !figure) return;
    const width = figure.clientWidth;
    const height = figure.clientHeight;
    if (!width || !height) return block();
    const mode: Mode = window.matchMedia(PHONE).matches ? "column" : "ring";
    figure.setAttribute("data-pm-mode", mode);
    figure.toggleAttribute("data-pm-dense", n >= 8);
    const nw = nodeWidth(mode, n, width);
    const sw = stageWidth(mode, data.stageCount, width);
    // Width first, then read the tallest natural height, then give every node of a kind the same box.
    for (const el of [...beforeEls, ...extraEls]) { el.style.width = `${nw}px`; el.style.height = ""; }
    for (const el of stageEls) { el.style.width = `${sw}px`; el.style.height = ""; }
    const nh = tallest([...beforeEls, ...extraEls]);
    const sh = tallest(stageEls);
    if (!nh || !sh) return block();
    for (const el of [...beforeEls, ...extraEls]) el.style.height = `${nh}px`;
    for (const el of stageEls) el.style.height = `${sh}px`;
    const box = label!.getBBox();
    const input: MapInput = {
      mode,
      map: { width, height },
      absorbedBy: data.absorbedBy,
      stages: data.stageCount,
      keptExtra: data.keptExtra,
      node: { width: nw, height: nh },
      stage: { width: sw, height: sh },
      heading: heading ? { width: heading.offsetWidth, height: heading.offsetHeight } : { width: 0, height: 0 },
      label: { width: Math.ceil(box.width) + 4, height: Math.ceil(box.height) },
    };
    const loop = layoutLoop(input);
    if (!loop.fits) return block();
    const target = layoutTarget(input);
    geometry = { input, loop, target };
    // Read by the L2 verification script (the unit tests use these measured sizes).
    figure.setAttribute("data-pm-boxes", `map ${width}x${height} node ${nw}x${nh} stage ${sw}x${sh} scale ${loop.s}/${target.kept.s}`);

    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    drawConnectors(loop, input);
    line!.setAttribute("d", `M ${target.pipeline.line.x1} ${target.pipeline.line.y1} L ${target.pipeline.line.x2} ${target.pipeline.line.y2}`);
    if (glow) {
      const ly = (target.pipeline.line.y1 + target.pipeline.line.y2) / 2;
      glow.style.top = `${ly - height * 0.45}px`;
      glow.style.height = `${height * 0.9}px`;
    }
    // Nodes that only ever sit at their target: stages, kept-only lines, the kept heading.
    target.pipeline.stages.forEach((p, j) => style(stageEls[j], "transform", transformOf(p)));
    const keptBase = data.absorbedBy.filter((j) => j === null).length;
    extraEls.forEach((el, k) => style(el, "transform", transformOf(target.kept.items[keptBase + k])));
    if (heading) style(heading, "transform", transformOf(target.kept.heading));
    render();
  }

  function drawConnectors(loop: LoopLayout, input: MapInput) {
    arcsG!.replaceChildren();
    maskG!.replaceChildren();
    const arrow = arcsG!.getAttribute("data-pm-arrow") ?? "";
    const paths = loop.mode === "ring" ? ringArcs(loop, input.node).map((arc) => arc.d) : [columnBracket(loop)];
    for (const d of paths) {
      const visible = document.createElementNS(SVG_NS, "path");
      visible.setAttribute("d", d);
      visible.setAttribute("marker-end", arrow);
      arcsG!.append(visible);
      const reveal = document.createElementNS(SVG_NS, "path");
      reveal.setAttribute("d", d);
      reveal.setAttribute("pathLength", "1");
      maskG!.append(reveal);
    }
    const cx = loop.label.x + loop.label.w / 2;
    const cy = loop.label.y + loop.label.h / 2;
    label!.setAttribute("x", cx.toFixed(1));
    label!.setAttribute("y", cy.toFixed(1));
    if (loop.mode === "column") label!.setAttribute("transform", `rotate(-90 ${cx.toFixed(1)} ${cy.toFixed(1)})`);
    else label!.removeAttribute("transform");
  }

  function render() {
    if (!alive || !live || !geometry) return;
    const { loop, target, input } = geometry;
    const f = frameAt(progress, n, data.figure);
    const frames = nodeFrames(loop, target, input, f.collapse, f.dissolve);
    beforeEls.forEach((el, i) => {
      const lit = i < f.lit;
      const frame = frames[i];
      style(el, "transform", transformOf(frame.place));
      style(el, "opacity", frame.opacity.toFixed(3));
      for (const text of texts[i]) style(text, "opacity", frame.text.toFixed(3));
      style(el, "--pm-fill", (lit ? f.fill : DIM.rest).toFixed(3));
      attr(el, "data-lit", lit ? "true" : "false");
    });
    const handoff = f.handoff.toFixed(3);
    stageEls.forEach((el, j) => {
      style(el, "opacity", handoff);
      const at = data.stageCount > 1 ? j / (data.stageCount - 1) : 0;
      attr(el, "data-hit", f.line >= 1 && f.pulse >= at - 1e-6 ? "true" : "false");
    });
    // The kept heading and kept-only lines appear once the kept steps have landed, never over a card in flight.
    const settled = f.heading.toFixed(3);
    extraEls.forEach((el) => style(el, "opacity", settled));
    if (heading) style(heading, "opacity", keptCount ? settled : "0");

    style(maskG!, "stroke-dashoffset", (-f.undraw).toFixed(3));
    style(label!, "opacity", (1 - f.undraw).toFixed(3));
    const m = markerPoint(loop, f.lap);
    attr(marker!, "transform", `translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})`);
    style(marker!, "opacity", f.markerOpacity.toFixed(3));
    style(line!, "stroke-dashoffset", (1 - f.line).toFixed(3));
    const q = pointOnLine(target.pipeline.pulse, f.pulse);
    attr(pulse!, "transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
    style(pulse!, "opacity", f.pulseOpacity.toFixed(3));
    if (glow) style(glow, "opacity", f.glow.toFixed(3));
    if (countEl && f.count !== null) put(countEl, "text", String(f.count), (v) => { countEl.textContent = v; });

    // Published only inside the pinned travel: the harness reads every [data-sc-verify-state] on the page, so a state
    // left behind after the act would mark every later sample as "custom" and a stale hold would hide other acts.
    const inside = progress > 0 && progress < 1;
    // Layer promotion (will-change) only while the act is in its pinned travel.
    attr(figure!, "data-pm-inside", inside ? "" : null);
    attr(stage!, "data-sc-verify-state", inside ? verifyState(f) : null);
    // S5 is an authored settle (SCORE §2.2: "Nothing moves"), declared so the harness does not read it as dead scroll.
    attr(stage!, "data-sc-verify-hold", inside && f.state === 5 ? "true" : null);
  }

  const unsubscribe = subscribe(act, (p) => {
    progress = p;
    render();
  });
  // The figure resizes with the live stage; a height-only viewport change can cross the pin gate without resizing
  // the plate's figure, so the window's resize re-checks too (no scroll listener: progress comes from subscribe()).
  const observer = new ResizeObserver(() => sync());
  observer.observe(figure);
  window.addEventListener("resize", sync);
  document.fonts?.ready.then(() => { if (live) measure(); });
  sync();

  return {
    destroy() {
      if (!alive) return;
      reset();
      alive = false;
      unsubscribe();
      observer.disconnect();
      window.removeEventListener("resize", sync);
    },
  };
}
