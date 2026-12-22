# QR Xerox

Multi-store web platform for print and xerox shops. Each store displays a unique QR code; customers scan it on their phones, upload PDFs and images without logging in, and orders appear directly in that shop's dashboard.

## Documentation

- Start at [docs/README.md](docs/README.md) for the full documentation map and reading paths.
- Product source of truth: [QR_Xerox_Store_Automation_PRD.md](QR_Xerox_Store_Automation_PRD.md) and [QR_Xerox_Complete_Workflow_and_Feature_List.md](QR_Xerox_Complete_Workflow_and_Feature_List.md).
- Master delivery tracker: [docs/05-tracking/00-master-tracker.md](docs/05-tracking/00-master-tracker.md).

## Tech Stack

- **App:** Next.js (App Router), TypeScript (strict), Tailwind CSS v4, shadcn/ui, Zod, React Hook Form, TanStack Query
- **Auth:** Clerk (store staff & admins only; zero Clerk JS on public customer routes)
- **Database, Storage & Realtime:** Supabase PostgreSQL, Storage, Realtime (Mumbai `ap-south-1`)
- **Hosting & Monitoring:** Vercel (`bom1`), Sentry (`@sentry/nextjs`)
- **Testing:** Vitest, Testing Library, Supabase pgTAP, Playwright (`@clerk/testing`)

## Local Development

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

See [docs/06-living-docs/development-workflow.md](docs/06-living-docs/development-workflow.md) and [docs/02-system-design/16-project-structure-and-coding-standards.md](docs/02-system-design/16-project-structure-and-coding-standards.md) for scripts, test commands, and coding standards.
