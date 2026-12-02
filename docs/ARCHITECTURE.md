# MailMint architecture

MailMint is a multi-user Next.js app. Users sign in with Google; each user brings their own **Gemini API key** and
**Gmail App Password**, which are stored encrypted and reused on every sign-in. Data lives in **Convex** (database, file
storage, scheduled functions). Every database call goes through the Next.js server, which verifies the session first.

## 1. System overview

```mermaid
flowchart LR
    subgraph Browser
        UI["Next.js pages<br/>(Jobs, Outreach, Tracker, Templates, Settings)"]
        Cookie[("Session cookie<br/>HttpOnly · encrypted JWT")]
    end

    subgraph Vercel["Next.js server (Vercel)"]
        MW["middleware.js<br/>sign-in gate"]
        API["API routes<br/>withUser() → session → userId"]
        RL["Rate limiter<br/>(token bucket)"]
        CRYPTO["AES-256-GCM<br/>encrypt / decrypt"]
        JOBS["Job aggregator<br/>15 sources, in-memory cache"]
    end

    subgraph Convex["Convex (CONVEX_SERVER_SECRET required)"]
        DB[("Tables: users, credentials,<br/>resumes, applications,<br/>emailTemplates, campaigns,<br/>emailJobs, rateLimits")]
        FILES[("File storage<br/>resume PDFs")]
        SCHED["Scheduler + crons<br/>email queue"]
        SENDER["emailSender action<br/>(Node runtime)"]
    end

    GOOGLE["Google OAuth"]
    GEMINI["Gemini API<br/>(user's own key)"]
    GMAIL["Gmail SMTP<br/>(user's own account)"]
    BOARDS["Job boards<br/>Greenhouse, Lever, Ashby,<br/>Simplify, HN/YC, …"]

    UI -- "fetch /api/*<br/>+ cookie" --> MW --> API
    UI <-. "OAuth redirect" .-> GOOGLE
    API --> RL --> DB
    API -- "secret + userId" --> DB
    API --> CRYPTO
    API -- "decrypted key<br/>(memory only)" --> GEMINI
    API --> JOBS --> BOARDS
    API -- "upload PDF" --> FILES
    SCHED --> SENDER
    SENDER -- "decrypt App Password" --> GMAIL
    SENDER --> DB
```

**Trust boundaries**

| Boundary | Rule |
|---|---|
| Browser → Next.js | The browser only proves *who it is* with the HttpOnly session cookie. It never sends a userId or email that the server trusts. |
| Next.js → Convex | Every Convex function requires `CONVEX_SERVER_SECRET` and receives `userId` from the verified session. Each function checks that the record belongs to that user. |
| Secrets at rest | Gemini keys and App Passwords are AES-256-GCM encrypted *before* they reach Convex, with `CREDENTIALS_ENCRYPTION_KEY` (held only by the Next.js server and the Convex sender). |
| Secrets in use | Decrypted only in server memory for one request or one send. Never logged, never returned to the browser (Settings only shows "Saved …a1b2"). |

## 2. Sign-in and session

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant B as Browser
    participant N as Next.js (NextAuth)
    participant G as Google
    participant C as Convex

    U->>B: Click "Continue with Google"
    B->>N: GET /api/auth/signin/google
    N-->>B: 302 to Google (state + PKCE)
    B->>G: Consent screen
    G-->>B: 302 /api/auth/callback/google?code=…
    B->>N: callback with code
    N->>G: Exchange code for tokens (uses GOOGLE_CLIENT_SECRET)
    G-->>N: id_token: sub, email, email_verified, name
    N->>N: signIn(): email verified? in ALLOWED_EMAILS?
    N->>C: users.upsertFromOAuth(secret, sub, email, …)
    C-->>N: userId
    N-->>B: Set-Cookie session-token (encrypted JWT holding userId), HttpOnly, Secure, SameSite=Lax
    Note over B,N: Later visits: middleware + withUser() read the cookie.<br/>No re-entering credentials; they're looked up by userId.
```

## 3. Saving credentials (once, in Settings)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (Settings)
    participant N as Next.js /api/credentials
    participant X as Gemini / Gmail
    participant C as Convex

    B->>N: PUT {type:"gemini", apiKey} + cookie
    N->>N: withUser(): session → userId
    N->>C: rateLimit.consume(userId, "upload")
    N->>X: Verify: tiny Gemini call / SMTP login (nothing sent)
    X-->>N: OK
    N->>N: encryptSecret(key): random 96-bit IV, AES-256-GCM
    N->>C: credentials.setGemini(secret, userId, {iv, data}, hint "…a1b2")
    C-->>N: saved
    N-->>B: {success: true}  (key is never echoed back)
```

## 4. An AI request (e.g. "AI-rank these jobs")

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant M as middleware.js
    participant N as /api/match-jobs
    participant C as Convex
    participant G as Gemini

    B->>M: POST /api/match-jobs + cookie
    M->>M: getToken(): valid session? else 401
    M->>N: forward
    N->>N: withUser() → userId
    N->>C: credentials.getEncrypted(secret, userId)
    C-->>N: {iv, data}
    N->>N: decrypt → key in memory only
    N->>C: rateLimit.consume(userId, "ai", batches)
    alt over limit
        N-->>B: 429 + Retry-After
    else ok
        N->>G: generateContent (user's key), batches of 25 in parallel, retry on 503/429
        G-->>N: scores JSON
        N-->>B: ranked jobs
    end
```

## 5. Outreach campaign (server-side email queue)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (Outreach)
    participant N as /api/campaigns
    participant C as Convex mutation
    participant S as Scheduler
    participant A as emailSender action
    participant G as Gmail SMTP

    B->>N: POST {emails[], delayMinutes, attachResume}
    N->>N: validate recipients, Gmail connected?, resume present?
    N->>C: rateLimit (daily email allowance, cost = #emails)
    N->>C: campaigns.create
    C->>C: insert campaign + one emailJob per recipient
    C->>S: runAt(now + i × delay, sendJob(jobId))
    N-->>B: {campaignId}  (tab can close now)

    loop every job at its sendAt
        S->>A: sendJob(jobId)
        A->>C: claimJob: pending → sending (idempotent)
        A->>C: load encrypted App Password + resume
        A->>A: decrypt; build email (+ PDF from storage)
        A->>G: SMTP send from the user's Gmail
        alt sent
            A->>C: markSent + upsert application (same transaction)
        else temporary error
            A->>C: markFailed → reschedule in 1, 2, 4 min (max 3 attempts)
        else permanent error (bad login, rejected address)
            A->>C: markFailed (no retry)
        end
    end

    B->>N: GET /api/campaigns/:id every 5s (progress)
    B->>N: POST /api/campaigns/:id/cancel → cancels queued jobs
    Note over C: Cron every 10 min: jobs stuck in "sending" → failed (no duplicate sends)
```

## 6. Job search

```mermaid
flowchart TD
    Q["GET /api/fetch-jobs?query&type&region"] --> AUTH["withUser + rate limit (search)"]
    AUTH --> FAN["Fan out in parallel, 20s timeout each"]
    FAN --> ATS["Company boards<br/>Greenhouse · Lever · Ashby ·<br/>SmartRecruiters · Workable · Recruitee"]
    FAN --> AGG["Aggregators<br/>Simplify · HN/YC · Who is Hiring ·<br/>Himalayas · Remote OK · Jobicy · Remotive ·<br/>Arbeitnow · JSearch (optional)"]
    ATS --> F["Per source: match query + type + region<br/>BEFORE the per-source cap"]
    AGG --> F
    F --> D["Dedupe company+title → date filter → round-robin interleave → max 150"]
    D --> R["Response + per-source counts"]
    R --> UI["Browser: hide applied jobs, 20 per page,<br/>then /api/match-jobs for AI ranking"]
```

Feeds are cached in server memory for 5 to 30 minutes, so repeated searches by many users don't re-download them.

## 7. Patterns used and where

| Pattern | Where |
|---|---|
| Server-verified sessions (OAuth + encrypted JWT cookie) | `lib/auth.js`, `middleware.js` |
| Backend-for-frontend / server-only DB access | `lib/convexServer.js` + `convex/lib/server.js` (`assertServer`) |
| Envelope-style secret encryption (AES-256-GCM, versioned) | `convex/lib/crypto.js`, `lib/userCredentials.js` |
| Multi-tenancy (`userId` on every row, ownership checks) | `convex/*.js` (`getOwned`, `findOwned`) |
| Token-bucket rate limiting | `lib/rateLimit.js` (Redis Lua script), `convex/rateLimit.js` (fallback) |
| Shared job-search cache | `lib/jobs/cache.js`, `lib/redis.js` |
| Job queue + scheduled workers | `convex/campaigns.js`, `convex/emailSender.js` |
| Idempotency (claim before send) | `campaigns.claimJob` |
| Retry with exponential backoff, permanent-vs-transient errors | `campaigns.markFailed`, `isTransientSmtpError` |
| Outbox-style consistency (sent status + tracker row in one transaction) | `campaigns.markSent` |
| Recovery sweeper (cron) | `convex/crons.js` → `sweepStuckJobs` |
| Adapter pattern (one fetcher per job source) | `lib/jobs/ats.js`, `lib/jobs/boards.js` |
| Cache-aside (in-memory, TTL) | `lib/jobs/common.js` → `fetchJson` |
| Optimistic UI with rollback | `lib/applications.js` |

## 8. Not done yet (next steps toward large scale)

- **Background job ingestion + search index.** Today searches fan out live (with caching). At scale, a cron should
  collect jobs into a table with a search index, so searches read your own index instead of 15 APIs.
- **Embeddings for ranking.** Embedding jobs once at ingestion needs a platform-owned key; with per-user keys we rank
  with the LLM per search instead.
- **Gmail API (OAuth `gmail.send`) instead of App Passwords.** It's safer and doesn't require 2-Step Verification
  setup by users, but Google requires a security review (CASA) before approving that scope for a public app.
- **Observability.** Sentry, structured logs with request IDs, alerts on queue failures.
- **Tests in CI.** The backend and HTTP checks run today as local scripts; move them to Vitest + GitHub Actions.
- **Key rotation.** Add `CREDENTIALS_ENCRYPTION_KEY_V2` and re-encrypt on read (the stored `v` field is there for this).
