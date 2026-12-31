// Browser-side calls to the app's Route Handlers. Every handler answers errors as { error }.

const requestPolicy = { cache: "no-store", redirect: "error", mode: "same-origin" } as const;

export async function readApiError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
  } catch {
    // Not JSON (for example a proxy error page): fall through to the status line.
  }
  return `The server answered ${response.status} ${response.statusText}.`;
}

export async function postJson<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(path, {
    ...requestPolicy,
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readApiError(response));
  return (await response.json()) as T;
}

export async function getJson<T>(path: string, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(path, { ...requestPolicy, headers });
  if (!response.ok) throw new Error(await readApiError(response));
  return (await response.json()) as T;
}
