/*
 * Act runtime (TECH.md §3, lane L0). The React-safe replacement for the scroll-craft engine: same attribute contract
 * (data-sc-act, data-sc-stage, --sc-p, data-sc-pan, data-sc-cue), but one instance, one rAF per requested tick, and a
 * full teardown, so App Router navigation never stacks listeners or loops.
 *
 * Contract for lanes (frozen after L0):
 *   <section id="…" data-sc-act="pin|pan|flow">     every stage section is an act; the id is the stage id
 *     <div data-sc-stage>…</div>                     pin/pan: the sticky child (CSS in globals.css, html.motion only)
 *     <div data-sc-pan="0.06">panels…</div>          pan: the wide track; its parent is the clipping window
 *     <p data-sc-cue="from [to [rampIn [rampOut]]]"> opacity (and a small rise) keyed to p, html.motion only
 *   --sc-p          written on each act, 4 dp, 0..1. Pinned (stage actually sticky): (y − top) / (height − vh).
 *                   Otherwise (flow, or a pin that CSS left unpinned): (y + vh − top) / (height + vh). Clamped.
 *   subscribe(el,cb) bespoke drivers read p without their own scroll listeners; returns an unsubscribe function.
 *                   Works before the runtime starts (islands mount before <ScrollActs />).
 *   html[data-sc-current]  id of the act that owns the viewport's middle line (the harness rule). Where no act owns it
 *                   (the footer below the last act, a gap between acts, above the first) it names the nearest act
 *                   above the line, or the first act; absent only when the page has no acts.
 *   html[data-sc-acts]     "on" while a runtime is alive, "off" after teardown. The chrome switch in globals.css
 *                   reads it, because Next 16 keeps a left route mounted but hidden (React Activity): after a client
 *                   navigation away from "/", its acts are still in <main>, so `:has(main [data-sc-act])` alone lies.
 *   html.motion     toggled by a prefers-reduced-motion listener (the head script sets it before paint).
 *   html.sc-ready   set while a runtime is alive: the scroll-craft harness (`shoot.mjs`) waits for it.
 *
 * No imports on purpose: node:test loads this file directly with native type stripping (tests/acts.test.mjs).
 */

export type ProgressListener = (p: number) => void;
export type Cue = { from: number; to: number | null; rampIn: number; rampOut: number; rise: number };
export type ScrollToFn = (y: number) => void;

export type ActsRuntime = {
  /** Schedule one tick on the next animation frame (coalesced). */
  requestTick: () => void;
  /** Re-measure every act on the next tick (call after a layout change the runtime cannot see). */
  relayout: () => void;
  /** Last published progress of an act element, or null when the element is not a known act. */
  getProgress: (actEl: Element) => number | null;
  /** Removes every listener, observer, rAF and inline style this runtime added. Idempotent. */
  destroy: () => void;
  readonly destroyed: boolean;
};

/** The subset of `window` the runtime touches. Real code passes `window`; tests pass a fake. */
export type ActsWindow = Pick<Window, "addEventListener" | "removeEventListener" | "requestAnimationFrame"
  | "cancelAnimationFrame" | "scrollY" | "innerHeight" | "innerWidth" | "matchMedia" | "document" | "scrollTo">
  & { getComputedStyle?: Window["getComputedStyle"]; ResizeObserver?: typeof ResizeObserver; __sc?: DevCounter };

export type DevCounter = { runtimes: number; lenis: number };

/* ---------------------------------------------------------------- pure math (unit-tested) */

export const clamp01 = (value: number): number => (value <= 0 || Number.isNaN(value) ? 0 : value >= 1 ? 1 : value);

export const smoothstep = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Pinned act: 0 when its top reaches the viewport top, 1 when its bottom reaches the viewport bottom. */
export function pinnedProgress(y: number, top: number, height: number, vh: number): number {
  return clamp01((y - top) / Math.max(height - vh, 1));
}

/** Flow act: 0 when its top enters at the viewport bottom, 1 when its bottom leaves at the viewport top. */
export function flowProgress(y: number, top: number, height: number, vh: number): number {
  return clamp01((y + vh - top) / Math.max(height + vh, 1));
}

export function actProgress(pinned: boolean, y: number, top: number, height: number, vh: number): number {
  return pinned ? pinnedProgress(y, top, height, vh) : flowProgress(y, top, height, vh);
}

/** Pan rail travel in px: measured overflow (track scrollWidth − window clientWidth), plus `extra` of it. Never negative. */
export function panTravel(scrollWidth: number, clientWidth: number, extra = 0): number {
  const over = scrollWidth - clientWidth;
  return over > 0 ? over * (1 + Math.max(extra, 0)) : 0;
}

/** translateX of the rail at progress p. */
export const panOffset = (travel: number, p: number): number => -travel * clamp01(p);

/**
 * Progress that brings a rail panel's centre to the window's centre (the keyboard focus rule). `panelLeft` is the
 * panel's left edge inside the window with the rail untranslated.
 */
export function panFocusProgress(panelLeft: number, panelWidth: number, windowWidth: number, travel: number): number {
  if (travel <= 0) return 0;
  return clamp01((panelLeft + panelWidth / 2 - windowWidth / 2) / travel);
}

/** Scroll position that puts a pinned act at progress p. */
export const pinnedScrollY = (top: number, height: number, vh: number, p: number): number => top + clamp01(p) * Math.max(height - vh, 1);

/** data-sc-cue="from [to [rampIn [rampOut]]]" (the engine grammar). Ramps are fractions of the window, default 0.3. */
export function parseCue(value: string | null, rise: string | null = null): Cue {
  const nums = (value ?? "").trim().split(/\s+/).map(Number.parseFloat);
  const at = (index: number) => (nums.length > index && !Number.isNaN(nums[index]) ? nums[index] : null);
  const riseValue = rise === null ? Number.NaN : Number.parseFloat(rise);
  return {
    from: at(0) ?? 0,
    to: at(1),
    rampIn: at(2) === null ? 0.3 : clamp01(at(2) as number),
    rampOut: at(3) === null ? 0.3 : clamp01(at(3) as number),
    rise: Number.isNaN(riseValue) ? 1 : riseValue,
  };
}

/** Cue visibility 0..1 at progress p: ramp in, plateau at 1, ramp out. A cue with no `to` enters and holds. */
export function cueVisibility(p: number, cue: Cue): number {
  if (cue.to === null) return smoothstep((p - cue.from) / 0.18);
  const span = Math.max(cue.to - cue.from, 0.001);
  const inEnd = cue.from + span * cue.rampIn;
  const outStart = cue.to - span * cue.rampOut;
  if (p < inEnd) return smoothstep((p - cue.from) / Math.max(inEnd - cue.from, 0.001));
  if (p <= outStart) return 1;
  return smoothstep(1 - (p - outStart) / Math.max(cue.to - outStart, 0.001));
}

export const formatProgress = (p: number): string => clamp01(p).toFixed(4);

/** Index of the act whose box crosses `line` (viewport px). Later acts win at a shared seam, as in the harness. */
export function ownerOfLine(boxes: ReadonlyArray<{ top: number; bottom: number }>, line: number): number {
  let owner = -1;
  boxes.forEach((box, index) => { if (box.top <= line && box.bottom >= line) owner = index; });
  return owner;
}

/**
 * The current stage for `line`: the owner when one act crosses it, else the last act whose top is above the line (the
 * footer below the last act, a gap after an act), else the first act. -1 only when there are no acts.
 */
export function currentOfLine(boxes: ReadonlyArray<{ top: number; bottom: number }>, line: number): number {
  if (boxes.length === 0) return -1;
  const owner = ownerOfLine(boxes, line);
  if (owner >= 0) return owner;
  let above = 0;
  boxes.forEach((box, index) => { if (box.top <= line) above = index; });
  return above;
}

export const isPinnedKind = (kind: string | null): boolean => kind === "pin" || kind === "pan" || kind === "scrub";

/* ---------------------------------------------------------------- module state (one runtime per page) */

type ListenerState = { last: number };
const subscribers = new Map<Element, Map<ProgressListener, ListenerState>>();
let active: ActsRuntime | null = null;
let scrollToHook: ScrollToFn | null = null;
const DEV = process.env.NODE_ENV !== "production";

/** Dev-only live-instance counter on window.__sc (the L0 single-instance test reads it). */
export function devCount(win: object, key: keyof DevCounter, delta: number): void {
  if (!DEV) return;
  const host = win as { __sc?: DevCounter };
  const counter = host.__sc ?? (host.__sc = { runtimes: 0, lenis: 0 });
  counter[key] += delta;
}

/** Read p of `actEl` on every tick where it changed (and once on the next tick after subscribing). */
export function subscribe(actEl: Element, listener: ProgressListener): () => void {
  let listeners = subscribers.get(actEl);
  if (!listeners) subscribers.set(actEl, (listeners = new Map()));
  listeners.set(listener, { last: Number.NaN });
  active?.requestTick();
  return () => {
    const current = subscribers.get(actEl);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) subscribers.delete(actEl);
  };
}

/** Number of live subscriptions (tests and leak checks). */
export const subscriberCount = (): number => [...subscribers.values()].reduce((sum, map) => sum + map.size, 0);

/** SmoothScroll calls this from its scroll event. No-op when no runtime is running. */
export const requestTick = (): void => active?.requestTick();

export const getActsRuntime = (): ActsRuntime | null => active;

/** Lets SmoothScroll route the runtime's programmatic scrolls (focus rules) through Lenis. null restores native. */
export function setScrollTo(fn: ScrollToFn | null): void {
  scrollToHook = fn;
}

/** Start the page's runtime. A previous one is destroyed first, so at most one exists. */
export function startActs(env: { root: Element; win: ActsWindow }): ActsRuntime {
  active?.destroy();
  const runtime = createActsRuntime(env);
  active = runtime;
  return runtime;
}

/* ---------------------------------------------------------------- the runtime */

type CueRecord = { el: HTMLElement; cue: Cue; vis: number };
type ActRecord = {
  el: HTMLElement;
  kind: string;
  pinned: boolean;
  top: number;
  height: number;
  p: number;
  pText: string;
  rail: HTMLElement | null;
  railExtra: number;
  travel: number;
  offsetText: string;
  cues: CueRecord[];
};

const REDUCE = "(prefers-reduced-motion: reduce)";
const COARSE = "(pointer: coarse)";

export function createActsRuntime({ root, win }: { root: Element; win: ActsWindow }): ActsRuntime {
  const html = win.document.documentElement;
  const reduceQuery = win.matchMedia(REDUCE);
  let acts: ActRecord[] = [];
  let frame = 0;
  let needsLayout = true;
  let destroyed = false;
  let vh = win.innerHeight;
  let lastWidth = win.innerWidth;
  let current: string | null = null;
  let motionOn = html.classList.contains("motion");

  // A new runtime owes every existing subscriber a first delivery.
  subscribers.forEach((listeners) => listeners.forEach((state) => { state.last = Number.NaN; }));

  function isSticky(stage: Element | null): boolean {
    if (!stage) return false;
    if (!win.getComputedStyle) return true;
    return win.getComputedStyle(stage).position === "sticky";
  }

  function clearInline(record: ActRecord) {
    record.el.style.removeProperty("--sc-p");
    if (record.rail) record.rail.style.transform = "";
    record.cues.forEach(({ el }) => { el.style.opacity = ""; el.style.transform = ""; el.style.pointerEvents = ""; });
  }

  function layout() {
    needsLayout = false;
    vh = win.innerHeight;
    lastWidth = win.innerWidth;
    const previous = new Map(acts.map((record) => [record.el, record]));
    const found = [...root.querySelectorAll<HTMLElement>("[data-sc-act]")];
    acts = found.map((el) => {
      const kind = el.getAttribute("data-sc-act") ?? "flow";
      const stage = el.querySelector("[data-sc-stage]");
      const rect = el.getBoundingClientRect();
      const rail = kind === "pan" ? el.querySelector<HTMLElement>("[data-sc-pan]") : null;
      const railExtra = rail ? Number.parseFloat(rail.getAttribute("data-sc-pan") ?? "0") || 0 : 0;
      const pinned = isPinnedKind(kind) && isSticky(stage);
      const travel = rail && motionOn && pinned ? panTravel(rail.scrollWidth, rail.parentElement?.clientWidth ?? win.innerWidth, railExtra) : 0;
      const old = previous.get(el);
      previous.delete(el);
      const cues = [...el.querySelectorAll<HTMLElement>("[data-sc-cue]")].map((cueEl) => ({
        el: cueEl, cue: parseCue(cueEl.getAttribute("data-sc-cue"), cueEl.getAttribute("data-sc-rise")), vis: -1,
      }));
      return { el, kind, pinned, top: rect.top + win.scrollY, height: rect.height, p: old?.p ?? Number.NaN,
        pText: old?.pText ?? "", rail, railExtra, travel, offsetText: old?.offsetText ?? "", cues };
    });
    previous.forEach(clearInline); // acts that left the DOM give back their inline styles
  }

  // Each subscriber is isolated: one throwing island must not stall the other acts or the rest of this tick.
  function deliver(record: ActRecord) {
    const listeners = subscribers.get(record.el);
    if (!listeners) return;
    listeners.forEach((state, listener) => {
      if (state.last === record.p) return;
      state.last = record.p;
      try {
        listener(record.p);
      } catch (error) {
        if (DEV) console.error(`[acts] a subscriber of #${record.el.id || "act"} threw`, error);
      }
    });
  }

  function tick() {
    frame = 0;
    if (destroyed) return;
    if (needsLayout) layout();
    const y = win.scrollY;
    const boxes: Array<{ top: number; bottom: number }> = [];
    for (const record of acts) {
      const p = actProgress(record.pinned, y, record.top, record.height, vh);
      const pText = formatProgress(p);
      record.p = p;
      if (pText !== record.pText) {
        record.pText = pText;
        record.el.style.setProperty("--sc-p", pText);
      }
      if (record.rail) {
        const offsetText = motionOn && record.travel > 0 ? `translate3d(${panOffset(record.travel, p).toFixed(2)}px,0,0)` : "";
        if (offsetText !== record.offsetText) {
          record.offsetText = offsetText;
          record.rail.style.transform = offsetText;
        }
      }
      // Cues are timed against a pin. A pin that CSS left unpinned (the pin gate) reads as a static plate, so its cues
      // stay fully visible, as under reduced motion. Flow acts keep their cues.
      const cuesLive = motionOn && (record.pinned || !isPinnedKind(record.kind));
      for (const cueRecord of record.cues) {
        const vis = cuesLive ? cueVisibility(p, cueRecord.cue) : 1;
        if (Math.abs(vis - cueRecord.vis) < 0.001) continue;
        cueRecord.vis = vis;
        cueRecord.el.style.opacity = cuesLive ? vis.toFixed(3) : "";
        cueRecord.el.style.transform = cuesLive && vis < 1 ? `translate3d(0,${((1 - vis) * 2.4 * cueRecord.cue.rise).toFixed(2)}vh,0)` : "";
        cueRecord.el.style.pointerEvents = cuesLive && vis <= 0.5 ? "none" : "";
      }
      boxes.push({ top: record.top - y, bottom: record.top - y + record.height });
      deliver(record);
    }
    const owner = currentOfLine(boxes, vh / 2);
    const id = owner >= 0 ? acts[owner].el.id || null : null;
    if (id !== current) {
      current = id;
      if (id) html.setAttribute("data-sc-current", id);
      else html.removeAttribute("data-sc-current");
    }
  }

  function requestTickLocal() {
    if (!frame && !destroyed) frame = win.requestAnimationFrame(tick);
  }

  function relayout() {
    needsLayout = true;
    requestTickLocal();
  }

  const onScroll = () => requestTickLocal();
  // True when CSS pinned or unpinned a stage since the last layout (the pin gate is a height media query).
  const pinStateChanged = () => acts.some((record) => isPinnedKind(record.kind)
    && isSticky(record.el.querySelector("[data-sc-stage]")) !== record.pinned);
  const onResize = () => {
    // Height-only resizes on phones are the URL bar; relaying out would jump the page under the thumb. Unless the
    // resize crossed the pin gate: then the layout already changed and the measurements are stale.
    if (win.innerWidth === lastWidth && win.matchMedia(COARSE).matches && !pinStateChanged()) return;
    relayout();
  };
  const onMotionChange = (event: { matches: boolean }) => {
    motionOn = !event.matches;
    html.classList.toggle("motion", motionOn);
    relayout();
  };

  function scrollWindowTo(y: number) {
    if (scrollToHook) scrollToHook(y);
    else win.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
  }

  // Keyboard focus inside a pinned act. Pan rails: scroll so the focused panel sits mid-window. Cues: centre a
  // control whose cue is still faded, so focus never lands on something nobody can see.
  const onFocusIn = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (!motionOn || !target || typeof target.closest !== "function") return;
    const actEl = target.closest<HTMLElement>("[data-sc-act]");
    if (!actEl || !root.contains(actEl)) return;
    const record = acts.find((entry) => entry.el === actEl);
    if (record?.rail && record.pinned && record.travel > 0 && record.rail.contains(target)) {
      let panel: HTMLElement = target;
      while (panel.parentElement && panel.parentElement !== record.rail) panel = panel.parentElement;
      const windowEl = record.rail.parentElement;
      const windowRect = windowEl ? windowEl.getBoundingClientRect() : { left: 0, width: win.innerWidth };
      const panelRect = panel.getBoundingClientRect();
      const offsetNow = panOffset(record.travel, record.p || 0);
      const panelLeft = panelRect.left - windowRect.left - offsetNow;
      const p = panFocusProgress(panelLeft, panelRect.width, windowRect.width, record.travel);
      scrollWindowTo(pinnedScrollY(record.top, record.height, vh, p));
      return;
    }
    const cueEl = target.closest<HTMLElement>("[data-sc-cue]");
    if (!cueEl || !win.getComputedStyle) return;
    if (Number.parseFloat(win.getComputedStyle(cueEl).opacity || "1") > 0.85) return;
    target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" as ScrollBehavior });
  };

  html.setAttribute("data-sc-acts", "on");
  html.classList.add("sc-ready");
  win.addEventListener("scroll", onScroll, { passive: true });
  win.addEventListener("resize", onResize, { passive: true });
  win.addEventListener("focusin", onFocusIn);
  reduceQuery.addEventListener("change", onMotionChange);
  const resizeObserver = win.ResizeObserver ? new win.ResizeObserver(() => relayout()) : null;
  resizeObserver?.observe(root);
  win.document.fonts?.ready.then(() => { if (!destroyed) relayout(); });
  devCount(win, "runtimes", 1);
  requestTickLocal();

  const runtime: ActsRuntime = {
    requestTick: requestTickLocal,
    relayout,
    getProgress: (actEl) => {
      const record = acts.find((entry) => entry.el === actEl);
      return record && !Number.isNaN(record.p) ? record.p : null;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
      win.removeEventListener("scroll", onScroll);
      win.removeEventListener("resize", onResize);
      win.removeEventListener("focusin", onFocusIn);
      reduceQuery.removeEventListener("change", onMotionChange);
      resizeObserver?.disconnect();
      acts.forEach(clearInline);
      acts = [];
      html.removeAttribute("data-sc-current");
      html.setAttribute("data-sc-acts", "off");
      html.classList.remove("sc-ready");
      devCount(win, "runtimes", -1);
      if (active === runtime) active = null;
    },
    get destroyed() { return destroyed; },
  };
  return runtime;
}
