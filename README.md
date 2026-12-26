<p align="center">
  <img src="apps/web/public/brand/proofly-trail-horizontal.png" alt="Proofly Trail" width="320" />
</p>

<p align="center"><strong>Your payment history, verified.</strong></p>

Proofly Trail turns the payments a person already makes (rent, utilities, phone, and income received through digital wallets) into an explainable affordability report that the person owns and chooses who sees.

> **Proofly Trail is not a lender and not a credit bureau.** It does not report to bureaus or offer credit. The affordability estimate is computed by transparent rules from documents the user provides; it is not a regulated credit score.

Built for GenHacks 2026 (Devpost).

- **Live demo:** https://proofly-trail.vercel.app (no account needed: one click opens a synthetic sandbox backed by a hosted Postgres database on Supabase)
- **Video:** https://youtu.be/6DYDF4LFank
- **Hackathon:** [GenHacks on Devpost](https://genhacks-open.devpost.com/)

## The problem

People who pay rent and bills on time and get paid every month through digital wallets are often "credit invisible": an unpaid phone bill can reach a credit bureau, but rent and bills paid on time often do not, so a lender sees little or no history. Newcomers to a country, freelance and informal workers, and young adults are hit the hardest.

## What it does

1. **Upload.** The person adds wallet statements, payslips, utility bills or rent receipts (PDF or image).
2. **Extract.** An AI model reads each document into dates, amounts and categories. The output must pass a strict schema or it is rejected. Counterparty names are replaced by a keyed hash, labels are redacted, free-text model notes are not stored, and the original file is never kept.
3. **Score.** A deterministic, tested rules engine computes monthly income, income stability, on-time bill payments and an affordable monthly installment. Every figure shows how it was computed.
4. **Improve.** The engine re-runs itself on what-if copies of the data ("all bills paid on time") to show concrete, quantified steps. An AI explainer turns them into a short note and is not allowed to introduce any number that is not in the report.
5. **Share.** The person creates a link for one lender that expires in 1, 7 or 30 days and can revoke it at any time. Only a hash of the link token is stored.
6. **Decide.** The lender console shows the report and its explanations (never documents, transactions or names), simulates amount, term and rate against the affordable installment, and records approve, decline or counteroffer.
7. **Appeal.** The person can dispute any figure. Open disputes are shown to every lender at the top of the report.
8. **Audit.** The person sees every event on their file, including each time a lender opened it.

## What works today

| Feature | Status |
|---|---|
| Rules engine, what-if suggestions and loan maths | Built, 63 unit tests including inputs that must be rejected |
| AI extraction (Gemini adapter behind a provider interface), validation, hashing and redaction | Built, unit tested with a fake provider. Needs `GEMINI_API_KEY` on the deployment to run live |
| AI explainer with a grounding check on every number | Built, unit tested. Needs `GEMINI_API_KEY` |
| One-click demo sandbox, documents, versioned reports, share links, lender console, decisions, disputes, activity log, print to PDF | Built, end-to-end tested on embedded PGlite and on PostgreSQL 16 |
| English and Spanish interface (switch on every page, `/en` and `/es` routes), a design system with one color per side (yellow for the person, violet for the lender) in light and dark themes (the first visit follows the device), an offline notice, an internal state gallery at `/en/gallery`, scroll and data animations that respect reduced motion, AI explainer answers in the page language | Built, end-to-end tested in both languages |
| Interactive sandbox on the public demo | Built and end-to-end tested on the live site (Supabase Postgres, Gemini `gemini-3.5-flash-lite`), including AI upload and the explainer in both languages |

## Architecture

```
apps/web/          Next.js 16 app under /en and /es: landing, person's dashboard (/app), lender console (/l/<token>), API routes
                   src/i18n holds the English and Spanish dictionaries; src/proxy.ts adds the language prefix
packages/engine/   Pure rules engine: report, what-if suggestions, loan maths. No I/O.
packages/extract/  AiProvider interface, Gemini adapter, extraction schema, privacy helpers, explainer agent
packages/store/    Repo: the only data access layer, over Postgres (DATABASE_URL) or embedded PGlite
demo-data/         Synthetic persona used by the demo
db/schema.sql      PostgreSQL schema (source of truth)
```

### The rules (engine v0.2.0)

All parameters are product assumptions, chosen to be conservative and easy to explain. They are not regulatory limits.

| Figure | Rule |
|---|---|
| Analysis window | The 6 full calendar months before the report date, starting at the first month with data |
| Monthly income | Median of monthly income totals (robust to one unusual month) |
| Income stability | 1 minus the coefficient of variation of monthly income, clamped to 0..1. Needs at least 3 months with income |
| Bills paid on time | Bills paid by the due date plus 5 grace days, over all bills that could be judged. Unknown, not zero, when there are no bills |
| Existing debt | The higher of the loan payments seen in the documents and the monthly amount the person declares |
| Affordable installment | The lower of (35% of income minus existing debt payments) and (50% of income left after rent, utilities and debt), multiplied by 0.6 + 0.4 x stability x on-time rate |

### What stops the report from being gamed

| Attempt | What happens |
|---|---|
| Same file twice | Refused (keyed hash of the file; the file is not kept) |
| Same bill or statement in another file | Counted once. One bill per service and month; for rent and loans, one per due date |
| One bill with its date changed | Refused when its printed bill number already belongs to another month |
| Leaving out rent or utilities | The report says how many months are missing and that the real installment would be lower |
| A loan passed off as income | AI is told to leave loans out of income, and deposits above 2.5 times the usual one are pointed out |
| Hiding a debt | The person is asked, and the lender sees the answer labelled as unverified |

Paid bills are also matched with wallet or bank movements (same amount, within 3 days). The report shows how many are confirmed; cash payments stay unconfirmed and do not lower the result.

## Run it locally

Requirements: Node.js 20 or later.

```bash
npm install
npm test
npm run dev
```

Open http://localhost:3000 and click "Try it". Without any environment variables the app runs on an in-memory database and AI features are disabled. To enable them, copy `.env.example` to `apps/web/.env.local` and fill it in.

End-to-end tests of the whole flow build the app and use a fake AI provider, so they need no keys:

```bash
npx playwright install chromium
npm run e2e
```

To run the store tests against a real Postgres as well:

```bash
TEST_DATABASE_URL=postgres://user:password@localhost:5432/proofly npm test
```

## Deploy

The app deploys on Vercel with Root Directory `apps/web`. For a persistent demo:

1. Create a Postgres database (for example a free Supabase project) and copy its session pooler connection string (port 5432). With serverless functions the transaction pooler (port 6543) left some page renders waiting on a query.
2. Set the Vercel function region next to the database (for a Supabase project in us-west-2, `pdx1`). Every request runs several queries in sequence, so cross-country latency adds up.
3. In Vercel, set `DATABASE_URL`, `SESSION_SECRET`, `COUNTERPARTY_HASH_SECRET` (32+ random characters each) and `GEMINI_API_KEY`, then redeploy. The schema is applied automatically on first use.

## Privacy and security

- Counterparty names are stored only as a keyed HMAC-SHA256 hash; they are redacted from labels, and free-text model notes are never stored.
- Original documents are not stored, only the validated values extracted from them.
- Lenders see figures and explanations only. Share tokens have 256 bits of randomness, expire, can be revoked, and only their SHA-256 is stored.
- Sessions are HMAC-signed, HttpOnly, SameSite=Lax cookies. State-changing requests from another origin are rejected.
- Every query on a person's data is filtered by their user id; tests check that one user cannot reach another's report, documents or disputes.
- The explainer agent sees aggregated figures only, never names or transactions, and its output is rejected if it contains a number the engine did not produce.
- All demo data is synthetic and labelled. The repository contains no real personal data.

## Limits

- Demo data is synthetic. The sample documents are synthetic images with the same data: the two upload samples are AI-generated photos of printed synthetic bills (fictional companies, watermark-free but labelled "(synthetic)"), the other three are typeset with Pillow and OpenCV onto the blank sheet of one of those photos. The Documents tab lets anyone view and download them, and printing the report (or saving it as PDF) opens every explanation.
- The result is an affordability estimate, not a regulated credit score.
- Document authenticity is not verified in this MVP. Nothing is checked with the company that issued a document, so a full set of well-made forgeries would pass. The report says so to the lender.
- Debts are declared by the person and are not verified against a credit bureau.
- A dispute is recorded and shown to every lender, but nobody can resolve it inside the app yet.
- A misread amount cannot be edited: the person removes the document or files a dispute. Whole-account deletion is not built either.
- The lender console accepts any rate up to 200% a year and does not check legal rate caps, which differ by country.
- Uploads are read by Google Gemini on its free tier, where Google may use submitted content. The live demo asks visitors to upload synthetic documents only; real use needs a paid tier and a privacy review.
- The demo uses one-click synthetic accounts. Real sign-up and sign-in are not built.
- Without `DATABASE_URL`, data lives in the memory of one server process. That works for `npm run dev` or `npm start`, but on Vercel each route can run in its own instance, so the app detects Vercel without a database and offers the read-only report instead of a sandbox that would lose its session.
- The lender console is reached through the share link itself; there are no lender accounts yet.
- Only one currency per person is supported.

## Tools, libraries and AI used

Required by the GenHacks rules. This list is kept current.

- **Next.js 16, React 19, TypeScript, Tailwind CSS 4**: web app
- **Zod**: validation of AI output
- **postgres** (postgres.js) and **PGlite**: database drivers
- **Vitest** and **Playwright**: tests
- **Instrument Sans** and **Archivo** fonts (SIL Open Font License, via `next/font`); **Pillow**, **NumPy** and **OpenCV** with **Liberation Sans** and **Caveat** (SIL Open Font License) to make the synthetic sample documents; the two upload sample photos were generated with Gemini and edited to remove any real company name; `scripts/make_topo.py` draws a contour-line pattern (no randomness; not used by the current design)
- **Vercel**: hosting
- **Supabase**: hosted PostgreSQL for the live demo
- **Google Gemini API**: document extraction and the explainer agent
- **Claude Code** (Anthropic): AI coding assistant used to write code and documentation
- Demo video: a real screen recording of the live app with loading waits trimmed. Claude Code (AI assistant) helped record it with Playwright and edit and caption it with FFmpeg, OpenCV and Pillow. The narration is the author's own voice, cleaned up with nara_wpe and checked with local speech recognition (sherpa-onnx).
- Logo and brand assets: generated with Google Gemini (AI image generation)
- Landing page photos (`apps/web/public/people`): illustrative, generated with Google Gemini (AI image generation), one of them with the background removed with [rembg](https://github.com/danielgatis/rembg); they do not show real users, and the page says so

## License

MIT, see [LICENSE](LICENSE).
