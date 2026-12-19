import { localeFromRequest } from "@/i18n/config";
import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { coach, requireUser, UserError } from "@/server/services";
import { currentUserId } from "@/server/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const user = await requireUser(repo, await currentUserId());
    const stored = await repo.latestReport(user.id);
    if (!stored) throw new UserError("Create a report first.");
    return Response.json(await coach(repo, user, stored, localeFromRequest(req)));
  } catch (err) {
    return errorResponse(err, req);
  }
}
