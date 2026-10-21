import type { Status } from "@/content/schema";

/** One mono badge per project status; the glyph shape carries the state without colour (filled, half, dashed). A new status is a type error here. */
const variantFor: Record<Status, "production" | "progress" | "sandbox"> = {
  "In production": "production",
  Shipped: "production",
  "In progress": "progress",
  "Paper / sandbox": "sandbox",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-badge status-${variantFor[status]} t-label`}><span aria-hidden="true" className="status-glyph" />{status}</span>;
}
