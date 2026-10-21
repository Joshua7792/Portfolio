import Link from "next/link";
import styles from "./brand.module.css";

type BrandProps = { name: string; size: 24 | 28; onClick?: () => void };

/** Wordmark in the signal-path grammar: an accent node, a short line, the name. Links home. Footer and menu use it. */
export function Brand({ name, size, onClick }: BrandProps) {
  return <Link aria-label={name} className={`${styles.brand} ${size === 24 ? styles.small : ""}`} href="/" onClick={onClick}>
    <span aria-hidden="true" className={styles.node} />
    <span aria-hidden="true" className={styles.wire} />
    <span aria-hidden="true" className={styles.name}>{name}</span>
  </Link>;
}
