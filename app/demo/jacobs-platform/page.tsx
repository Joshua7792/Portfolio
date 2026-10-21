import type { Metadata } from "next";
import { DemoShell, demoMetadata, type DemoSpec } from "../demo-shell";

const SPEC: DemoSpec = { slug: "jacobs-reporting-platform", path: "/demo/jacobs-platform", notice: "Synthetic data. Structure identical to production." };

export function generateMetadata(): Metadata {
  return demoMetadata(SPEC);
}

/** The reporting platform's synthetic-data build (public/demo/jacobs-platform). */
export default function JacobsPlatformDemoPage() {
  return <DemoShell spec={SPEC} />;
}
