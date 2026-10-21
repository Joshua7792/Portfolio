"use client";

import { Fragment, useState, type CSSProperties } from "react";
import type { TechGroup, TechTile } from "@/content/tech-stack";
import styles from "./tech-stack.module.css";

type BoardProps = {
  groups: readonly TechGroup[];
  tiles: readonly TechTile[];
  /** Pyramid row sizes, widest first; their sum is tiles.length. */
  rows: readonly number[];
  allLabel: string;
  groupsLabel: string;
};

type TileStyle = CSSProperties & { "--tint"?: string; "--mask"?: string };

/**
 * Group chips plus the pyramid. One group is active at a time: its tiles show their colour, the others dim their icon and border (the name stays readable).
 * Tiles are plain list items (not links, not focusable); keyboard users get the colour through the chips, which are
 * toggle buttons. Row breaks are hidden `li` elements shown only on wide screens, so the list stays flat and the
 * layout below 1280px is a centred wrapping grid. A polite status line announces the active group and its tools.
 * Without JS the chips do nothing, so CSS hides them (`scripting: none`) and every tile stays at full colour.
 */
export function TechStackBoard({ groups, tiles, rows, allLabel, groupsLabel }: BoardProps) {
  const [active, setActive] = useState<TechGroup["id"] | null>(null);
  // Empty until the first chip press, so nothing is announced on load.
  const [status, setStatus] = useState("");
  const choose = (next: TechGroup["id"] | null) => {
    setActive(next);
    if (next === null) {
      setStatus(`Showing all ${tiles.length} tools.`);
      return;
    }
    const group = groups.find((item) => item.id === next);
    const names = tiles.filter((tile) => tile.group === next).map((tile) => tile.name);
    setStatus(`${group?.label}: ${names.length} tools, ${names.join(", ")}.`);
  };
  const lastOfRow = new Set<number>();
  let end = 0;
  for (const size of rows) {
    end += size;
    lastOfRow.add(end - 1);
  }

  return (
    <div>
      <div aria-label={groupsLabel} className={styles.chips} role="group">
        <button aria-pressed={active === null} className={styles.chip} onClick={() => choose(null)} type="button">{allLabel}</button>
        {groups.map((group) => (
          <button aria-pressed={active === group.id} className={styles.chip} key={group.id} onClick={() => choose(active === group.id ? null : group.id)} type="button">
            {group.label}
          </button>
        ))}
      </div>
      <p aria-atomic="true" className="sr-only" role="status">{status}</p>
      <ul className={styles.pyramid} role="list">
        {tiles.map((tile, index) => {
          const style: TileStyle = "file" in tile.icon
            ? { "--tint": tile.icon.color, "--mask": `url(/stack/${tile.icon.file}.svg)` }
            : {};
          return (
            <Fragment key={tile.name}>
              <li className={styles.tile} data-state={active === null ? "rest" : active === tile.group ? "on" : "dim"} style={style}>
                {"file" in tile.icon ? (
                  <span aria-hidden="true" className={styles.icon} />
                ) : (
                  <span aria-hidden="true" className={`${styles.icon} ${styles.monogram}`}>{tile.icon.monogram}</span>
                )}
                <span className={`t-label ${styles.name}`}>{tile.name}</span>
              </li>
              {lastOfRow.has(index) && index < tiles.length - 1 ? <li aria-hidden="true" className={styles.rowBreak} /> : null}
            </Fragment>
          );
        })}
      </ul>
    </div>
  );
}
