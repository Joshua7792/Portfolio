import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { NewTabHint } from "./new-tab-hint";

type ButtonProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
  /** primary: accent fill (one per view). secondary: hairline outline on the canvas. */
  variant?: "primary" | "secondary";
  /** The two pill sizes (TOKENS §3): md 44px, lg 56px. */
  size?: "md" | "lg";
  /** Square pill holding only an icon. The accessible name must come from aria-label. */
  iconOnly?: boolean;
};

/**
 * v2 pill link (frozen after lane L0; styles in app/globals.css). Same-site page links ("/#work", "/work/x") render
 * next/link for client navigation; files (download), new tabs and external URLs stay plain anchors. A new tab always
 * gets rel="noopener" and the hidden cue. Press feedback is scale(0.97) at 120ms; hover only on fine pointers.
 */
export function Button({ children, className = "", variant = "primary", size = "md", iconOnly = false, href, rel, target, download, ...props }: ButtonProps) {
  const classes = ["button", `button-${variant}`, `button-${size}`, iconOnly ? "button-icon-only" : "", className].filter(Boolean).join(" ");
  const newTab = target === "_blank";
  if (href.startsWith("/") && !href.startsWith("//") && !download && !newTab) {
    return <Link className={classes} href={href} rel={rel} {...props}>{children}</Link>;
  }
  return (
    <a className={classes} download={download} href={href} rel={newTab ? (rel ?? "noopener") : rel} target={target} {...props}>
      {children}{newTab ? <NewTabHint /> : null}
    </a>
  );
}
