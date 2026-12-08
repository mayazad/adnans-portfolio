<div align="center">

<a href="https://adnans-portfolio-alpha.vercel.app"><img src=".github/preview.png" alt="Portfolio of Md Adnan Hossain Mayaz, with Zad, the site's AI guide" width="100%"></a>

# Md Adnan Hossain Mayaz · Portfolio

**Software and AI engineering portfolio with a built-in AI guide that answers only from the site's own content and cites its sources.**

### [**Visit the live site →**](https://adnans-portfolio-alpha.vercel.app)

[![Live site](https://img.shields.io/badge/Live-adnans--portfolio--alpha.vercel.app-000000?logo=vercel&logoColor=white)](https://adnans-portfolio-alpha.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![Groq](https://img.shields.io/badge/Groq-gpt--oss--120b-F55036)](https://groq.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

</div>

---

## Overview

This is my personal portfolio: projects, case studies, skills, education, experience, a printable CV and a contact form. Everything on it is edited from a private admin panel, so updating content never needs a code change.

Its main feature is **Zad**, an AI guide drawn on a canvas. Visitors can ask Zad anything about my work. Zad answers only from what is written on the site, cites the exact paragraph each sentence came from, and flies over to highlight it on the page. When the site doesn't say something, Zad says it doesn't know instead of guessing.

## Features

### Zad, the AI guide

- **Grounded answers.** Every answer is built from a compact, token-counted snapshot of the site's content. Each line in the snapshot has an ID, and every sentence in an answer must cite one. Unknown citations are repaired or the answer is refused.
- **Shows its sources.** Zad types out the answer, then flies to the cited paragraph and highlights it. Answers can include buttons to open a project, start a guided tour, download the CV or visit a live demo.
- **Guided tours.** Case studies have step-by-step "walk me through it" tours that move through the page.
- **A character, not a chat widget.** Zad perches beside the content, greets visitors on their first visit, reacts when they scroll too fast, and can be flung to the edge of the screen to lurk out of the way. How often it speaks (quiet, balanced or chatty) is set in admin.
- **Safe to leave public:**
  - Cheap checks before any model call catch prompt-injection attempts and personal questions.
  - Each visitor gets 20 new questions a day.
  - The whole site has a daily token budget.
  - Repeat questions are answered from a cache keyed to the current content version.
  - Visitors are counted by a daily-salted hash; no raw IP addresses are stored.
- **Resilient.** If the main model (`openai/gpt-oss-120b`) is rate limited, the guide falls back to `openai/gpt-oss-20b`. Without an API key it runs in an offline practice mode.
- **Evaluated.** A test set of 16 questions checks answers and citations against a fixed fixture (16 of 16 pass).

### Content and admin

- Admin panel for the profile, projects and case studies, skills, experience timeline, appearance and contact inbox.
- Case studies with problem, approach, decisions, results, stats, links, an architecture diagram and a guided tour.
- Appearance settings for palette, font, light or night theme, and Zad's talkativeness.
- The CV is rendered from the same content with a print stylesheet, plus a downloadable PDF that can be replaced from admin.
- Publishing in admin refreshes the site and Zad's knowledge immediately (`updateTag` cache invalidation).

### Production details

- Responsive from 375 px phones up, light and night themes, and reduced-motion support.
- SEO: per-page metadata, generated Open Graph images for each project, a sitemap, `robots.txt`, a web manifest, JSON-LD and a custom 404 page.
- Security headers (HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `nosniff`).
- Row-level security on every table. Admin access is limited to one listed account, and public sign-up is disabled.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| Styling | Tailwind CSS 4 and hand-written CSS |
| Data and auth | Supabase (Postgres, Auth, Storage, row-level security) |
| AI | Groq API: `openai/gpt-oss-120b`, falling back to `openai/gpt-oss-20b` |
| Validation | Zod |
| Hosting | Vercel |

## How the guide answers a question

```mermaid
flowchart LR
  Q[Visitor question] --> S{Screen:<br/>injection or<br/>personal?}
  S -- yes --> F[Fixed reply]
  S -- no --> C{Cached for this<br/>content version?}
  C -- yes --> R[Answer]
  C -- no --> B{Within visitor and<br/>daily budget?}
  B -- no --> L[Polite limit message]
  B -- yes --> M[Groq model with<br/>content snapshot]
  M --> V{Citations valid?}
  V -- yes --> R
  V -- no --> M2[Repair or retry once,<br/>then refuse]
  R --> Z[Zad types the answer,<br/>flies to the cited paragraph]
```

## Getting started

### Prerequisites

- Node.js 20 or newer
- A [Supabase](https://supabase.com) project (optional for local development)
- A [Groq](https://console.groq.com) API key (optional: without one the guide runs in practice mode)

### Run locally

```bash
git clone https://github.com/mayazad/adnans-portfolio.git
cd adnans-portfolio
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. With no keys set, the site runs on sample content and the admin pages show setup steps.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | For content and admin | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | For content and admin | Public key, safe in the browser (row-level security applies) |
| `SUPABASE_SECRET_KEY` | For content and admin | Server-only key for the contact form, guide cache and budget |
| `GROQ_API_KEY` | For live answers | Groq API key; without it the guide runs in practice mode |
| `NEXT_PUBLIC_SITE_URL` | In production | Public address used by share images, the sitemap and `robots.txt` |

Never commit `.env.local`; it is ignored by git.

### Set up Supabase

1. Create a Supabase project.
2. In **Authentication > Sign In / Providers**, turn off **Allow new users to sign up**.
3. In **Authentication > Users**, add your admin account.
4. In `supabase/migrations/0001_init.sql`, replace `YOUR_ADMIN_EMAIL` with that account's email.
5. Run the migrations in order (`0001` to `0006`) in the SQL editor.
6. Add the project URL and keys to `.env.local`, then sign in at `/admin/login`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run dev:clean` | Clear the dev cache, then start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run eval` | Run the guide's test set (`npm run eval -- <case-id>` for one case) |

## Project structure

```text
app/
  (site)/              Public pages: home, work/[slug] case studies, cv, privacy
  admin/               Admin panel: profile, projects, skills, experience, appearance, inbox
  api/guide/           The guide's endpoint
  api/contact/         Contact form (server-side insert only)
  sitemap.ts, robots.ts, manifest.ts, icon.svg, opengraph images
components/
  guide/               Guide panel and Zad (canvas engine, home card)
  site/                Header, footer, diagram, contact form and other UI
lib/
  content/             Content types, schemas, cached getters, sample content
  guide/               Snapshot builder, agent, screening, cache and budget, practice mode
  supabase/            Browser, server and public clients
supabase/migrations/   Database schema and row-level security policies
evals/                 Guide test cases and latest results
scripts/               Eval runner and content seed script
proxy.ts               Keeps signed-out visitors out of /admin
```

## Deployment

The site is deployed on [Vercel](https://vercel.com) at **[adnans-portfolio-alpha.vercel.app](https://adnans-portfolio-alpha.vercel.app)**. Every push to `main` deploys to production automatically.

To deploy your own copy:

1. Import the repository in Vercel (the Next.js preset needs no changes).
2. Add the environment variables above. `NEXT_PUBLIC_SITE_URL` is optional on Vercel: without it, the production `.vercel.app` address is used. Set it when you add a custom domain.
3. Deploy. Content changes are then made in `/admin` and appear without a redeploy.

## Contact

**Md Adnan Hossain Mayaz**, Software Engineering student (Data Science major), Daffodil International University

- Website: [adnans-portfolio-alpha.vercel.app](https://adnans-portfolio-alpha.vercel.app)
- Email: [mdadnanhossainmayaz@gmail.com](mailto:mdadnanhossainmayaz@gmail.com)
- GitHub: [@mayazad](https://github.com/mayazad)

## License

© 2026 Md Adnan Hossain Mayaz. All rights reserved. The code is public for reference; the written content, CV and the Zad character may not be reused without permission.
