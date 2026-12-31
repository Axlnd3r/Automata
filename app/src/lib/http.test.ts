import { Redis } from "@upstash/redis";
import { afterEach, expect, it, vi } from "vitest";
import { handle, HttpError } from "./http";

vi.mock("./contracts", () => ({ configProblems: [] }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps Redis commands and registration details out of failed API responses", async () => {
  const fetch = vi.fn(async () => Response.json({ error: "Storage unavailable" }, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  const redis = new Redis({ url: "https://redis.test", token: "test", automaticDeserialization: false });
  const response = await handle(async () => {
    await redis.hset("reg:4", { guest: JSON.stringify({ displayName: "Private fixture" }) });
    return Response.json({ ok: true });
  });

  expect(fetch).toHaveBeenCalledOnce();
  expect(response.status).toBe(502);
  const { error } = await response.json();
  expect(error).not.toMatch(/Private fixture|reg:4|command was|Storage unavailable/i);
  expect(error).toMatch(/try again/i);
});

it("keeps RPC details private and preserves actionable validation messages", async () => {
  const failed = await handle(async () => {
    throw new Error("Transport failed at https://rpc.test/private-route");
  });
  expect(failed.status).toBe(502);
  expect(await failed.text()).not.toContain("private-route");

  const invalid = await handle(async () => {
    throw new HttpError("Sign the verifier message first.", 401);
  });
  expect(invalid.status).toBe(401);
  expect(await invalid.json()).toEqual({ error: "Sign the verifier message first." });
});
