import { expect, it } from "vitest";
import config from "../next.config";

it("blocks framing and limits referrers across application routes", async () => {
  const rules = await config.headers?.();
  const headers = rules?.find((rule) => rule.source === "/:path*")?.headers;
  expect(headers).toEqual(expect.arrayContaining([
    { key: "Content-Security-Policy", value: expect.stringContaining("frame-ancestors 'none'") },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "no-referrer" },
  ]));
});
