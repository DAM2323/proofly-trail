import { readFileSync } from "node:fs";
import { computeReport } from "@proofly/engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NotFoundError, openDb, Repo, SCHEMA_SQL, splitSql, type Db } from "./index";

it("embedded schema matches db/schema.sql (run npm run schema:sync)", () => {
  expect(SCHEMA_SQL).toBe(readFileSync(new URL("../../../db/schema.sql", import.meta.url), "utf8"));
});

it("splits SQL without breaking DO $$ blocks", () => {
  const parts = splitSql("CREATE TABLE a (x int); -- c\nDO $$ BEGIN\n  SELECT 1;\nEND $$;\nSELECT 2;");
  expect(parts).toHaveLength(3);
  expect(parts[1]).toContain("SELECT 1;");
});

// Always runs on embedded PGlite. Set TEST_DATABASE_URL to also run against a real Postgres.
const targets: [string, string | undefined][] = [["pglite", undefined]];
if (process.env.TEST_DATABASE_URL) targets.push(["postgres", process.env.TEST_DATABASE_URL]);

describe.each(targets)("Repo on %s", (_name, url) => {
  let db: Db;
  let repo: Repo;

  beforeAll(async () => {
    db = await openDb(url);
    repo = new Repo(db);
  }, 60_000);
  afterAll(async () => db?.close());

  const seed = async () => {
    const user = await repo.createUser({ fullName: "Synthetic Tester", country: "PE", isSynthetic: true });
    await repo.addDocument(user.id, {
      kind: "wallet_statement",
      title: "Wallet statement",
      status: "extracted",
      isSynthetic: true,
      extraction: { note: "synthetic" },
      currency: "PEN",
      transactions: ["2026-09", "2026-10", "2026-11"].map((m) => ({ occurredOn: `${m}-28`, amount: 1500.5, direction: "in" as const, category: "income" as const, counterpartyHash: "ab".repeat(32), label: "Transfer" })),
      bills: [{ kind: "rent", dueDate: "2026-11-05", paidDate: "2026-11-04", amount: 500 }],
    });
    return user;
  };

  it("applies the schema idempotently and seeds demo lenders", async () => {
    await openDb(url).then((d) => d.close());
    expect((await repo.listLenders()).length).toBeGreaterThanOrEqual(2);
  });

  it("remembers files, bill numbers and the declared debt for one person only", async () => {
    const [user, other] = [await seed(), await seed()];
    await repo.addDocument(user.id, {
      kind: "utility_bill", title: "Bill", status: "extracted", isSynthetic: true, fileHash: "f1",
      bills: [{ kind: "water", dueDate: "2026-11-18", paidDate: null, amount: 30, referenceHash: "r1" }],
    });
    expect(await repo.hasFile(user.id, "f1")).toBe(true);
    expect(await repo.hasFile(other.id, "f1")).toBe(false);
    expect((await repo.listBills(user.id)).map((b) => b.referenceHash)).toContain("r1");
    expect((await repo.engineInput(user.id, "2026-12-15")).declaredMonthlyDebt).toBeNull();
    await repo.setDeclaredDebt(user.id, 0);
    expect((await repo.engineInput(user.id, "2026-12-15")).declaredMonthlyDebt).toBe(0);
    expect((await repo.getUser(other.id))!.declaredDebt).toBeNull();
  });

  it("round-trips documents, transactions and bills with exact dates and amounts", async () => {
    const user = await seed();
    const docs = await repo.listDocuments(user.id);
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ transactionCount: 3, billCount: 1, isSynthetic: true });
    const input = await repo.engineInput(user.id, "2026-12-15");
    expect(input.transactions[0]).toMatchObject({ fromStatement: true, source: docs[0]!.id, occurredOn: "2026-09-28", amount: 1500.5, direction: "in", category: "income" });
    expect(input.billPayments[0]).toEqual({ kind: "rent", dueDate: "2026-11-05", paidDate: "2026-11-04", amount: 500 });
    expect(await repo.mainCurrency(user.id)).toBe("PEN");
  });

  it("versions reports and keeps the full engine output", async () => {
    const user = await seed();
    const report = computeReport(await repo.engineInput(user.id, "2026-12-15"));
    const a = await repo.saveReport(user.id, report, "PEN");
    const b = await repo.saveReport(user.id, report, "PEN");
    expect([a.version, b.version]).toEqual([1, 2]);
    expect((await repo.latestReport(user.id))!.report).toEqual(report);
  });

  it("isolates users from each other", async () => {
    const alice = await seed();
    const bob = await repo.createUser({ fullName: null, country: "CA", isSynthetic: true });
    const report = await repo.saveReport(alice.id, computeReport(await repo.engineInput(alice.id, "2026-12-15")), "PEN");
    await expect(repo.getReportForUser(bob.id, report.id)).rejects.toBeInstanceOf(NotFoundError);
    const [doc] = await repo.listDocuments(alice.id);
    await expect(repo.deleteDocument(bob.id, doc!.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(repo.createAppeal(bob.id, report.id, "monthly_income", "x")).rejects.toBeInstanceOf(NotFoundError);
    expect(await repo.listDocuments(bob.id)).toEqual([]);
  });

  it("resolves only live shares and records lender decisions", async () => {
    const user = await seed();
    const report = await repo.saveReport(user.id, computeReport(await repo.engineInput(user.id, "2026-12-15")), "PEN");
    const [lender] = await repo.listLenders();
    const live = await repo.createShare(user.id, report.id, lender!.id, "live-hash-" + user.id, new Date(Date.now() + 3600_000));
    await repo.createShare(user.id, report.id, lender!.id, "expired-hash-" + user.id, new Date(Date.now() - 1000));

    const resolved = await repo.resolveShare("live-hash-" + user.id);
    expect(resolved?.stored.id).toBe(report.id);
    expect(await repo.resolveShare("expired-hash-" + user.id)).toBeNull();
    expect(await repo.resolveShare("unknown")).toBeNull();

    await repo.recordDecision({ shareId: live, reportId: report.id, lenderId: lender!.id, amount: 2000, termMonths: 12, annualRate: 30, status: "countered", note: "Lower amount" });
    const [req] = await repo.listRequestsForUser(user.id);
    expect(req).toMatchObject({ amount: 2000, termMonths: 12, annualRate: 30, status: "countered" });

    expect((await repo.listShares(user.id)).map((x) => x.active).sort()).toEqual([false, true]);
    await repo.revokeShare(user.id, live);
    expect(await repo.resolveShare("live-hash-" + user.id)).toBeNull();
    await expect(repo.revokeShare(user.id, live)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("stores appeals and the audit trail per user", async () => {
    const user = await seed();
    const report = await repo.saveReport(user.id, computeReport(await repo.engineInput(user.id, "2026-12-15")), "PEN");
    await repo.createAppeal(user.id, report.id, "payment_compliance", "The September rent was paid on time; the receipt date is wrong.");
    expect(await repo.listAppeals(report.id)).toHaveLength(1);
    await repo.audit({ actor: `user:${user.id}`, action: "appeal.created", userId: user.id, targetId: report.id, detail: { field: "payment_compliance" } });
    const [entry] = await repo.listAudit(user.id);
    expect(entry).toMatchObject({ action: "appeal.created", detail: { field: "payment_compliance" } });
  });

  it("deleting a document removes its extracted rows", async () => {
    const user = await seed();
    const [doc] = await repo.listDocuments(user.id);
    await repo.deleteDocument(user.id, doc!.id);
    expect(await repo.listTransactions(user.id)).toEqual([]);
    expect(await repo.listBills(user.id)).toEqual([]);
  });

  it("rejects values the schema forbids", async () => {
    const user = await repo.createUser({ fullName: null, country: "PE", isSynthetic: true });
    await expect(
      repo.addDocument(user.id, { kind: "utility_bill", title: "x", status: "extracted", isSynthetic: true, bills: [{ kind: "gym" as never, dueDate: "2026-11-01", paidDate: null, amount: 1 }] }),
    ).rejects.toThrow();
    expect(await repo.listDocuments(user.id)).toEqual([]); // transaction rolled back
  });
});
