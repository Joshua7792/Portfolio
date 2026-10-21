/*
 * The one real figure in the pipeline (SCORE §2.1 `figure`, TECH §3 "Count"). When the stage label already states the
 * number ("26 dashboard views"), the count animates that number in place instead of printing it twice. Pure, no
 * imports (node:test loads it directly).
 */

/**
 * Split `label` around the first whole-number occurrence of `value` (not part of a longer number).
 * "26 dashboard views", "26" → ["", "26", " dashboard views"]. Returns null when the label does not contain it.
 */
export function splitFigure(label: string, value: string): [string, string, string] | null {
  if (!value) return null;
  const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";
  let from = 0;
  while (from <= label.length - value.length) {
    const at = label.indexOf(value, from);
    if (at < 0) return null;
    if (!isDigit(label[at - 1]) && !isDigit(label[at + value.length])) {
      return [label.slice(0, at), value, label.slice(at + value.length)];
    }
    from = at + 1;
  }
  return null;
}

/** "1 step stays" / "3 steps stay": the generated figcaption reads correctly for any count. */
export function figcaptionText(before: number, after: number, kept: number): string {
  const stays = kept === 1 ? "1 step stays" : `${kept} steps stay`;
  return `Before: ${before} manual steps each cycle. After: ${after} automated stages. ${stays} with people.`;
}
