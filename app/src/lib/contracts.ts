import { getAddress, isAddress, zeroAddress, type Address } from "viem";

export { commissionVaultAbi } from "./abi/CommissionVault";
// The mock exposes the same ERC-7984 functions as cUSDCMock on BSC testnet.
export { mockConfidentialTokenAbi as confidentialTokenAbi } from "./abi/MockConfidentialToken";

export const SUPPORTED_CHAIN_ID = 97;
export const EXPLORER_URL = "https://testnet.bscscan.com";

/** Every problem found in the app environment. The root layout renders only these when any exist. */
export const configProblems: string[] = [];

function readAddress(name: string, value: string | undefined): Address {
  if (!value) {
    configProblems.push(`${name} is not set.`);
    return zeroAddress;
  }
  if (!isAddress(value)) {
    configProblems.push(`${name} is not a valid address: ${value}`);
    return zeroAddress;
  }
  return getAddress(value);
}

// Next.js inlines a NEXT_PUBLIC_* variable only where its full name is written out.
const chainId = process.env.NEXT_PUBLIC_CHAIN_ID;
if (chainId && Number(chainId) !== SUPPORTED_CHAIN_ID) {
  configProblems.push(`NEXT_PUBLIC_CHAIN_ID must be ${SUPPORTED_CHAIN_ID} (BSC testnet), got ${chainId}.`);
}

// These addresses are only read after the layout has checked `configProblems` is empty,
// so the zero-address fallback never reaches a contract call.
export const VAULT = readAddress("NEXT_PUBLIC_VAULT_ADDRESS", process.env.NEXT_PUBLIC_VAULT_ADDRESS);
export const TOKEN = readAddress("NEXT_PUBLIC_TOKEN_ADDRESS", process.env.NEXT_PUBLIC_TOKEN_ADDRESS);
export const UNDERLYING = readAddress(
  "NEXT_PUBLIC_UNDERLYING_ADDRESS",
  process.env.NEXT_PUBLIC_UNDERLYING_ADDRESS,
);

export function txUrl(hash: string): string {
  return `${EXPLORER_URL}/tx/${hash}`;
}

export function addressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`;
}
