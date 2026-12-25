import type { BillPayment, EngineInput, Report, Transaction } from "@proofly/engine";
import type { Db, Row } from "./db";

export type DocKind = "wallet_statement" | "payslip" | "utility_bill" | "rent_receipt" | "bank_statement";
export type DocStatus = "uploaded" | "extracted" | "failed";
export type RequestStatus = "pending" | "approved" | "rejected" | "countered";
export type AppealStatus = "open" | "resolved" | "rejected";

export interface User {
  id: string;
  fullName: string | null;
  country: string;
  isSynthetic: boolean;
  /** Monthly loan payments the person declared. 0 is "none", null is "not answered". */
  declaredDebt: number | null;
}

export interface StoredBill extends BillPayment {
  referenceHash: string | null;
}

export interface DocumentRow {
  id: string;
  kind: DocKind;
  title: string;
  status: DocStatus;
  isSynthetic: boolean;
  errorMessage: string | null;
  uploadedAt: string;
  transactionCount: number;
  billCount: number;
  extraction: unknown;
}

export interface StoredTransaction extends Transaction {
  counterpartyHash: string | null;
  label: string | null;
  currency: string;
}

export interface StoredReport {
  id: string;
  userId: string;
  version: number;
  currency: string;
  createdAt: string;
  report: Report;
}

export interface Lender {
  id: string;
  name: string;
  isSynthetic: boolean;
}

export interface Share {
  id: string;
  reportId: string;
  reportVersion: number;
  lender: Lender;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
  /** Not revoked and not expired, judged by the database clock. */
  active: boolean;
}

export interface CreditRequest {
  id: string;
  reportId: string;
  lender: Lender;
  amount: number;
  termMonths: number;
  annualRate: number | null;
  status: RequestStatus;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface Appeal {
  id: string;
  reportId: string;
  field: string;
  explanation: string;
  status: AppealStatus;
  createdAt: string;
}

export interface AuditEntry {
  actor: string;
  action: string;
  targetId: string | null;
  detail: unknown;
  at: string;
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

const iso = (col: string) => `to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
const day = (col: string) => `to_char(${col}, 'YYYY-MM-DD')`;
const num = (v: unknown): number => Number(v);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const json = (v: unknown): unknown => (typeof v === "string" ? JSON.parse(v) : v);
const str = (v: unknown): string => String(v);
const strOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

const lenderFrom = (r: Row, prefix = "lender_"): Lender => ({
  id: str(r[`${prefix}id`]),
  name: str(r[`${prefix}name`]),
  isSynthetic: Boolean(r[`${prefix}is_synthetic`]),
});

/**
 * All data access goes through here. Every method that reads or changes a
 * person's data takes their user id and filters by it, so one user can never
 * reach another user's rows through this API.
 */
export class Repo {
  constructor(readonly db: Db) {}

  // Users ------------------------------------------------------------------

  async createUser(opts: { fullName: string | null; country: string; isSynthetic: boolean; declaredDebt?: number | null }): Promise<User> {
    const [r] = await this.db.query(
      `INSERT INTO users (email, full_name, country, is_synthetic, declared_debt)
       VALUES ('user-' || gen_random_uuid() || '@users.invalid', $1, $2, $3, $4)
       RETURNING id, full_name, country, is_synthetic, declared_debt`,
      [opts.fullName, opts.country, opts.isSynthetic, opts.declaredDebt ?? null],
    );
    return this.userFrom(r!);
  }

  async getUser(userId: string): Promise<User | null> {
    const [r] = await this.db.query(`SELECT id, full_name, country, is_synthetic, declared_debt FROM users WHERE id = $1`, [userId]);
    return r ? this.userFrom(r) : null;
  }

  private userFrom(r: Row): User {
    return {
      id: str(r.id),
      fullName: strOrNull(r.full_name),
      country: str(r.country),
      isSynthetic: Boolean(r.is_synthetic),
      declaredDebt: numOrNull(r.declared_debt),
    };
  }

  async setDeclaredDebt(userId: string, amount: number): Promise<void> {
    const rows = await this.db.query(`UPDATE users SET declared_debt = $2 WHERE id = $1 RETURNING id`, [userId, amount]);
    if (!rows.length) throw new NotFoundError("User");
  }

  /** True when this exact file (by keyed hash) already gave data to the person's report. */
  async hasFile(userId: string, fileHash: string): Promise<boolean> {
    const rows = await this.db.query(`SELECT 1 AS one FROM documents WHERE user_id = $1 AND file_hash = $2 AND status = 'extracted' LIMIT 1`, [userId, fileHash]);
    return rows.length > 0;
  }

  // Documents and extracted data -------------------------------------------

  async addDocument(
    userId: string,
    doc: {
      kind: DocKind;
      title: string;
      status: DocStatus;
      isSynthetic: boolean;
      extraction?: unknown;
      errorMessage?: string | null;
      currency?: string;
      transactions?: (Transaction & { counterpartyHash?: string | null; label?: string | null })[];
      bills?: (BillPayment & { referenceHash?: string | null })[];
      fileHash?: string | null;
    },
  ): Promise<string> {
    return this.db.tx(async (db) => {
      const [d] = await db.query(
        `INSERT INTO documents (user_id, kind, title, status, is_synthetic, extraction_json, error_message, file_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [userId, doc.kind, doc.title, doc.status, doc.isSynthetic, doc.extraction === undefined ? null : JSON.stringify(doc.extraction), doc.errorMessage ?? null, doc.fileHash ?? null],
      );
      const docId = str(d!.id);
      for (const t of doc.transactions ?? []) {
        await db.query(
          `INSERT INTO transactions (user_id, document_id, occurred_on, amount, currency, direction, category, counterparty_hash, raw_label)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [userId, docId, t.occurredOn, t.amount, doc.currency ?? "PEN", t.direction, t.category, t.counterpartyHash ?? null, t.label ?? null],
        );
      }
      for (const b of doc.bills ?? []) {
        await db.query(
          `INSERT INTO bill_payments (user_id, document_id, kind, due_date, paid_date, amount, reference_hash) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [userId, docId, b.kind, b.dueDate, b.paidDate, b.amount, b.referenceHash ?? null],
        );
      }
      return docId;
    });
  }

  async listDocuments(userId: string): Promise<DocumentRow[]> {
    const rows = await this.db.query(
      `SELECT d.id, d.kind, d.title, d.status, d.is_synthetic, d.error_message, d.extraction_json, ${iso("d.uploaded_at")} AS uploaded_at,
              (SELECT count(*) FROM transactions t WHERE t.document_id = d.id) AS tx_count,
              (SELECT count(*) FROM bill_payments b WHERE b.document_id = d.id) AS bill_count
       FROM documents d WHERE d.user_id = $1 ORDER BY d.uploaded_at, d.id`,
      [userId],
    );
    return rows.map((r) => ({
      id: str(r.id),
      kind: str(r.kind) as DocKind,
      title: str(r.title),
      status: str(r.status) as DocStatus,
      isSynthetic: Boolean(r.is_synthetic),
      errorMessage: strOrNull(r.error_message),
      uploadedAt: str(r.uploaded_at),
      transactionCount: num(r.tx_count),
      billCount: num(r.bill_count),
      extraction: json(r.extraction_json),
    }));
  }

  async deleteDocument(userId: string, docId: string): Promise<void> {
    const rows = await this.db.query(`DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING id`, [docId, userId]);
    if (!rows.length) throw new NotFoundError("Document");
  }

  async listTransactions(userId: string): Promise<StoredTransaction[]> {
    const rows = await this.db.query(
      `SELECT ${day("t.occurred_on")} AS occurred_on, t.amount, t.currency, t.direction, t.category, t.counterparty_hash, t.raw_label, t.document_id,
              (d.kind IN ('wallet_statement', 'bank_statement')) AS from_statement
       FROM transactions t JOIN documents d ON d.id = t.document_id WHERE t.user_id = $1 ORDER BY t.occurred_on, t.id`,
      [userId],
    );
    return rows.map((r) => ({
      occurredOn: str(r.occurred_on),
      amount: num(r.amount),
      currency: str(r.currency).trim(),
      direction: str(r.direction) as Transaction["direction"],
      category: str(r.category) as Transaction["category"],
      counterpartyHash: strOrNull(r.counterparty_hash),
      label: strOrNull(r.raw_label),
      source: str(r.document_id),
      fromStatement: Boolean(r.from_statement),
    }));
  }

  async listBills(userId: string): Promise<StoredBill[]> {
    const rows = await this.db.query(
      `SELECT kind, ${day("due_date")} AS due_date, ${day("paid_date")} AS paid_date, amount, reference_hash FROM bill_payments WHERE user_id = $1 ORDER BY due_date, id`,
      [userId],
    );
    return rows.map((r) => ({
      kind: str(r.kind) as BillPayment["kind"],
      dueDate: str(r.due_date),
      paidDate: strOrNull(r.paid_date),
      amount: num(r.amount),
      referenceHash: strOrNull(r.reference_hash),
    }));
  }

  /** The engine input for a user, as of a given date. */
  async engineInput(userId: string, asOf: string): Promise<EngineInput> {
    const [transactions, bills, user] = await Promise.all([this.listTransactions(userId), this.listBills(userId), this.getUser(userId)]);
    return {
      asOf,
      transactions: transactions.map(({ occurredOn, amount, direction, category, source, fromStatement }) => ({ occurredOn, amount, direction, category, source, fromStatement })),
      billPayments: bills.map(({ kind, dueDate, paidDate, amount }) => ({ kind, dueDate, paidDate, amount })),
      declaredMonthlyDebt: user?.declaredDebt ?? null,
    };
  }

  /** The most common currency across the user's transactions, defaulting to PEN. */
  async mainCurrency(userId: string): Promise<string> {
    const [r] = await this.db.query(
      `SELECT currency FROM transactions WHERE user_id = $1 GROUP BY currency ORDER BY count(*) DESC LIMIT 1`,
      [userId],
    );
    return r ? str(r.currency).trim() : "PEN";
  }

  // Reports ------------------------------------------------------------------

  async saveReport(userId: string, report: Report, currency: string): Promise<StoredReport> {
    return this.db.tx(async (db) => {
      const [v] = await db.query(`SELECT COALESCE(MAX(version), 0) + 1 AS next FROM reports WHERE user_id = $1`, [userId]);
      const [r] = await db.query(
        `INSERT INTO reports (user_id, version, engine_version, currency, monthly_income, income_stability, payment_compliance, affordable_quota, explanation_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, version, ${iso("created_at")} AS created_at`,
        [userId, num(v!.next), report.engineVersion, currency, report.monthlyIncome, report.incomeStability, report.paymentCompliance, report.affordableQuota, JSON.stringify(report)],
      );
      return { id: str(r!.id), userId, version: num(r!.version), currency, createdAt: str(r!.created_at), report };
    });
  }

  private reportFrom(r: Row): StoredReport {
    return {
      id: str(r.id),
      userId: str(r.user_id),
      version: num(r.version),
      currency: str(r.currency).trim(),
      createdAt: str(r.created_at),
      report: json(r.explanation_json) as Report,
    };
  }

  async latestReport(userId: string): Promise<StoredReport | null> {
    const [r] = await this.db.query(
      `SELECT id, user_id, version, currency, explanation_json, ${iso("created_at")} AS created_at
       FROM reports WHERE user_id = $1 ORDER BY version DESC LIMIT 1`,
      [userId],
    );
    return r ? this.reportFrom(r) : null;
  }

  async getReportForUser(userId: string, reportId: string): Promise<StoredReport> {
    const [r] = await this.db.query(
      `SELECT id, user_id, version, currency, explanation_json, ${iso("created_at")} AS created_at FROM reports WHERE id = $1 AND user_id = $2`,
      [reportId, userId],
    );
    if (!r) throw new NotFoundError("Report");
    return this.reportFrom(r);
  }

  // Lenders and shares -------------------------------------------------------

  async listLenders(): Promise<Lender[]> {
    const rows = await this.db.query(`SELECT id AS lender_id, name AS lender_name, is_synthetic AS lender_is_synthetic FROM lenders ORDER BY name`);
    return rows.map((r) => lenderFrom(r));
  }

  async createShare(userId: string, reportId: string, lenderId: string, tokenHash: string, expiresAt: Date): Promise<string> {
    await this.getReportForUser(userId, reportId);
    const [r] = await this.db.query(
      `INSERT INTO report_shares (report_id, lender_id, token_hash, expires_at) VALUES ($1, $2, $3, $4) RETURNING id`,
      [reportId, lenderId, tokenHash, expiresAt.toISOString()],
    );
    return str(r!.id);
  }

  async listShares(userId: string): Promise<Share[]> {
    const rows = await this.db.query(
      `SELECT s.id, s.report_id, r.version, ${iso("s.expires_at")} AS expires_at, ${iso("s.revoked_at")} AS revoked_at, ${iso("s.created_at")} AS created_at,
              (s.revoked_at IS NULL AND s.expires_at > now()) AS active,
              l.id AS lender_id, l.name AS lender_name, l.is_synthetic AS lender_is_synthetic
       FROM report_shares s JOIN reports r ON r.id = s.report_id JOIN lenders l ON l.id = s.lender_id
       WHERE r.user_id = $1 ORDER BY s.created_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      id: str(r.id),
      reportId: str(r.report_id),
      reportVersion: num(r.version),
      lender: lenderFrom(r),
      expiresAt: str(r.expires_at),
      revokedAt: strOrNull(r.revoked_at),
      createdAt: str(r.created_at),
      active: Boolean(r.active),
    }));
  }

  async revokeShare(userId: string, shareId: string): Promise<void> {
    const rows = await this.db.query(
      `UPDATE report_shares s SET revoked_at = now()
       FROM reports r WHERE s.id = $1 AND r.id = s.report_id AND r.user_id = $2 AND s.revoked_at IS NULL RETURNING s.id`,
      [shareId, userId],
    );
    if (!rows.length) throw new NotFoundError("Active share");
  }

  /** Resolves a share token hash to its report, only if the share is neither expired nor revoked. */
  async resolveShare(tokenHash: string): Promise<{ shareId: string; lender: Lender; expiresAt: string; stored: StoredReport } | null> {
    const [r] = await this.db.query(
      `SELECT s.id AS share_id, ${iso("s.expires_at")} AS expires_at,
              r.id, r.user_id, r.version, r.currency, r.explanation_json, ${iso("r.created_at")} AS created_at,
              l.id AS lender_id, l.name AS lender_name, l.is_synthetic AS lender_is_synthetic
       FROM report_shares s JOIN reports r ON r.id = s.report_id JOIN lenders l ON l.id = s.lender_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [tokenHash],
    );
    if (!r) return null;
    return { shareId: str(r.share_id), lender: lenderFrom(r), expiresAt: str(r.expires_at), stored: this.reportFrom(r) };
  }

  // Credit requests ------------------------------------------------------------

  async recordDecision(opts: {
    shareId: string;
    reportId: string;
    lenderId: string;
    amount: number;
    termMonths: number;
    annualRate: number | null;
    status: Exclude<RequestStatus, "pending">;
    note: string | null;
  }): Promise<string> {
    const [r] = await this.db.query(
      `INSERT INTO credit_requests (report_id, lender_id, share_id, amount, term_months, annual_rate, status, decision_note, decided_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now()) RETURNING id`,
      [opts.reportId, opts.lenderId, opts.shareId, opts.amount, opts.termMonths, opts.annualRate, opts.status, opts.note],
    );
    return str(r!.id);
  }

  private requestFrom(r: Row): CreditRequest {
    return {
      id: str(r.id),
      reportId: str(r.report_id),
      lender: lenderFrom(r),
      amount: num(r.amount),
      termMonths: num(r.term_months),
      annualRate: numOrNull(r.annual_rate),
      status: str(r.status) as RequestStatus,
      decisionNote: strOrNull(r.decision_note),
      createdAt: str(r.created_at),
      decidedAt: strOrNull(r.decided_at),
    };
  }

  private readonly requestCols = `c.id, c.report_id, c.amount, c.term_months, c.annual_rate, c.status, c.decision_note,
    ${iso("c.created_at")} AS created_at, ${iso("c.decided_at")} AS decided_at,
    l.id AS lender_id, l.name AS lender_name, l.is_synthetic AS lender_is_synthetic`;

  async listRequestsForUser(userId: string): Promise<CreditRequest[]> {
    const rows = await this.db.query(
      `SELECT ${this.requestCols} FROM credit_requests c JOIN reports r ON r.id = c.report_id JOIN lenders l ON l.id = c.lender_id
       WHERE r.user_id = $1 ORDER BY c.created_at DESC`,
      [userId],
    );
    return rows.map((r) => this.requestFrom(r));
  }

  async listRequestsForShare(shareId: string): Promise<CreditRequest[]> {
    const rows = await this.db.query(
      `SELECT ${this.requestCols} FROM credit_requests c JOIN lenders l ON l.id = c.lender_id WHERE c.share_id = $1 ORDER BY c.created_at DESC`,
      [shareId],
    );
    return rows.map((r) => this.requestFrom(r));
  }

  // Appeals --------------------------------------------------------------------

  async createAppeal(userId: string, reportId: string, field: string, explanation: string): Promise<string> {
    await this.getReportForUser(userId, reportId);
    const [r] = await this.db.query(`INSERT INTO appeals (report_id, field, explanation) VALUES ($1, $2, $3) RETURNING id`, [reportId, field, explanation]);
    return str(r!.id);
  }

  async listAppeals(reportId: string): Promise<Appeal[]> {
    const rows = await this.db.query(
      `SELECT id, report_id, field, explanation, status, ${iso("created_at")} AS created_at FROM appeals WHERE report_id = $1 ORDER BY created_at DESC`,
      [reportId],
    );
    return rows.map((r) => ({
      id: str(r.id),
      reportId: str(r.report_id),
      field: str(r.field),
      explanation: str(r.explanation),
      status: str(r.status) as AppealStatus,
      createdAt: str(r.created_at),
    }));
  }

  async listAppealsForUser(userId: string): Promise<Appeal[]> {
    const rows = await this.db.query(
      `SELECT a.id, a.report_id, a.field, a.explanation, a.status, ${iso("a.created_at")} AS created_at
       FROM appeals a JOIN reports r ON r.id = a.report_id WHERE r.user_id = $1 ORDER BY a.created_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      id: str(r.id),
      reportId: str(r.report_id),
      field: str(r.field),
      explanation: str(r.explanation),
      status: str(r.status) as AppealStatus,
      createdAt: str(r.created_at),
    }));
  }

  // Audit log ------------------------------------------------------------------

  async audit(entry: { actor: string; action: string; userId: string | null; targetId?: string | null; detail?: unknown }): Promise<void> {
    await this.db.query(`INSERT INTO audit_log (actor, action, user_id, target_id, detail) VALUES ($1, $2, $3, $4, $5)`, [
      entry.actor,
      entry.action,
      entry.userId,
      entry.targetId ?? null,
      entry.detail === undefined ? null : JSON.stringify(entry.detail),
    ]);
  }

  async listAudit(userId: string, limit = 50): Promise<AuditEntry[]> {
    const rows = await this.db.query(
      `SELECT actor, action, target_id, detail, ${iso("at")} AS at FROM audit_log WHERE user_id = $1 ORDER BY at DESC, id DESC LIMIT $2`,
      [userId, limit],
    );
    return rows.map((r) => ({ actor: str(r.actor), action: str(r.action), targetId: strOrNull(r.target_id), detail: json(r.detail), at: str(r.at) }));
  }
}
