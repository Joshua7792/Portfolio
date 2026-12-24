import type { Status } from "@/content/schema";

/**
 * The one status badge (work cards and case pages): a mono label whose glyph carries the state without colour, filled =
 * live, half = in progress, dashed = paper / sandbox or past. A new status in content/schema.ts is a type error here until it
 * gets a glyph.
 */
const variantFor: Record<Status, "production" | "progress" | "sandbox"> = {
  "In production": "production",
  Shipped: "production",
  "In use": "production",
  "In progress": "progress",
  "Past project, prototype": "sandbox",
  "Paper / sandbox": "sandbox",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-badge status-${variantFor[status]} t-label`}><span aria-hidden="true" className="status-glyph" />{status}</span>;
}
