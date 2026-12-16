# Evidence

Network: BSC testnet (chain ID 97). Explorer: https://testnet.bscscan.com

## Contracts

| Contract                   | Address                                    | Deploy tx        |
| -------------------------- | ------------------------------------------ | ---------------- |
| CommissionVault            |                                            |                  |
| cUSDCMock (ERC-7984, Zama) | 0xbD875FBC6048461f703691793049Da082CeF9e78 | deployed by Zama |

## End-to-end run

Fill one row per step from `scripts/e2e-testnet.ts`. Use only transactions sent by this project's wallets.

| Step | Function                              | Tx hash | Gas used | Decrypted result (who decrypted)     |
| ---- | ------------------------------------- | ------- | -------- | ------------------------------------ |
| 1    | createCampaign                        |         |          |                                      |
| 2    | addPromoters                          |         |          |                                      |
| 3    | shield (if needed)                    |         |          |                                      |
| 4    | confidentialTransferAndCall (funding) |         |          | budget = ... (organizer)             |
| 5    | recordBatch, epoch 1                  |         |          | pending A = ... (promoter A)         |
| 6    | claim by promoter A                   |         |          | paidTo A = ... (promoter A)          |
| 7    | grantAuditor                          |         |          | totals = ... (auditor)               |
| 8    | decryption check                      | n/a     | n/a      | promoter B fails to decrypt A's rate |
