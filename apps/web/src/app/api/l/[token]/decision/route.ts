import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { UserError } from "@/server/services";
import { hashToken } from "@/server/tokens";

const STATUSES = ["approved", "rejected", "countered"] as const;
type Status = (typeof STATUSES)[number];

/**
 * A lender records a decision on a shared report. Possession of a live share
 * token is the lender's credential in this MVP; the link expires and the person
 * can revoke it at any time.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/l/[token]/decision">) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const { token } = await ctx.params;
    const share = await repo.resolveShare(hashToken(token));
    if (!share) throw new UserError("This link has expired or was revoked.", 404);

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const status = body.status as Status;
    if (!STATUSES.includes(status)) throw new UserError("Choose approve, reject or counteroffer.");
    const amount = Number(body.amount);
    const termMonths = Number(body.termMonths);
    const annualRate = Number(body.annualRate);
    if (!(amount > 0 && amount <= 1_000_000)) throw new UserError("Amount must be between 1 and 1,000,000.");
    if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > 120) throw new UserError("Term must be 1 to 120 months.");
    if (!(annualRate >= 0 && annualRate <= 200)) throw new UserError("Rate must be between 0% and 200%.");
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
    if (status !== "approved" && note.length < 5) throw new UserError("Add a short reason so the person knows why.");

    const id = await repo.recordDecision({
      shareId: share.shareId,
      reportId: share.stored.id,
      lenderId: share.lender.id,
      amount,
      termMonths,
      annualRate,
      status,
      note: note || null,
    });
    await repo.audit({
      actor: `lender:${share.lender.id}`,
      action: "request.decided",
      userId: share.stored.userId,
      targetId: share.stored.id,
      detail: { lender: share.lender.name, status, amount, termMonths, annualRate },
    });
    return Response.json({ id });
  } catch (err) {
    return errorResponse(err, req);
  }
}
