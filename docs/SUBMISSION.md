# Proofly Trail: Devpost submission draft

> Working document. Fill every TODO before submitting, then search this file for "TODO" and "[" to make sure none are left.
> Deadline: Dec 26, 2026, 5:00 pm ET (5:00 pm Lima). Target: submit Sat 26 in the morning, once, with the final commit.

## Checklist (from the rules)
- [ ] Project name and tagline
- [ ] Demo video, max 3 minutes, public on YouTube or Vimeo
- [ ] Public GitHub repo link
- [ ] Track selected: TODO (AI, Agentic Systems, Cybersecurity & Dev Tools, or Open)
- [ ] All team members added on Devpost
- [ ] Every library, API, template and AI tool listed in "Built with" and in the description
- [ ] Demo link opens without an account or token (test in a private window)
- [ ] Repo commits authored by the registered GitHub account (noreply email)
- [ ] Final commit SHA: TODO

---

## Name
Proofly Trail

## Tagline
Your payment history, verified.

## Inspiration
Millions of people pay rent, utilities and phone bills on time and get paid every month through digital wallets, yet lenders treat them as if they had no history at all because none of it reaches a credit bureau. They are "credit invisible": newcomers to a country, gig workers, informal workers and young adults.

TODO: add 2 or 3 sourced figures (for example credit-invisible adults in Canada and in Peru) with links. Only use numbers you can link to.

## What it does
Proofly Trail turns the payments a person already makes into a verifiable, shareable report they own.

1. **Upload.** The user uploads their own documents, such as wallet statements, payslips, utility bills and rent receipts.
2. **Extract.** AI reads each document and extracts dates, amounts and categories. Counterparty names are hashed, never stored.
3. **Score.** A deterministic, tested rules engine computes monthly income, income stability, on-time payment rate and an affordable monthly installment.
4. **Explain.** Every number comes with the reason behind it, and an AI agent tells the user what would improve their profile.
5. **Share.** The user sends a link that expires to a lender of their choice.
6. **Decide.** The lender console shows the report, lets the lender simulate amount, term and rate, and records approve, reject or counteroffer.
7. **Appeal.** The user can dispute any data point.

Proofly Trail is not a lender and not a credit bureau. It does not report to bureaus or sell a credit line. It gives the person a portable file they control.

## How we built it
- Monorepo with npm workspaces.
- `apps/web`: Next.js 16 + React 19 + TypeScript + Tailwind CSS 4 (person's app, loan simulator, lender console).
- `packages/engine`: pure, deterministic TypeScript rules engine with unit tests, including inputs that must be rejected. Every parameter is recorded with the report.
- `packages/extract`: document extraction behind a provider-agnostic `AiProvider` interface. Today it uses the Google Gemini API through a small REST adapter. The model output is validated with Zod; counterparty names are replaced with a keyed HMAC-SHA256 hash and redacted from labels before storage.
- PostgreSQL schema in `db/schema.sql`. TODO: confirm hosting (Supabase planned).
- Deployed on Vercel (Hobby plan); every push to `main` redeploys.

## Challenges we ran into
TODO: write during the week, not at the end. Note real problems as they happen.

## Accomplishments that we're proud of
TODO: only what is actually built and working.

## What we learned
TODO

## What's next
TODO: keep it short and clearly marked as roadmap (for example, direct wallet export integrations, lender pilots in Peru).

## Limits (be honest)
- Demo data is synthetic and labeled as such.
- The score is an affordability estimate, not a regulated credit score.
- Document authenticity checks are basic in this MVP.
- TODO: add any limit found during the build.

## How it differs from existing tools
Nova Credit, Plaid and credit-builder apps (Kikoff, Self, Wollit) work for lenders or require you to take on a credit line that gets reported to bureaus. Proofly Trail works on the person's side: they own the file, see why each number came out, choose who sees it, and can appeal.

## Built with
Next.js, React, TypeScript, Tailwind CSS, Zod, Vitest, Geist font, Google Gemini API, Claude Code (AI coding assistant used to write code and docs).
Hosting: Vercel. TODO: add the database once integrated. TODO: state how the logo was made.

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

Record by Thu Dec 24. Upload and link it in the README before the code freeze.
