# Proofly Trail: Devpost submission draft

> Working document. Fill every TODO before submitting, then search this file for "TODO" and "[" to make sure none are left.
> Deadline: Dec 26, 2026, 5:00 pm ET (5:00 pm Lima). Target: submit Sat 26 in the morning, once, with the final commit.

## Checklist (from the rules)
- [x] Project name and tagline
- [ ] Demo video, max 3 minutes, public on YouTube or Vimeo
- [x] Public GitHub repo link
- [x] Track selected: AI
- [ ] All team members added on Devpost
- [x] Every library, API, template and AI tool listed in "Built with" and in the description
- [x] Demo link opens without an account or token (test in a private window)
- [x] Repo commits authored by the registered GitHub account (noreply email)
- [ ] Final commit SHA: TODO

---

## Name
Proofly Trail

## Tagline
Your payment history, verified.

## Inspiration
Millions of people pay rent, utilities and phone bills on time and get paid every month through digital wallets, yet lenders often see little or no history. An unpaid phone bill can reach a credit bureau, but rent and bills paid on time often do not. They are "credit invisible": newcomers to a country, gig workers, informal workers and young adults.

In Canada, about 1.1 million economic families (7.2%) are credit invisible, and families who arrived less than two years ago are twice as likely to be: 14.8% against 7.5% for Canadian-born ([Statistics Canada, 2023](https://www150.statcan.gc.ca/n1/pub/36-28-0001/2023009/article/00001-eng.htm)). In Peru, the Yape digital wallet alone has 17 million monthly active users ([Gestión](https://gestion.pe/tu-dinero/yape-alcanza-los-17-millones-de-usuarios-activos-en-que-se-enfocara-ahora-noticia/)). Its payments are a monthly record that a person cannot easily take, explained, to a lender of their choice.

## What it does
Proofly Trail turns the payments a person already makes into a verifiable, shareable report they own.

1. **Upload.** The user uploads their own documents, such as wallet statements, payslips, utility bills and rent receipts.
2. **Extract.** AI reads each document and extracts dates, amounts and categories. The output must pass a strict schema. Counterparty names are hashed with a secret key, redacted from labels, and the original file is never stored.
3. **Score.** A deterministic, tested rules engine computes monthly income, income stability, on-time payment rate and an affordable monthly installment. Every number shows how it was computed, and a single bar shows where the month's income goes: bills, the new installment and what is left to live on.
4. **Improve.** The engine re-runs itself on what-if copies of the data to show quantified steps ("pay every bill on time: PEN 597.61 to PEN 617.49 a month"). An AI explainer rewrites them in plain words and is blocked from introducing any number that is not in the report.
5. **Share.** The user creates a link for one lender that expires (1, 7 or 30 days) and can be revoked.
6. **Decide.** The lender console shows the report (never the documents or names), simulates amount, term and rate, and records approve, decline or counteroffer.
7. **Appeal.** The user can dispute any figure; open disputes appear at the top of the report for every lender.
8. **Audit.** The user sees every event on their file, including each time a lender opened it.

Proofly Trail is not a lender and not a credit bureau. It does not report to bureaus or sell a credit line. It gives the person a portable file they control.

## How we built it
- Monorepo with npm workspaces, all TypeScript.
- `apps/web`: Next.js 16 (App Router, Cache Components) + React 19 + Tailwind CSS 4. Person's dashboard, lender console and API route handlers, in English and Spanish (`/en`, `/es`) with light and dark themes and scroll animations that respect reduced motion. Each side has its own color, yellow for the person and violet for the lender, so it is clear at a glance who is looking at the report. Colors, fonts and radii live in one file; each strong color means one thing (green favorable, rust late, violet lender) and always comes with words or a number. Mobile first at 360 px with 48 px tap targets and the main action under the thumb; an offline notice; an internal gallery (`/en/gallery`) shows every state with synthetic data. The dashboard opens on a three-step guide (see what you can afford, share it, decide as the lender) and four tabs, so a first-time visitor sees one task at a time. A demo bar shows which side of the product is on screen, Lucía (yellow) or the lender (violet), and switches between them in one click. On a first visit a guided simulation walks through the whole flow in 17 steps, from Lucía's report to the lender's counteroffer and back to her dispute. Steps that do something have an example button (a sample bill, a share link, a counteroffer, a dispute); the simulation can be skipped at any step and replayed from the bar. The hero shows the demo persona's real bill history as computed by the engine. Deployed on Vercel.
- `packages/engine`: pure, deterministic rules engine with 63 unit tests, including inputs that must be rejected. Every parameter is stored with the report. The same engine powers the what-if suggestions and the loan simulator.
- `packages/extract`: a provider-agnostic `AiProvider` interface with a small REST adapter for the Google Gemini API. Extraction output is validated with Zod; names are replaced with a keyed HMAC-SHA256 hash and redacted. The explainer agent receives only aggregated figures and its answer goes through a grounding check that rejects any number the engine did not produce.
- `packages/store`: one SQL repository over Postgres (postgres.js) or embedded PGlite, so the same code runs on a real database and in memory. Tests run on both.
- Synthetic demo persona and synthetic sample documents with the same data: two AI-generated photos of printed synthetic bills (generated with Gemini, real company names removed) and three documents typeset with Pillow and OpenCV onto the blank sheet of one of those photos. All can be viewed and downloaded from the Documents tab. The report prints to a full PDF with every explanation open.
- End-to-end tests with Playwright cover the full flow: sandbox, upload, explain, share, dispute, lender decision, revoke, and isolation between visitors, plus a Spanish run. They are in `apps/web/e2e` and run with `npm run e2e`.

## Challenges we ran into
- **Next.js 16 Cache Components.** The embedded database reads the clock while a page renders, which Next.js flags during prerendering. We moved every database read behind the request (cookies, then `connection()`) inside Suspense boundaries.
- **Secrets across bundles.** Route handlers and pages are separate bundles in one process; per-module fallback secrets made sessions signed in one invalid in the other. We moved the configuration to a process-wide singleton.
- **A privacy leak found by our own end-to-end test.** The model's free-text notes could repeat the account holder's name, and they were being stored. We now never store model notes, only show them once to the person, and the prompt forbids names in them.
- **Keeping AI honest.** A language model can invent a reassuring number. We made the engine produce every figure and added a grounding check that rejects any explainer output containing a number that is not in the report.

## Accomplishments that we're proud of
- A complete, working loop from documents to a lender decision and back to the person, with disputes and an audit trail, testable in one click without an account.
- Every number is explainable and reproducible, and the AI is never the source of a figure.
- Privacy by construction: no original files, no names in clear text, lenders never see transactions.

## What we learned
- Deterministic rules plus AI for reading and wording is a stronger combination than AI scoring: it is testable, explainable and honest.
- End-to-end tests that inspect the database catch privacy problems that unit tests miss.

## What's next
Roadmap, not built:
- Real sign-up and sign-in, and lender accounts with their own API keys.
- Document authenticity checks with the issuer (signatures or direct confirmation).
- Direct exports from wallets and utilities instead of uploads.
- Multi-currency files.
- Pilots with community lenders, starting in Peru.

## Limits (be honest)
- Demo data is synthetic and labeled as such, including the sample documents.
- The score is an affordability estimate, not a regulated credit score.
- Document authenticity is not verified with the issuer. Repeated files and bills count once, a bill number reused for another month is refused, paid bills are matched with wallet movements, and missing rent, utilities or debt answers are shown to the lender. A full set of forgeries would still pass.
- Debts are declared by the person, not checked with a bureau. Disputes are recorded but cannot be resolved in the app yet.
- Uploads go to Gemini's free tier, so the public demo asks for synthetic documents only.
- Demo accounts are one-click synthetic sandboxes; real sign-up is not built.
- The live sandbox runs on a free Supabase Postgres project and a single Vercel region (pdx1, next to the database). AI upload and the explainer were end-to-end tested on the live site with Gemini (gemini-3.5-flash-lite), in English and Spanish. The free Gemini tier can be briefly overloaded; the app retries once and otherwise says so.

## How it differs from existing tools
Nova Credit, Plaid and credit-builder apps (Kikoff, Self, Wollit) work for lenders or require you to take on a credit line that gets reported to bureaus. Proofly Trail works on the person's side: they own the file, see why each number came out, choose who sees it, and can appeal.

## Built with
Next.js, React, TypeScript, Tailwind CSS, Zod, postgres.js, PGlite, PostgreSQL, Vitest, Playwright, Pillow, NumPy, OpenCV, Instrument Sans and Archivo fonts, Vercel, Supabase (hosted PostgreSQL), Google Gemini API, Claude Code (AI coding assistant used to write code and docs).
The logo, the brand sheet and the illustrative photos were generated with Google Gemini (AI image generation). The photos do not show real users, and the page says so under them.

## Devpost form fields
TODO: open the Devpost submission form and copy its exact fields here (could not be reached from the build environment).

## Links
- Demo: https://proofly-trail.vercel.app
- Video: TODO
- Repo: https://github.com/DAM2323/proofly-trail

---

## Demo video plan (max 3:00)
| Time | Scene |
|---|---|
| 0:00–0:20 | The problem, one person's story (synthetic persona) |
| 0:20–0:50 | Upload documents, AI extraction |
| 0:50–1:30 | Report with explanations and the improvement agent |
| 1:30–2:15 | Share link, lender console, simulate and approve |
| 2:15–2:40 | Appeal a data point |
| 2:40–3:00 | Why it is different and what's next |

Upload it and link it in the README before submitting.
