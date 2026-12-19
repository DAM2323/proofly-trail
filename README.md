<p align="center">
  <img src="apps/web/public/brand/proofly-trail-horizontal.png" alt="Proofly Trail" width="320" />
</p>

<p align="center"><strong>Your payment history, verified.</strong></p>

Proofly Trail turns the payments a person already makes (rent, utilities, phone, and income received through digital wallets) into an explainable affordability report that the person owns and chooses who sees.

> **Proofly Trail is not a lender and not a credit bureau.** It does not report to bureaus or offer credit. The affordability estimate is computed by transparent rules from documents the user provides; it is not a regulated credit score.

Built for GenHacks 2026 (Devpost).

- **Live demo:** https://proofly-trail.vercel.app (no account needed)
- **Video:** TODO
- **Devpost:** TODO

## The problem

People who pay rent and bills on time and get paid every month through digital wallets are often "credit invisible": none of that reaches a credit bureau, so a lender sees no history at all. Newcomers to a country, freelance and informal workers, and young adults are hit the hardest.

## What works today

| Feature | Status |
|---|---|
| Rules engine: monthly income, income stability, on-time bill payments, affordable installment, each with its explanation | Built, unit tested |
| Loan simulator: installment, total interest, fit against the affordable installment, largest amount that fits | Built, unit tested, in the demo |
| AI extraction of documents behind a swappable provider interface (Gemini adapter), strict validation, hashed counterparties | Built, unit tested with a fake provider; not yet wired to the UI |
| One-click demo report from a synthetic persona | Built |
| Upload, expiring share links, lender console, appeals, explainer agent | In progress |

This table is updated as features land. Anything not built is listed under "What's next" in the Devpost submission, not shown as working.

## How it works

1. **Extract.** An AI model reads each document and returns dates, amounts and categories as JSON. The output is validated against a strict schema and rejected if it does not match. Counterparty names are replaced by a keyed HMAC-SHA256 hash and removed from labels before anything is stored.
2. **Compute.** A pure TypeScript rules engine (`packages/engine`) turns transactions and bills into the report. It is deterministic: the same input always gives the same report, and every parameter is recorded with it.
3. **Explain.** Every figure carries a plain-language explanation and the intermediate values used, so it can be recomputed by hand.

### The rules (engine v0.1.0)

All parameters are product assumptions, chosen to be conservative and easy to explain. They are not regulatory limits.

| Figure | Rule |
|---|---|
| Analysis window | The 6 full calendar months before the report date, starting at the first month with data |
| Monthly income | Median of monthly income totals (robust to one unusual month) |
| Income stability | 1 minus the coefficient of variation of monthly income, clamped to 0..1. Needs at least 3 months with income |
| Bills paid on time | Bills paid by the due date plus 5 grace days, over all bills that could be judged. Unknown, not zero, when there are no bills |
| Affordable installment | The lower of (35% of income minus existing debt payments) and (50% of income left after rent, utilities and debt), multiplied by 0.6 + 0.4 x stability x on-time rate |

## Run it locally

Requirements: Node.js 20 or later.

```bash
npm install
npm test
npm run dev
```

Then open http://localhost:3000. To try AI extraction, copy `.env.example` to `apps/web/.env.local` and add your own Gemini API key and a hashing secret.

## Repository layout

```
apps/web/          Next.js app (person's app, simulator, lender console)
packages/engine/   Pure rules engine with tests
packages/extract/  AI extraction behind a provider interface, with validation and privacy
demo-data/         Synthetic, labelled demo personas
db/schema.sql      PostgreSQL schema
docs/              Devpost submission draft and pitch script
```

## Privacy

- Counterparty names are never stored in clear text, only as a keyed hash.
- All demo data is synthetic and labelled as such. The repository contains no real personal data.
- API keys live only in local environment files and in the hosting provider's environment variables.

## Limits

- Demo data is synthetic.
- The result is an affordability estimate, not a regulated credit score.
- Document authenticity checks are basic in this MVP: the system trusts that uploaded documents are genuine.

## Tools, libraries and AI used

Required by the GenHacks rules. This list is kept current.

- **Next.js 16, React 19, TypeScript, Tailwind CSS 4**: web app
- **Vercel**: hosting
- **Zod**: validation of AI output
- **Vitest**: tests
- **Geist** font (via `next/font`)
- **Google Gemini API**: document extraction (and, in progress, the explainer agent)
- **Claude Code** (Anthropic): AI coding assistant used to write code and documentation
- Logo and brand assets: TODO: state how they were made

## License

MIT, see [LICENSE](LICENSE).
