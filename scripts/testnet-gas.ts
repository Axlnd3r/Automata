import { formatEther } from 'viem';

// Rounded up from the chain 97 simulation in docs/HCU.md. Deployment is a separate transaction.
const ORGANIZER_GAS = 3_650_000n;
const CLAIM_GAS = 870_000n;
const FULL_BATCH_RUN_GAS = 11_300_000n;

function withMargin(gas: bigint) {
  if (gas <= 0n) throw new Error('Invalid gas estimate. Check the BSC testnet RPC before retrying.');
  return (5n * gas + 3n) / 4n;
}

function checkPrice(gasPrice: bigint) {
  if (gasPrice <= 0n) throw new Error('Invalid gas price. Check the BSC testnet RPC before retrying.');
}

export function claimGas(estimate: bigint, gasPrice: bigint, promoterBalance: bigint) {
  checkPrice(gasPrice);
  const gas = withMargin(estimate);
  const cost = gas * gasPrice;
  return { gas, gasPrice, topUp: cost > promoterBalance ? cost - promoterBalance : 0n };
}

/** Check before creating an on-chain campaign. Refresh the claim estimate after recording the batch. */
export function checkGasBudget(run: 'e2e' | 'hcu', gasPrice: bigint, organizerBalance: bigint, promoterBalance = 0n) {
  checkPrice(gasPrice);
  const required =
    run === 'hcu'
      ? withMargin(FULL_BATCH_RUN_GAS) * gasPrice
      : withMargin(ORGANIZER_GAS) * gasPrice + claimGas(CLAIM_GAS, gasPrice, promoterBalance).topUp;
  if (organizerBalance < required) {
    throw new Error(
      `${run} gas budget: organizer short by ${formatEther(required - organizerBalance)} tBNB at the current gas price. Fund the organizer or retry when gas is cheaper.`,
    );
  }
  return required;
}
