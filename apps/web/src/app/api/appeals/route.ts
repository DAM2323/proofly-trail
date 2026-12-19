import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { requireUser, UserError } from "@/server/services";
import { currentUserId } from "@/server/session";
import { APPEALABLE_FIELDS } from "@/lib/fields";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const user = await requireUser(repo, await currentUserId());
    const body = (await req.json().catch(() => ({}))) as { reportId?: unknown; field?: unknown; explanation?: unknown };
    if (typeof body.reportId !== "string") throw new UserError("Missing report.");
    if (typeof body.field !== "string" || !Object.hasOwn(APPEALABLE_FIELDS, body.field)) throw new UserError("Choose which figure you dispute.");
    const explanation = typeof body.explanation === "string" ? body.explanation.trim() : "";
    if (explanation.length < 10 || explanation.length > 1000) throw new UserError("Explain the problem in 10 to 1000 characters.");
    const id = await repo.createAppeal(user.id, body.reportId, body.field, explanation);
    await repo.audit({ actor: `user:${user.id}`, action: "appeal.created", userId: user.id, targetId: body.reportId, detail: { field: body.field } });
    return Response.json({ id });
  } catch (err) {
    return errorResponse(err, req);
  }
}
