// A minimal window + DOM for lib/scroll/acts.ts. It records every listener, rAF and observer so a test can prove
// that teardown leaves nothing behind.

function makeStyle() {
  const props = new Map();
  return {
    props,
    transform: "",
    opacity: "",
    pointerEvents: "",
    setProperty(name, value) { props.set(name, value); },
    removeProperty(name) { props.delete(name); },
    getPropertyValue(name) { return props.get(name) ?? ""; },
  };
}

export function makeFakeWindow({ innerHeight = 800, innerWidth = 1440, reduce = false, coarse = false, motion = true } = {}) {
  const windowListeners = new Map();
  const rafs = new Map();
  let nextRaf = 0;
  const queries = new Map();
  const classes = new Set(["js", ...(motion ? ["motion"] : [])]);
  const htmlAttrs = new Map();
  const observers = [];
  const counts = { rects: 0 };
  const acts = [];

  const html = {
    classList: {
      contains: (name) => classes.has(name),
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      toggle: (name, force) => { if (force ?? !classes.has(name)) classes.add(name); else classes.delete(name); return classes.has(name); },
    },
    setAttribute: (name, value) => htmlAttrs.set(name, String(value)),
    removeAttribute: (name) => htmlAttrs.delete(name),
    getAttribute: (name) => htmlAttrs.get(name) ?? null,
  };

  function query(text) {
    if (!queries.has(text)) {
      const listeners = new Set();
      const matches = () => (text.includes("reduce") ? win.__reduce : text.includes("coarse") ? win.__coarse : false);
      queries.set(text, {
        listeners,
        get matches() { return matches(); },
        addEventListener: (type, fn) => listeners.add(fn),
        removeEventListener: (type, fn) => listeners.delete(fn),
      });
    }
    return queries.get(text);
  }

  const win = {
    __reduce: reduce,
    __coarse: coarse,
    scrollY: 0,
    innerHeight,
    innerWidth,
    document: { documentElement: html, fonts: { ready: Promise.resolve() } },
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { windowListeners.get(type)?.delete(fn); },
    requestAnimationFrame(cb) { nextRaf += 1; rafs.set(nextRaf, cb); return nextRaf; },
    cancelAnimationFrame(id) { rafs.delete(id); },
    matchMedia: (text) => query(text),
    scrollTo(options) { win.scrollY = options.top; },
    getComputedStyle(el) { return { position: el.__sticky ? "sticky" : "static", opacity: el.style.opacity || "1" }; },
    ResizeObserver: class {
      constructor(cb) { this.cb = cb; this.connected = false; observers.push(this); }
      observe() { this.connected = true; }
      disconnect() { this.connected = false; }
    },
  };

  function makeEl({ id = "", attrs = {}, children = [], width = 0 } = {}) {
    const el = {
      id,
      attrs: { ...attrs },
      style: makeStyle(),
      children,
      parentElement: null,
      __sticky: false,
      offsetWidth: width,
      getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; },
      contains(other) { let node = other; while (node) { if (node === this) return true; node = node.parentElement; } return false; },
      closest(selector) {
        const name = selector.slice(1, -1);
        let node = el;
        while (node) { if (node.attrs && name in node.attrs) return node; node = node.parentElement; }
        return null;
      },
      querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; },
      querySelectorAll(selector) {
        const name = selector.slice(1, -1);
        const out = [];
        const walk = (node) => node.children.forEach((child) => { if (name in child.attrs) out.push(child); walk(child); });
        walk(this);
        return out;
      },
      scrollIntoView() {},
    };
    children.forEach((child) => { child.parentElement = el; });
    return el;
  }

  /** An act: top/height in document px; `sticky` makes its stage sticky; `rail` adds a pan track. */
  function addAct({ id, kind = "flow", top, height, sticky = kind !== "flow", rail = null, cues = [] }) {
    const stageChildren = [];
    let railEl = null;
    if (rail) {
      railEl = makeEl({ attrs: { "data-sc-pan": String(rail.extra ?? 0) } });
      railEl.scrollWidth = rail.scrollWidth;
      stageChildren.push(railEl);
    }
    const cueEls = cues.map((value) => makeEl({ attrs: { "data-sc-cue": value } }));
    stageChildren.push(...cueEls);
    const stage = makeEl({ attrs: { "data-sc-stage": "" }, children: stageChildren });
    stage.__sticky = sticky;
    stage.clientWidth = rail?.windowWidth ?? innerWidth;
    stage.getBoundingClientRect = () => ({ left: 0, width: stage.clientWidth, top: 0, height: win.innerHeight });
    const el = makeEl({ id, attrs: { "data-sc-act": kind }, children: [stage] });
    el.box = { top, height };
    el.getBoundingClientRect = () => { counts.rects += 1; return { top: el.box.top - win.scrollY, height: el.box.height, bottom: el.box.top - win.scrollY + el.box.height, left: 0, width: innerWidth }; };
    acts.push(el);
    return { el, stage, rail: railEl, cues: cueEls };
  }

  const root = {
    querySelectorAll: () => [...acts],
    contains: (node) => acts.some((act) => act.contains(node)),
  };

  return {
    win,
    root,
    html,
    htmlAttrs,
    addAct,
    counts,
    observers,
    /** Run every pending animation frame (and only those). */
    flush() { const pending = [...rafs.entries()]; rafs.clear(); pending.forEach(([, cb]) => cb(0)); },
    pendingFrames: () => rafs.size,
    dispatch(type, event = {}) { [...(windowListeners.get(type) ?? [])].forEach((fn) => fn(event)); },
    setReduce(value) { win.__reduce = value; query("(prefers-reduced-motion: reduce)").listeners.forEach((fn) => fn({ matches: value })); },
    listenerCount: () => [...windowListeners.values()].reduce((sum, set) => sum + set.size, 0)
      + [...queries.values()].reduce((sum, q) => sum + q.listeners.size, 0),
    liveObservers: () => observers.filter((o) => o.connected).length,
  };
}
