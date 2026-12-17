# Evidence

BSC testnet (chain ID 97) · [BscScan](https://testnet.bscscan.com)

**17 December 2026** — The organizer's 0.001 tBNB covered deployment and the two-promoter flow in a simulation. The vault has not been deployed. No transaction receipts or decrypted results are available yet.

## Contracts

| Contract                   | Address                                                                                                                        | Deploy tx           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| CommissionVault            | Awaiting deployment                                                                                                            | No transaction sent |
| cUSDCMock (ERC-7984, Zama) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | deployed by Zama    |
| USDCMock (ERC-20, Zama)    | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | deployed by Zama    |

## Checks before deployment

- At [block 148952327](https://testnet.bscscan.com/block/148952327), both token contracts returned six decimals. The wrapper returned `rate() = 1` and `underlying()` matched USDCMock in the [Zama registry](https://github.com/zama-ai/protocol-registry/blob/main/testnet.json).
- At [block 148952718](https://testnet.bscscan.com/block/148952718), a constructor simulation with the production build and the cUSDCMock address returned 9,436 bytes of runtime code. See the [gas estimate](HCU.md).
- With a temporary testnet account, `@zama-fhe/sdk` 3.9.2 encrypted 20,000,000 base units for cUSDCMock using the BSC testnet preset. The relayer returned one 32-byte handle and a 230-byte input proof. This check stopped before funding.
- At [block 148954683](https://testnet.bscscan.com/block/148954683), the organizer held zero USDCMock. An `eth_call` simulating `mint` for 20 USDCMock from that address succeeded. No tokens were issued.
- Ignition initially reported `Error HHE7: Configuration Variable "BSC_TESTNET_RPC_URL" not found.` With the public RPC it reported `Error HHE7: Configuration Variable "BSC_TESTNET_PRIVATE_KEY" not found.` The Hardhat keystore now contains all four wallet entries and the RPC. At [block 148953670](https://testnet.bscscan.com/block/148953670), each wallet held 0 tBNB.

## End-to-end run

`npm run e2e:bscTestnet` and `npm run hcu:bscTestnet` both stopped at `readVaultAddress` with `ENOENT` for `ignition/deployments/chain-97/deployed_addresses.json`. Ignition creates this file on deployment.

After the organizer received testnet funds, an unsigned `eth_simulateV1` run used the state at [block 148958549](https://testnet.bscscan.com/block/148958549) with transaction validation enabled and no balance overrides. All 11 simulated calls succeeded, including deployment, wrapping, funding, the batch, claim and aggregate auditor grant. The simulation used 6,698,186 gas at 0.1 gwei. It allocated 0.00010853 tBNB to promoter A just before the claim, using the simulated claim gas plus 25%. The real organizer balance remained 0.001 tBNB.

The [gas breakdown](HCU.md) also covers the separate 20-promoter test. Simulations do not produce transaction hashes or test whether the coprocessor and KMS can return decrypted values.

## Browser

Chromium 130 opened the production build with a temporary viem wallet connected through a read-only injected provider. The app showed BSC testnet, defaulted the verifier to the connected account, rejected an invalid address and reversed deadlines, and disconnected successfully.

Organizer, Promoter, Auditor and Public view could not load campaigns. The temporary vault address returned `0x` for `campaignCount()`. The registrations API returned HTTP 503 because the Upstash settings were absent. The browser did not sign a permit or send a transaction.
