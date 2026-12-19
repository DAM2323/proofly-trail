import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { regenerateReport, requireUser } from "@/server/services";
import { currentUserId } from "@/server/session";

export async function DELETE(req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const user = await requireUser(repo, await currentUserId());
    const { id } = await ctx.params;
    await repo.deleteDocument(user.id, id);
    await repo.audit({ actor: `user:${user.id}`, action: "document.deleted", userId: user.id, targetId: id });
    await regenerateReport(repo, user);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err, req);
  }
}
