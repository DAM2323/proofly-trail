import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { requireUser, UserError } from "@/server/services";
import { currentUserId } from "@/server/session";
import { newShareToken } from "@/server/tokens";

const ALLOWED_DAYS = [1, 7, 30];

/** Creates an expiring link to one report for one lender. The token is returned once and only its hash is stored. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const user = await requireUser(repo, await currentUserId());
    const body = (await req.json().catch(() => ({}))) as { reportId?: unknown; lenderId?: unknown; days?: unknown };
    if (typeof body.reportId !== "string" || typeof body.lenderId !== "string") throw new UserError("Choose a report and a lender.");
    const days = Number(body.days);
    if (!ALLOWED_DAYS.includes(days)) throw new UserError("Choose 1, 7 or 30 days.");
    const lenders = await repo.listLenders();
    const lender = lenders.find((l) => l.id === body.lenderId);
    if (!lender) throw new UserError("Unknown lender.");

    const { token, hash } = newShareToken();
    const expiresAt = new Date(Date.now() + days * 86_400_000);
    const shareId = await repo.createShare(user.id, body.reportId, lender.id, hash, expiresAt);
    await repo.audit({ actor: `user:${user.id}`, action: "report.shared", userId: user.id, targetId: body.reportId, detail: { lender: lender.name, days } });
    return Response.json({ shareId, url: new URL(`/l/${token}`, req.url).toString(), expiresAt: expiresAt.toISOString() });
  } catch (err) {
    return errorResponse(err, req);
  }
}
