import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { requireUser, setDeclaredDebt, UserError } from "@/server/services";
import { currentUserId } from "@/server/session";

/** The person says how much they already pay each month in loans or cards. 0 means none. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser(await getRepo(), await currentUserId());
    const { amount } = (await req.json().catch(() => ({}))) as { amount?: unknown };
    if (typeof amount !== "number" || !(amount >= 0 && amount <= 1_000_000)) throw new UserError("Enter a monthly amount between 0 and 1,000,000.");
    await setDeclaredDebt(user, Math.round(amount * 100) / 100);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err, req);
  }
}
