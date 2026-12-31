import { afterEach, expect, it, vi } from "vitest";
import { getStore } from "./redis";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each(["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"])("returns 503 when %s is missing", (name) => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  vi.stubEnv(name, undefined);
  expect(getStore).toThrow(expect.objectContaining({ status: 503 }));
});

it("keeps one server client and preserves raw JSON for batch comparisons", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  const raw = '{"id":"r1","status":"pending"}';
  vi.stubGlobal("fetch", async () => Response.json({ result: ["r1", raw] }));
  const client = getStore();
  expect(getStore()).toBe(client);
  expect(await client.hgetall("reg:4")).toEqual(["r1", raw]);
});
