import { configProblems } from "./contracts";

/** An error whose message is safe and useful to show to the caller, with its HTTP status. */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Runs a Route Handler body and turns failures into `{ error }` JSON. Known errors keep their
 * status; anything else is a 502 because it almost always comes from Redis or the RPC.
 */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  const response = await runHandler(run);
  // Nonces, mutation results and errors need the same policy as the signed registration list.
  response.headers.set("Cache-Control", "no-store");
  return response;
}

async function runHandler(run: () => Promise<Response>): Promise<Response> {
  if (configProblems.length > 0) {
    return Response.json({ error: `The server is not configured: ${configProblems.join(" ")}` }, { status: 503 });
  }
  try {
    return await run();
  } catch (error) {
    if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
    // Upstash errors can include complete Redis commands, including registration data and nonces.
    return Response.json({ error: "A backing service failed. Try again in a moment." }, { status: 502 });
  }
}

/** Client IP for rate limiting, from the proxy header the host sets. */
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Falls through to the error below: the body was not JSON.
  }
  throw new HttpError("Send a JSON object as the request body.", 400);
}
