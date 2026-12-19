import "server-only";
import { AiProviderError } from "@proofly/extract";
import { NotFoundError } from "@proofly/store";
import { localeFromRequest } from "@/i18n/config";
import { AiNotConfiguredError } from "./context";
import { toSpanish } from "./errors-es";
import { UserError } from "./services";

/** Maps known errors to JSON responses in the page language. Unknown errors are logged and hidden. */
export function errorResponse(err: unknown, req?: Request): Response {
  const es = req ? localeFromRequest(req) === "es" : false;
  const json = (error: string, status: number) => Response.json({ error: es ? toSpanish(error) : error }, { status });
  if (err instanceof UserError) return json(err.message, err.status);
  if (err instanceof NotFoundError) return json(err.message, 404);
  if (err instanceof AiNotConfiguredError) return json(err.message, 503);
  if (err instanceof AiProviderError) {
    const busy = err.status === 429 || err.status === 503;
    return json(busy ? "The AI service is busy or over its free quota. Please try again in a minute." : "The AI service could not read this request.", busy ? 503 : 502);
  }
  console.error(err);
  return json("Something went wrong on our side.", 500);
}

/** Rejects cross-site form posts: the Origin header must match the host. */
export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // same-origin fetches from some browsers omit it; cookies are SameSite=Lax anyway
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host || new URL(origin).host !== host) throw new UserError("Cross-site request blocked.", 403);
}
