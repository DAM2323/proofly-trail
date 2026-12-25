import { connection } from "next/server";
import { getRepo } from "@/server/context";

/**
 * Reads the lender list to check the database. A daily cron job (vercel.json)
 * calls it so the free database keeps some activity between visits.
 */
export async function GET() {
  await connection();
  try {
    await (await getRepo()).listLenders();
    return Response.json({ ok: true });
  } catch (err) {
    console.error(err);
    return Response.json({ ok: false }, { status: 503 });
  }
}
