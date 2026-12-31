import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { memoryStore } from "./memoryStore.test-helper";
import { SUPPORTED_CHAIN_ID, VAULT } from "./contracts";
import { issueNonce } from "./registrations";
import { authorizeVerifier } from "./verifierAccess";
import { parseVerifierAuth, verifierMessage, type VerifierAction } from "./verifierAuth";

// Throwaway keys generated per run; they never hold funds.
const verifier = privateKeyToAccount(generatePrivateKey());
const stranger = privateKeyToAccount(generatePrivateKey());
const ID = 7n;
const readVerifier = async () => verifier.address;

async function signedAuth(account = verifier, action: VerifierAction = "list", campaignId = ID) {
  const store = memoryStore();
  const nonce = await issueNonce(store, account.address);
  const message = verifierMessage(VAULT, SUPPORTED_CHAIN_ID, campaignId, action, nonce);
  const signature = await account.signMessage({ message });
  return { store, auth: parseVerifierAuth({ address: account.address, nonce, signature }) };
}

describe("authorizeVerifier", () => {
  it.each(["chain", "vault"])("rejects a list signature for a different %s without consuming the nonce", async (field) => {
    const { store, auth } = await signedAuth();
    if (!auth) throw new Error("The test signature must be valid.");
    const message = verifierMessage(VAULT, SUPPORTED_CHAIN_ID, ID, "list", auth.nonce);
    const changed = field === "chain"
      ? message.replace(`Chain ID: ${SUPPORTED_CHAIN_ID}`, "Chain ID: 56")
      : message.replace(`Vault: ${VAULT}`, `Vault: ${stranger.address}`);
    const signature = await verifier.signMessage({ message: changed });
    await expect(authorizeVerifier(store, ID, "list", { ...auth, signature }, readVerifier))
      .rejects.toMatchObject({ status: 401 });
    await expect(authorizeVerifier(store, ID, "list", auth, readVerifier)).resolves.toBe(verifier.address);
  });

  it("accepts the campaign verifier with a fresh signature", async () => {
    const { store, auth } = await signedAuth();
    await expect(authorizeVerifier(store, ID, "list", auth, readVerifier)).resolves.toBe(verifier.address);
  });

  it("rejects replaying the same signature", async () => {
    const { store, auth } = await signedAuth();
    await authorizeVerifier(store, ID, "list", auth, readVerifier);
    await expect(authorizeVerifier(store, ID, "list", auth, readVerifier)).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a signature for another action or campaign", async () => {
    const forVerify = await signedAuth(verifier, "verify");
    await expect(authorizeVerifier(forVerify.store, ID, "batch", forVerify.auth, readVerifier)).rejects.toMatchObject({
      status: 401,
    });
    const otherCampaign = await signedAuth(verifier, "list", 8n);
    await expect(
      authorizeVerifier(otherCampaign.store, ID, "list", otherCampaign.auth, readVerifier),
    ).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a correctly signed request from someone who is not the verifier", async () => {
    const { store, auth } = await signedAuth(stranger);
    await expect(authorizeVerifier(store, ID, "list", auth, readVerifier)).rejects.toMatchObject({ status: 403 });
  });

  it("rejects missing auth and unknown campaigns", async () => {
    await expect(authorizeVerifier(memoryStore(), ID, "list", undefined, readVerifier)).rejects.toMatchObject({
      status: 401,
    });
    const { store, auth } = await signedAuth();
    await expect(authorizeVerifier(store, ID, "list", auth, async () => undefined)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe("parseVerifierAuth", () => {
  it("rejects malformed fields", () => {
    expect(parseVerifierAuth({ address: "nope", nonce: "0".repeat(32), signature: "0x00" })).toBeUndefined();
    expect(parseVerifierAuth({ address: verifier.address, nonce: "short", signature: "0x00" })).toBeUndefined();
    expect(parseVerifierAuth({ address: verifier.address, nonce: "0".repeat(32), signature: "zz" })).toBeUndefined();
  });
});
