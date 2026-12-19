import "server-only";
import { AiProviderError } from "@proofly/extract";
import { NotFoundError } from "@proofly/store";
import { AiNotConfiguredError } from "./context";
import { UserError } from "./services";

/** Maps known errors to JSON responses. Unknown errors are logged and hidden. */
export function errorResponse(err: unknown): Response {
  if (err instanceof UserError) return Response.json({ error: err.message }, { status: err.status });
  if (err instanceof NotFoundError) return Response.json({ error: err.message }, { status: 404 });
  if (err instanceof AiNotConfiguredError) return Response.json({ error: err.message }, { status: 503 });
  if (err instanceof AiProviderError) {
    const busy = err.status === 429 || err.status === 503;
    return Response.json(
      { error: busy ? "The AI service is busy or over its free quota. Please try again in a minute." : "The AI service could not read this request." },
      { status: busy ? 503 : 502 },
    );
  }
  console.error(err);
  return Response.json({ error: "Something went wrong on our side." }, { status: 500 });
}

/** Rejects cross-site form posts: the Origin header must match the host. */
export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // same-origin fetches from some browsers omit it; cookies are SameSite=Lax anyway
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host || new URL(origin).host !== host) throw new UserError("Cross-site request blocked.", 403);
}
