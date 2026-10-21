import { z } from "zod";

/**
 * Tech stack data (PLAN.md §2.4, D17, D26). Only tools with a source. Long items from the old skills list (pre-registered
 * LLM evals, audit trails, UAT, ETL) belong to the case studies, not to a tile.
 *
 * Sources, per group (line numbers are artifacts/resume/resume-v5.txt, SKILLS section, lines 72-79):
 * - ai: "Agents & tooling" (lines 73-74), "Selected projects" Joshua-OS stack (line 12); artifacts/content/content.md
 *   caseStudies stacks joshua-os, jevtrade, blog-poster.
 * - languages: "Languages & frameworks" (lines 75-76); content.md caseStudies stacks (jacobs-reporting-platform, btc-paper-bot).
 * - data: "Data & infra" (line 77: PostgreSQL and Supabase, Microsoft SQL Server, SQLite); content.md caseStudies stacks (megateam).
 * - business: artifacts/v3/PLAN.md D26 (line 26: Excel, Word, SharePoint, Autodesk Construction Cloud, Power Automate,
 *   Microsoft 365 admin, Primavera P6).
 * - delivery: "Data & infra" (lines 77-78: Docker, Git, GitHub Actions, Azure DevOps) and "Practices" (line 79: pytest, Jest,
 *   Playwright). The old site.ts skills block is superseded by this file (2026-10-21).
 * Icons: public/stack/*.svg, licences in artifacts/v3/stack-icons-licence.md. A tile without a licensed mark gets a monogram.
 */

const nonempty = z.string().trim().min(1);

export const groupSchema = z.strictObject({ id: z.enum(["ai", "languages", "data", "business", "delivery"]), label: nonempty });

const iconSchema = z.union([
  /** `file` is the basename in public/stack (no extension); `color` is the tint shown on hover or when the group is active. */
  z.strictObject({ file: z.string().regex(/^[a-z0-9]+$/), color: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }),
  z.strictObject({ monogram: z.string().trim().min(1).max(4) }),
]);

export const tileSchema = z.strictObject({ name: nonempty, icon: iconSchema, group: groupSchema.shape.id });

export const techStackSchema = z
  .strictObject({
    heading: nonempty,
    allLabel: nonempty,
    groupsLabel: nonempty,
    groups: z.array(groupSchema).min(1),
    tiles: z.array(tileSchema).min(1),
  })
  .superRefine((value, ctx) => {
    const ids = new Set(value.groups.map((group) => group.id));
    value.tiles.forEach((tile, index) => {
      if (!ids.has(tile.group)) ctx.addIssue({ code: "custom", path: ["tiles", index, "group"], message: `unknown group ${tile.group}` });
    });
  });

export type TechStack = z.infer<typeof techStackSchema>;
export type TechTile = z.infer<typeof tileSchema>;
export type TechGroup = z.infer<typeof groupSchema>;

const svg = (file: string, color: string) => ({ file, color });
const mono = (monogram: string) => ({ monogram });

export const techStack: TechStack = techStackSchema.parse({
  heading: "The tools I build with",
  allLabel: "All",
  groupsLabel: "Filter tools by group",
  groups: [
    { id: "ai", label: "AI and agents" },
    { id: "languages", label: "Languages and frameworks" },
    { id: "data", label: "Data" },
    { id: "business", label: "Business systems" },
    { id: "delivery", label: "Testing and delivery" },
  ],
  tiles: [
    { name: "Claude Code", icon: svg("claude", "#D97757"), group: "ai" },
    { name: "MCP servers", icon: svg("modelcontextprotocol", "#EEF1F3"), group: "ai" },
    { name: "Exa", icon: mono("Ex"), group: "ai" },
    { name: "Firecrawl", icon: mono("Fc"), group: "ai" },

    { name: "Python", icon: svg("python", "#4B8BBE"), group: "languages" },
    { name: "TypeScript", icon: svg("typescript", "#3178C6"), group: "languages" },
    { name: "JavaScript", icon: svg("javascript", "#F7DF1E"), group: "languages" },
    { name: "Node.js", icon: svg("nodedotjs", "#5FA04E"), group: "languages" },
    { name: "C#", icon: svg("csharp", "#B466B0"), group: "languages" },
    { name: ".NET", icon: svg("dotnet", "#8A6BF0"), group: "languages" },
    { name: "Java", icon: svg("java", "#E76F00"), group: "languages" },
    { name: "FastAPI", icon: svg("fastapi", "#009688"), group: "languages" },
    { name: "React", icon: svg("react", "#61DAFB"), group: "languages" },
    { name: "Expo", icon: svg("expo", "#EEF1F3"), group: "languages" },

    { name: "PostgreSQL", icon: svg("postgresql", "#4169E1"), group: "data" },
    { name: "Supabase", icon: svg("supabase", "#3FCF8E"), group: "data" },
    { name: "SQLite", icon: svg("sqlite", "#44A5D4"), group: "data" },
    { name: "SQL Server", icon: svg("microsoftsqlserver", "#E5524F"), group: "data" },

    { name: "Excel", icon: mono("Xl"), group: "business" },
    { name: "Word", icon: mono("Wd"), group: "business" },
    { name: "SharePoint", icon: mono("Sp"), group: "business" },
    { name: "Autodesk Construction Cloud", icon: mono("ACC"), group: "business" },
    { name: "Power Automate", icon: mono("PA"), group: "business" },
    { name: "Microsoft 365 admin", icon: mono("365"), group: "business" },
    { name: "Primavera P6", icon: mono("P6"), group: "business" },

    { name: "pytest", icon: svg("pytest", "#0A9EDC"), group: "delivery" },
    { name: "Jest", icon: svg("jest", "#C21325"), group: "delivery" },
    { name: "Playwright", icon: svg("playwright", "#2EAD33"), group: "delivery" },
    { name: "GitHub Actions", icon: svg("githubactions", "#2088FF"), group: "delivery" },
    { name: "Azure DevOps", icon: svg("azuredevops", "#0078D7"), group: "delivery" },
    { name: "Docker", icon: svg("docker", "#2496ED"), group: "delivery" },
    { name: "Git", icon: svg("git", "#F03C2E"), group: "delivery" },
  ],
});
