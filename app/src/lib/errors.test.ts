import { ContractFunctionExecutionError, ContractFunctionRevertedError, encodeErrorResult } from "viem";
import { describe, expect, it } from "vitest";
import { commissionVaultAbi } from "./contracts";
import { describeError, isRevert } from "./errors";

function revert(errorName: "UnknownCampaign" | "NotOrganizer") {
  const data =
    errorName === "UnknownCampaign"
      ? encodeErrorResult({ abi: commissionVaultAbi, errorName, args: [1n] })
      : encodeErrorResult({ abi: commissionVaultAbi, errorName });
  const inner = new ContractFunctionRevertedError({ abi: commissionVaultAbi, data, functionName: "campaign" });
  return new ContractFunctionExecutionError(inner, { abi: commissionVaultAbi, functionName: "campaign", args: [1n] });
}

describe("isRevert", () => {
  // Regression: any failed campaign read used to be shown as "does not exist", even an RPC outage.
  it("matches only the named custom error", () => {
    expect(isRevert(revert("UnknownCampaign"), "UnknownCampaign")).toBe(true);
    expect(isRevert(revert("NotOrganizer"), "UnknownCampaign")).toBe(false);
  });

  it("does not match network or unrelated errors", () => {
    expect(isRevert(new Error("fetch failed"), "UnknownCampaign")).toBe(false);
    expect(isRevert(undefined, "UnknownCampaign")).toBe(false);
  });
});

describe("describeError", () => {
  it("joins the cause chain and skips duplicates", () => {
    const error = new Error("Failed to decrypt", { cause: new Error("relayer: not allowed") });
    expect(describeError(error, "fallback")).toBe("Failed to decrypt — relayer: not allowed");
  });

  it("falls back when there is nothing to show", () => {
    expect(describeError(undefined, "fallback")).toBe("fallback");
  });
});
