import { afterEach, expect, it, vi } from "vitest";
import { getJson, postJson } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each(["GET", "POST"])("keeps %s verifier requests on the original endpoint and out of cache", async (method) => {
  const fetch = vi.fn(async () => Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetch);
  const headers = { "x-automata-signature": "fixture" };
  if (method === "GET") await getJson("/api/registrations", headers);
  else await postJson("/api/registrations/verify", { ids: ["fixture"] }, headers);
  expect(fetch).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      headers: expect.objectContaining(headers),
      cache: "no-store",
      redirect: "error",
      mode: "same-origin",
    }),
  );
});
