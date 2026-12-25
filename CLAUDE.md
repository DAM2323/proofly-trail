# Proofly Trail: project rules

Hackathon: GenHacks on Devpost. Deadline Sat Dec 26, 2026, 5:00 pm ET (5:00 pm Lima). Plan to submit that morning, once, with the final commit SHA. The project must be new work started after Nov 1, 2026; do not copy code from earlier projects (including Creditizi).

## Product
- Person-owned, explainable affordability report built from documents the person already has (wallet statements, payslips, utility bills, rent receipts).
- Not a lender and not a credit bureau. The output is an affordability estimate, not a regulated credit score. The disclaimer stays visible in the UI and the README.
- Never claim or demo a feature that is not built and integrated. Roadmap items go to "What's next".
- The explainer agent only rephrases the engine's deterministic suggestions; its output is rejected if it contains a number that is not in the report.
- Free-text AI notes are never stored (they can contain the account holder's name). Original files are never stored.

## Repo layout
- `apps/web`: Next.js 16 (App Router, Cache Components) user app, simulator and lender console. Read `node_modules/next/dist/docs/` before using a Next.js API; this version differs from older training data.
- `packages/engine`: pure, deterministic rules engine. No I/O, no dates from the clock, no randomness. Every tunable number lives in `DEFAULT_PARAMS` and is an assumption.
- `packages/extract`: AI extraction behind the `AiProvider` interface (Gemini adapter today). Model output is always validated with Zod before use. Counterparty names are HMAC-hashed and redacted from labels and notes before anything is stored.
- `packages/store`: the only data access layer (`Repo`). Every query that touches a person's data filters by their user id. Runs on Postgres when `DATABASE_URL` is set, otherwise on embedded PGlite in memory.
- `demo-data`: synthetic personas only, labelled as synthetic. `scripts/make_samples.py` makes the wallet, rent and water documents in `apps/web/public/samples` by laying text on the blank sheet of the phone bill photo (the electricity and phone upload samples are AI-generated photos with the same values); `scripts/make_topo.py` draws `public/brand/topo.svg`.
- `db/schema.sql`: PostgreSQL schema, the source of truth. After editing it run `npm run schema:sync` (a test fails if the embedded copy drifts).
- `docs/SUBMISSION.md` (Devpost texts, updated whenever a feature changes) and `docs/PITCH.md` (video script, kept out of the README).
- `.claude/agents/`: one subagent per role.

## Rules
- English is the default for everything the jury sees (code, commits, docs, and the UI at `/en`). The UI also has a Spanish version at `/es`: every interface string lives in `apps/web/src/i18n/en.ts` and `es.ts`, never inline. Never use the em dash character.
- No invented data or figures. Unsourced figures are marked `TODO: source`; business numbers that are not data are labelled assumptions.
- No real personal data in the repo. Demo rows have `is_synthetic = true`.
- Secrets only in `apps/web/.env.local` and Vercel environment variables. Never in code, commits or logs.
- Commits: conventional commits, single author DAM2323 (repo-local git config with the GitHub noreply email), no co-authors, no tool mentions.
- Before every push: `npm test`, `npm run build`, and a scan for secrets and personal data.
- Ask before anything irreversible: push, deploy, delete, account or global config changes.

## Commands
- `npm install` at the root (npm workspaces).
- `npm test`: engine, extraction and store tests. Set `TEST_DATABASE_URL` to also run the store tests against a real Postgres.
- `npm run e2e`: Playwright tests of the whole flow (builds the app, no keys needed).
- `PROOFLY_E2E_FIXTURE_AI=1`: local-only fake AI provider for end-to-end tests without a key. Refuses to run on Vercel. Never set it in a deployment.
- `npm run dev` / `npm run build`: the web app.
