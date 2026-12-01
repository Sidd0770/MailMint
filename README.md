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
| AI | Google Gemini via `@google/generative-ai` (model configurable through `GEMINI_MODEL`) |
| Email delivery | Nodemailer over Gmail SMTP, using each user's App Password |
| Resume parsing | `pdf-parse` |
| Hosting | Vercel (application) and Convex (backend) |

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
- Per-user rate limits (token buckets stored in Convex) apply to AI calls, sends and job searches.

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
| `CONVEX_DEPLOY_KEY` | No | Allows Convex to deploy during the Vercel build |
| `*_COMPANIES` | No | Company lists for Greenhouse, Lever, Ashby, SmartRecruiters, Workable and Recruitee |

> **Important:** back up `CREDENTIALS_ENCRYPTION_KEY`. If it is changed or lost, every stored Gemini key and App Password becomes unreadable and users must re-enter them.

No shared Gemini, Gmail or RapidAPI keys are needed; each user supplies their own in Settings.

---

## Deployment

MailMint is designed to run on Vercel with a Convex backend.

1. **Google OAuth** – add `https://<your-domain>/api/auth/callback/google` as an authorised redirect URI. Publish the OAuth consent screen (or add test users) so others can sign in.
2. **Convex** – deploy functions with `npx convex deploy`, then run `npm run convex:sync-env -- --prod`.
3. **Vercel** – import the repository and add every variable from `.env.example`, setting `NEXTAUTH_URL` to your domain and `CONVEX_URL` to the production Convex URL.
4. **Optional** – set the Vercel build command to `npx convex deploy --cmd "npm run build"` and provide `CONVEX_DEPLOY_KEY` so the backend and frontend deploy together.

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
│   └── rateLimit.js, userCredentials.js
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
