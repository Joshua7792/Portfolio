import Image from "next/image";
import { assetExists, requireAsset } from "@/lib/assets";

type ImageFrameProps = {
  src: string;
  alt: string;
  className?: string;
  /** Above-the-fold LCP image: preloaded and fetched at high priority. */
  priority?: boolean;
  /** Fetch now instead of lazily, for images inside a clipped pan rail where the browser's lazy rule would load them late. */
  eager?: boolean;
  /** The page cannot ship without it: a production build fails when the file is missing (lib/assets requireAsset). */
  required?: boolean;
  placeholderLabel?: string;
  sizes?: string;
};

/** Image frame: the real file, or a same-size placeholder that names the public path. Surface and radius come from the global .image-frame. */
export function ImageFrame({ src, alt, className = "", priority = false, eager = false, required = false, placeholderLabel, sizes = "(min-width: 1024px) 50vw, 100vw" }: ImageFrameProps) {
  const available = required ? requireAsset(src) : assetExists(src);
  return (
    <div className={`image-frame ${className}`.trim()}>
      {available ? <Image alt={alt} fetchPriority={priority ? "high" : undefined} fill loading={eager ? "eager" : undefined} preload={priority} sizes={sizes} src={src} /> :
        <div aria-label={`Placeholder for ${src}`} className="placeholder" role="img"><span className="t-label">{placeholderLabel ?? src}</span></div>}
    </div>
  );
}
