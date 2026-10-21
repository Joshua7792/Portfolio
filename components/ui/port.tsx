/**
 * Port connector (SCORE.md §7, TECH.md §3): a 1px line that plugs a section heading into the stage rail. Put it as the
 * first child of the heading and give the heading the `port-anchor` class:
 *
 *   <h2 className="t-h2 port-anchor" id="work-heading"><Port />Work, with the numbers</h2>
 *
 * Shown on "/" at ≥ 1024 only. Inside a <Reveal> it draws once (scaleX 0 → 1, 500ms) when the Reveal becomes visible;
 * outside one it is simply drawn (About, which has no motion). Decorative: aria-hidden, no text.
 */
export function Port() {
  return <span aria-hidden="true" className="port" />;
}
