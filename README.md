# MailMint

MailMint is a multi-user web application for job seekers that combines an AI email template builder with a job search and outreach workflow. Users find relevant roles across many job boards, rank them against their resume with Google Gemini, send personalised outreach from their own Gmail account, and track every application in one place.

Each user signs in with Google and brings their own Gemini API key and Gmail App Password. These credentials are encrypted with AES-256-GCM before storage and are only decrypted in server memory for the duration of a single request or send.

For the full system design, request flows and security model, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

![MailMint](./public/main.png)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Data Model](#data-model)
- [Security](#security)
- [Contributing](#contributing)
- [Acknowledgements](#acknowledgements)

---

## Features

### Email Template Builder
- **AI generation** – describe an email in plain language and Gemini produces a structured, editable template.
- **Drag-and-drop editor** – compose emails from columns, text, buttons, images, logos, dividers and social icons.
- **Property panels** – adjust colours, spacing, typography, alignment and links for any selected element.
- **Desktop and mobile preview** – check the layout at both screen sizes before sending.
- **HTML export** – view and copy the generated HTML.
- **Template library** – save, reopen, update and delete templates from the dashboard.

### Job Matcher
- **Aggregated listings** from Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Recruitee, Remotive, Remote OK, Arbeitnow, Himalayas, Jobicy, Hacker News "Who is Hiring" and Simplify internships.
- **Optional JSearch integration** – users who add their own RapidAPI key in Settings also receive LinkedIn, Indeed and Glassdoor listings.
- **Resume-based ranking** – Gemini scores each role against the uploaded resume. Results are sorted newest first by default, with a "Best match" sort available after ranking.

### Outreach
- **Personalised emails** – generate a tailored email per recruiter from a job description.
- **Bulk boilerplate sends** – send one introduction to many contacts.
- **Scheduled delivery** – campaigns are queued in Convex and sent minutes apart by scheduled functions, so sending continues after the browser tab is closed. Campaigns can be monitored and cancelled.
- **Resume attachment** – optionally attach the stored resume PDF to each email.

### Application Tracker
- Every sent email and every job marked as applied is logged automatically.
- Update status (in process, interviewing, successful, rejected) and notes.
- Import existing records and export to CSV or Excel.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router), React 18 |
| Styling | Tailwind CSS, Radix UI primitives, Lucide icons |
| Authentication | NextAuth.js with Google OAuth 2.0 |
| Database and storage | [Convex](https://convex.dev/) – tables, file storage, scheduler and cron jobs |
| Cache and rate limiting | Redis ([Upstash](https://upstash.com/), serverless) – atomic Lua token buckets and a shared job-search cache; optional, falls back to Convex |
| AI | Google Gemini via `@google/generative-ai` (model configurable through `GEMINI_MODEL`) |
| Email delivery | Nodemailer over Gmail SMTP, using each user's App Password |
| Resume parsing | `pdf-parse` |
| Hosting | Vercel (application) and Convex (backend) |
| CI/CD | GitHub Actions (lint, Vitest unit + Redis integration tests, build, Convex deploy), Dependabot |

---

## Architecture Overview

```
Browser ──(session cookie)──> Next.js middleware ──> API routes (withUser)
                                                        │
                       ┌────────────────────────────────┼──────────────────────────┐
                       │                                │                          │
                Gemini API (user key)       Convex (secret + userId)       Job board APIs
                                              │            │
                                         Database     Scheduler ──> emailSender ──> Gmail SMTP
```

- The browser never sends a user ID that the server trusts; identity comes only from the verified session.
- Every Convex function requires `CONVEX_SERVER_SECRET` and checks that the requested record belongs to the calling user.
- Per-user rate limits (token buckets in Redis, or in Convex when Redis isn't configured) apply to AI calls, sends and job searches.
- Job search results are cached in Redis for 10 minutes (one key per search, at most two Redis commands) and shared between users, so repeat searches skip the external APIs. Boards queried with a user's own key (JSearch) are never cached.

---

## Getting Started

### Prerequisites

- Node.js 22 or later
- A [Convex](https://convex.dev/) account
- A Google Cloud project with an OAuth 2.0 client ID (type "Web application")

### Installation

```bash
git clone https://github.com/Sidd0770/MailMint.git
cd MailMint
npm install
```

### Local Configuration

1. Copy the example environment file and fill in the values (see [Environment Variables](#environment-variables)):

   ```bash
   cp .env.example .env.local
   ```

2. In the Google Cloud Console, add the redirect URI `http://localhost:3000/api/auth/callback/google` to your OAuth client.

3. Push the Convex schema and functions, then copy the shared secrets to Convex:

   ```bash
   npm run convex:dev        # keep running in a separate terminal
   npm run convex:sync-env
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000), sign in with Google, and add your Gemini API key, Gmail App Password and resume on the **Settings** page.

### Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Vitest suite (Redis integration tests run only when Redis env vars are set) |
| `npm run convex:dev` | Run the Convex development deployment and push functions |
| `npm run convex:sync-env` | Copy shared secrets to Convex (append `-- --prod` for production) |
| `npm run convex:deploy` | Deploy Convex functions to production |

---

## Environment Variables

All variables are documented in [`.env.example`](./.env.example), including commands for generating secrets.

| Variable | Required | Description |
|---|---|---|
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth client secret (server-only) |
| `NEXTAUTH_URL` | Yes | Public URL of the app |
| `NEXTAUTH_SECRET` | Yes | Secret used to encrypt session tokens |
| `CONVEX_URL` | Yes | Convex deployment URL used by the server |
| `NEXT_PUBLIC_CONVEX_URL` | Yes | Convex deployment URL used by the Convex CLI |
| `CONVEX_SERVER_SECRET` | Yes | Shared secret required by every Convex function |
| `CREDENTIALS_ENCRYPTION_KEY` | Yes | 32-byte base64 key for encrypting user credentials |
| `ALLOWED_EMAILS` | No | Comma-separated invite list; empty allows any verified Google account |
| `GEMINI_MODEL` | No | Override the default Gemini model |
| `CONVEX_DEPLOY_KEY` | No | Production deploy key; add it as a GitHub Actions secret so CI deploys Convex |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | No | Upstash Redis REST credentials (added automatically by the Vercel Marketplace integration). `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work. Without them, rate limits use Convex and job search is not cached |
| `GOOGLE_SHEETS_SERVICE_ACCOUNT_EMAIL` / `GOOGLE_SHEETS_SERVICE_ACCOUNT_PRIVATE_KEY` | No | Service account for the **My Sheet** page (Google Sheets sync). See below |
| `*_COMPANIES` | No | Company lists for Greenhouse, Lever, Ashby, SmartRecruiters, Workable and Recruitee |

> **Important:** back up `CREDENTIALS_ENCRYPTION_KEY`. If it is changed or lost, every stored Gemini key and App Password becomes unreadable and users must re-enter them.

No shared Gemini, Gmail or RapidAPI keys are needed; each user supplies their own in Settings.

### Google Sheets sync (My Sheet)

The **My Sheet** page lists the rows of a job-tracker sheet's *Job Openings* and *Hackathons…* tabs. **Mark applied** writes `Applied` into that row's *Status* column, appends it to the *Applied* tab, and adds it to the Applications tracker. Later status changes in the tracker (Interviewing, Offer, Rejected) are written back too.

1. In Google Cloud, create a project (or reuse the OAuth one), enable the **Google Sheets API**, and create a **service account**. Under *Keys*, add a JSON key.
2. Put `client_email` in `GOOGLE_SHEETS_SERVICE_ACCOUNT_EMAIL` and `private_key` (one line, keep the `\n`) in `GOOGLE_SHEETS_SERVICE_ACCOUNT_PRIVATE_KEY`. Never commit the JSON file.
3. Share your sheet with the service account email as an **Editor**, then paste the sheet link in **Settings → Job tracker Google Sheet**.

---

## Deployment

MailMint is designed to run on Vercel with a Convex backend.

1. **Google OAuth** – add `https://<your-domain>/api/auth/callback/google` as an authorised redirect URI. Publish the OAuth consent screen (or add test users) so others can sign in.
2. **Convex** – deploy functions with `npx convex deploy`, then run `npm run convex:sync-env -- --prod`.
3. **Vercel** – import the repository and add every variable from `.env.example`, setting `NEXTAUTH_URL` to your domain and `CONVEX_URL` to the production Convex URL.
4. **Redis (optional, recommended)** – in Vercel open **Storage → Create Database → Upstash for Redis**, choose the **Free** plan, and connect it to the project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` to every environment; no server to run. For local development, run `vercel env pull .env.local` or paste the two values into `.env.local`.
5. **CI/CD** – the GitHub Actions workflow in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs on every pull request and push:
   - **check:** `npm ci`, ESLint, Vitest (including the rate limiter's Lua script against a real Redis service container), and `next build`.
   - **deploy-convex:** on pushes to `main` that pass the checks, runs `npx convex deploy`. Create a production deploy key in the Convex dashboard (**Settings → Deploy keys**) and save it as the `CONVEX_DEPLOY_KEY` repository secret (**GitHub → Settings → Secrets and variables → Actions**).

   Vercel builds the frontend from Git as before; keep its build command as `npm run build` so Convex is deployed once, by CI. Protect `main` with a branch rule that requires the **Lint, test and build** check, so nothing reaches production without passing it.

### Running it for free

Every service in the stack has a free plan that covers a personal project. Nothing below needs a payment method, and none of them start charging on their own:

| Service | Plan | Limits that matter | What happens at the limit |
|---|---|---|---|
| Vercel | Hobby | Non-commercial use; generous function and bandwidth quotas | Paused until the next cycle, no charge |
| Convex | Free | Function calls, storage and bandwidth quotas | Paused or throttled, no charge |
| Upstash Redis | **Free** (pick it explicitly, not Pay as You Go) | 500K commands/month, 250 MB | Commands are rejected; the app falls back to Convex for rate limits and fetches jobs directly |
| GitHub Actions | Public repository | Unlimited minutes on standard runners | — |
| Dependabot | — | Free | — |

The app is built to stay well inside these limits: each rate-limit check is one Redis command (a single Lua script), each job search uses at most two, cached results expire after 10 minutes, and payloads over 1 MB are never stored. Roughly, 500K commands covers ~150K rate-limited requests or job searches a month.

Two things would add cost, so avoid them: upgrading the Upstash database to Pay as You Go or a fixed plan, and making the GitHub repository private (private repositories get 2,000 free Actions minutes a month, and GitHub's default $0 spending limit stops runs after that rather than billing).

---

## Project Structure

```
MailMint/
├── app/
│   ├── (main)/
│   │   ├── applications/        # Application tracker
│   │   ├── dashboard/           # Template library and creation
│   │   ├── editor/[templateId]/ # Drag-and-drop email editor
│   │   ├── jobs/                # Job matcher
│   │   ├── outreach/            # Outreach campaigns
│   │   └── settings/            # Credentials and resume
│   ├── api/                     # Route handlers (see API Reference)
│   ├── signin/  privacy/  terms/
│   └── layout.js, page.js, provider.js
├── components/
│   ├── custom/                  # Feature components (editor, jobs, outreach, settings)
│   ├── Element/                 # Email elements (button, text, image, logo, divider, social)
│   ├── LayoutElements/          # Column layout
│   └── ui/                      # Shared UI primitives
├── context/                     # React context providers
├── convex/                      # Schema, queries, mutations, actions, crons
│   └── lib/                     # Encryption, email formatting, server-secret checks
├── lib/
│   ├── jobs/                    # Job board integrations
│   ├── auth.js, api.js          # Session handling and withUser() wrapper
│   ├── gemini.js, email.js, pdf.js
│   └── rateLimit.js, redis.js, userCredentials.js
├── docs/ARCHITECTURE.md
├── scripts/sync-convex-env.mjs
└── middleware.js                # Sign-in gate
```

---

## API Reference

All routes require an authenticated session and are wrapped by `withUser()`, which resolves the user from the session cookie.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/me` | Current user and setup status |
| `PUT`, `DELETE` | `/api/credentials` | Save or remove Gemini, Gmail and RapidAPI credentials |
| `GET`, `POST`, `DELETE` | `/api/resume` | Retrieve, upload or remove the stored resume |
| `POST` | `/api/parse-resume` | Extract text from a resume PDF |
| `GET` | `/api/fetch-jobs` | Aggregate listings from the configured job boards |
| `POST` | `/api/match-jobs` | Rank jobs against the resume with Gemini |
| `POST` | `/api/ai-email-generator` | Generate an email template from a prompt |
| `POST` | `/api/generate-outreach-email` | Generate a personalised outreach email |
| `POST` | `/api/sendEmail` | Send a single email through the user's Gmail |
| `GET`, `POST` | `/api/templates` | List or create templates |
| `GET`, `PUT`, `DELETE` | `/api/templates/[tid]` | Read, update or delete a template |
| `GET`, `POST` | `/api/campaigns` | List or start outreach campaigns |
| `GET` | `/api/campaigns/[id]` | Campaign progress |
| `POST` | `/api/campaigns/[id]/cancel` | Cancel pending sends in a campaign |
| `GET`, `POST` | `/api/applications` | List or add tracked applications |
| `PATCH`, `DELETE` | `/api/applications/[id]` | Update or delete an application |
| `POST` | `/api/applications/import` | Bulk import applications |

---

## Data Model

Convex tables, all keyed by `userId` where user-owned (see [`convex/schema.js`](./convex/schema.js)):

| Table | Contents |
|---|---|
| `users` | Google account identity and login timestamps |
| `credentials` | Encrypted Gemini key, Gmail App Password and RapidAPI key, with display hints |
| `resumes` | Stored resume PDF reference and extracted text |
| `emailTemplates` | Template designs created in the editor |
| `applications` | Tracked job applications and their status |
| `campaigns` | Outreach campaign settings and status |
| `emailJobs` | Individual queued emails with schedule, status and retry count |
| `rateLimits` | Per-user token buckets |

---

## Security

- **Authentication** – Google OAuth through NextAuth; sessions are stored in an HttpOnly, encrypted JWT cookie.
- **Authorisation** – the server derives the user ID from the session and every Convex function verifies record ownership.
- **Credential encryption** – user secrets are encrypted with AES-256-GCM before reaching the database and are never logged or returned to the browser.
- **Rate limiting** – per-user limits protect AI usage, email sending and job searches.
- **Access control** – `ALLOWED_EMAILS` can restrict sign-in to an invite list.

---

## Contributing

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/my-feature`.
3. Commit your changes with a clear message.
4. Push the branch and open a pull request describing the change.

Please open an issue first for larger changes so the approach can be discussed.

---

## Acknowledgements

- [Next.js](https://nextjs.org/)
- [Convex](https://convex.dev/)
- [Google Gemini](https://ai.google.dev/)
- [NextAuth.js](https://next-auth.js.org/)
- [Nodemailer](https://nodemailer.com/)
- [Radix UI](https://www.radix-ui.com/) and [shadcn/ui](https://ui.shadcn.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Lucide](https://lucide.dev/)

---

For questions, bug reports or feature requests, please [open an issue](https://github.com/Sidd0770/MailMint/issues).
