// Browser-side calls to the app's Route Handlers. Every handler answers errors as { error }.

const requestPolicy = { cache: "no-store", redirect: "error", mode: "same-origin" } as const;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function readApiError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
  } catch {
    // Not JSON (for example a proxy error page): fall through to the status line.
  }
  return `The server answered ${response.status} ${response.statusText}.`;
}

async function requestJson<T>(path: string, options: RequestInit): Promise<T> {
  options.signal?.throwIfAborted();
  const response = await fetch(path, { ...requestPolicy, ...options });
  if (!response.ok) throw new ApiError(await readApiError(response), response.status);
  const data = (await response.json()) as T;
  options.signal?.throwIfAborted();
  return data;
}

export function postJson<T>(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<T> {
  return requestJson<T>(path, {
    signal,
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

export function getJson<T>(path: string, headers: Record<string, string> = {}, signal?: AbortSignal): Promise<T> {
  return requestJson<T>(path, { headers, signal });
}
