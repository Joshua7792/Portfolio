import styles from "./stat-tile.module.css";

/** Values longer than 8 characters (e.g. "66 / 90 / 14") step down one size and never wrap. */
const LONG_VALUE = 8;

export function StatTile({ value, label }: { value: string; label: string }) {
  const valueClass = value.length > LONG_VALUE ? `${styles.value} ${styles.long}` : styles.value;
  return <div className={`stat-tile ${styles.tile}`}><p className={valueClass}>{value}</p><p className={`t-small ${styles.label}`}>{label}</p></div>;
}
