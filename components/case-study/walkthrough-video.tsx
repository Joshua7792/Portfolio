"use client";

import { useRef, useState } from "react";
import type { WalkthroughClip } from "./case-assets";
import media from "./case-media.module.css";
import styles from "./walkthrough.module.css";

/**
 * A recorded, silent walkthrough (the sibling of the GIF Walkthrough). Same rule as the GIF (WCAG 2.2.2 ruling, spec
 * §14.7 amended): nothing moves until the reader presses play. No autoplay and preload="none", so every reader,
 * reduced motion included, sees the poster and no video bytes load until play. The 44px "Play walkthrough" pill makes
 * the poster read as a video; it goes away once playback starts, and the native controls (keyboard play, pause, seek;
 * they also work before hydration) take over. The box is 16:9 at a fixed aspect ratio (no layout shift). The video has
 * no audio, so the figure's caption, which lists the steps shown, is its text alternative (WCAG 1.2.1).
 */
export function WalkthroughVideo({ clip }: { clip: WalkthroughClip }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const play = () => {
    const element = video.current;
    if (!element) return;
    element.focus();
    // A refused play() (rare: the video is muted) leaves the poster and the native controls in place; nothing to report.
    element.play().catch(() => undefined);
  };

  return (
    <div className={`${media.box} ${media.wide}`}>
      <video aria-label={clip.label} className={styles.video} controls muted onPlay={() => setStarted(true)} playsInline
        poster={clip.poster} preload="none" ref={video}>
        <source src={clip.webm} type="video/webm" />
        {clip.mp4 ? <source src={clip.mp4} type="video/mp4" /> : null}
      </video>
      {started ? null : (
        <button className={`button button-primary ${styles.toggle} ${styles.center}`} onClick={play} type="button">
          Play walkthrough
        </button>
      )}
    </div>
  );
}
