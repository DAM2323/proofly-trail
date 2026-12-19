import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { regenerateReport, requireUser } from "@/server/services";
import { currentUserId } from "@/server/session";

/** Recomputes the report from the current documents as a new version. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const repo = await getRepo();
    const user = await requireUser(repo, await currentUserId());
    const stored = await regenerateReport(repo, user);
    return Response.json({ id: stored.id, version: stored.version });
  } catch (err) {
    return errorResponse(err, req);
  }
}
