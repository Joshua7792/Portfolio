# Joshua Santiago, portfolio

Live: https://portfolio-sigma-three-tmrj6hp9mg.vercel.app

One landing page, eight case studies with measured results, a synthetic-data demo of a reporting platform, and a resume download. Every claim on the site traces to a sourced line in a content file that is not shipped.

## Stack

Next.js (App Router, static prerender), TypeScript strict, Tailwind v4 with design tokens, Zod for the content schema. No CMS, no database, no analytics, no cookie banner.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build
npm run typecheck
npm run lint
```

With a production server on port 3001 (`npx next start -p 3001`):

```bash
npm run check:links   # every internal and external link, plus fragments
npm run check:a11y    # axe on every route at 375 and 1440
```

## Public code behind the case studies

- https://github.com/Joshua7792/agent-os-showcase
- https://github.com/Joshua7792/jev-eval-harness
- https://github.com/Joshua7792/blog-poster

The Jacobs reporting platform and field app are private. Their case studies use synthetic data with the production structure.
