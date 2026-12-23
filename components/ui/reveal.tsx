"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cssVars } from "@/lib/css-vars";
import { motion } from "@/lib/motion";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Position among its siblings: 60ms per step, capped at 5 steps (300ms), from lib/motion.ts. */
  index?: number;
};

/**
 * `flow + in` reveal (TOKENS §4: 620ms, 14px rise, 60ms stagger; 200ms fade under reduced motion). Server-rendered
 * children stay server components. The hidden state exists only under html.js (set in the document head), so the
 * content is visible without JavaScript. app/globals.css owns the motion; this component only flips data-visible once
 * and passes the stagger as --reveal-delay. A Port inside it draws on the same flag. Inside a clipped pan rail the
 * observer sees only the visible part, so panels settle in as the rail brings them into the window.
 */
export function Reveal({ children, className = "", index = 0 }: RevealProps) {
  const element = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = element.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.05, rootMargin: "0px 0px -10% 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const step = Math.min(Math.max(index, 0), motion.delay.staggerMaxSteps);
  const style = step > 0 ? cssVars({ "--reveal-delay": `${step * motion.delay.staggerStep}ms` }) : undefined;
  return <div className={`reveal ${className}`.trim()} data-visible={visible} ref={element} style={style}>{children}</div>;
}
