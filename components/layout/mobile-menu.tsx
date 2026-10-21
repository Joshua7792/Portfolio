"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DownloadIcon, Icon } from "@/components/ui/icon";
import { Brand } from "@/components/layout/brand";
import { cssVars } from "@/lib/css-vars";
import { motion } from "@/lib/motion";
import styles from "./mobile-menu.module.css";

/* Plain props from the TopStrip: this client file must never import content/site.ts (it is server-only, and
   importing it would ship the whole content object and Zod to every browser). */
type MobileMenuProps = {
  name: string;
  items: ReadonlyArray<{ label: string; href: string }>;
  ctaLabel: string;
  resumeHref: string;
  /** Id of the stage the viewport is in (home only); that row gets aria-current="step". */
  currentId?: string;
};

// TOKENS §4 menu motion, passed to the CSS as custom properties.
const panelMotion = cssVars({
  "--menu-open": motion.duration.ui,
  "--menu-item": motion.duration.ui,
  "--menu-close": motion.duration.hover,
});
const DESKTOP = "(min-width: 1024px)"; // the trigger is hidden at lg and up
const FOCUSABLE = "a[href], button:not([disabled])";

function itemDelay(index: number) {
  return cssVars({ "--menu-item-delay": `${(index + 1) * motion.delay.staggerStep}ms` });
}

/** Everything a pointer or keyboard could reach behind the dialog: main, footer, skip link, the rest of the strip. */
function backgroundOf(panel: HTMLElement): HTMLElement[] {
  const stripParts = [...(panel.parentElement?.children ?? [])].filter((node): node is HTMLElement => node instanceof HTMLElement && node !== panel);
  const page = [...document.querySelectorAll<HTMLElement>("body > .skip-link, body > main, body > footer")];
  return [...page, ...stripParts];
}

/** Mobile menu: modal dialog, background inert, focus trapped, Esc / Close return focus to the trigger. */
export function MobileMenu({ name, items, ctaLabel, resumeHref, currentId }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const returnFocus = useRef(false);

  // Stable (refs and state setters only), so the open effect can list it as a dependency.
  const close = useCallback((focusTrigger: boolean) => {
    if (closeTimer.current !== undefined) return;
    returnFocus.current = focusTrigger;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined;
      setClosing(false);
      setOpen(false);
    }, motion.ms.hover);
  }, []);

  useEffect(() => {
    const dialog = panel.current;
    if (!open || !dialog) return;
    // html is the scroller (body carries overflow-x: clip), so the lock goes on the root element.
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const triggerButton = trigger.current;
    const background = backgroundOf(dialog);
    background.forEach((node) => { node.inert = true; });
    dialog.querySelector<HTMLElement>("[data-menu-close]")?.focus();

    // On the document, not the panel: Escape and the trap still work after a click on the panel's dead space.
    function onKeyDown(event: KeyboardEvent) {
      if (!dialog) return;
      if (event.key === "Escape") { event.preventDefault(); close(true); return; }
      if (event.key !== "Tab") return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = focusable[0];
      const last = focusable.at(-1);
      const active = document.activeElement;
      const outside = !dialog.contains(active) || active === dialog;
      if (event.shiftKey && (active === first || outside)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (active === last || outside)) { event.preventDefault(); first?.focus(); }
    }
    // A viewport that grows past lg hides the trigger; close so the page does not stay locked behind a stale panel.
    const desktop = window.matchMedia(DESKTOP);
    function onBreakpoint(event: MediaQueryListEvent) { if (event.matches) close(false); }

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onBreakpoint);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onBreakpoint);
      background.forEach((node) => { node.inert = false; });
      root.style.overflow = previousOverflow;
      // After inert is cleared, or the focus call would be ignored.
      if (returnFocus.current) triggerButton?.focus();
      returnFocus.current = false;
    };
  }, [open, close]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return <>
    <button aria-controls="mobile-menu" aria-expanded={open} aria-haspopup="dialog" aria-label="Open menu" className={styles.trigger} onClick={() => setOpen(true)} ref={trigger} type="button">
      <span aria-hidden="true" className={styles.bars}><span /><span /></span>
    </button>
    {open && <div aria-label="Menu" aria-modal="true" className={`${styles.panel} ${closing ? styles.closing : ""}`}
      data-lenis-prevent="" id="mobile-menu" ref={panel} role="dialog" style={panelMotion} tabIndex={-1}>
      <div className={`container ${styles.head}`}>
        <Brand name={name} onClick={() => close(false)} size={24} />
        <button aria-label="Close menu" className={styles.close} data-menu-close onClick={() => close(true)} type="button"><Icon name="close" /></button>
      </div>
      <nav aria-label="Main" className={`container ${styles.links}`}>
        {/* Link clicks navigate to the section; focus follows the fragment target, not the trigger. */}
        {items.map((item, index) => (
          <Link aria-current={item.href === `#${currentId}` ? "step" : undefined} className={styles.item} href={`/${item.href}`} key={item.href}
            onClick={() => close(false)} style={itemDelay(index)}>
            {item.label}
          </Link>
        ))}
        <div className={styles.ctaRow} style={itemDelay(items.length)}>
          <Button className={styles.cta} download href={resumeHref} size="lg">{ctaLabel}<DownloadIcon /></Button>
        </div>
      </nav>
    </div>}
  </>;
}
