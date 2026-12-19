import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { requireUser } from "@/server/services";
import { currentUserId } from "@/server/session";

/** Revokes a share link immediately. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/shares/[id]">) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const user = await requireUser(repo, await currentUserId());
    const { id } = await ctx.params;
    await repo.revokeShare(user.id, id);
    await repo.audit({ actor: `user:${user.id}`, action: "share.revoked", userId: user.id, targetId: id });
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err, req);
  }
}
