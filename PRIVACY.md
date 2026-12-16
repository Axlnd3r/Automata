# Privacy model

Komisi Rahasia encrypts amounts. It does not hide who transacts with whom.

## What stays encrypted and who can decrypt it

| Data                                      | Onchain form                    | Who can decrypt                              |
| ----------------------------------------- | ------------------------------- | -------------------------------------------- |
| Commission rate per promoter              | `euint64` in CommissionVault    | Organizer, that promoter, full-scope auditor |
| Pending referrals per promoter            | `euint32` in CommissionVault    | Organizer, that promoter, full-scope auditor |
| Amount paid to each promoter              | `euint64` in CommissionVault    | Organizer, that promoter, full-scope auditor |
| Campaign budget, total funded, total paid | `euint64` in CommissionVault    | Organizer, auditor (aggregate or full scope) |
| cUSDCMock balances                        | `euint64` in the token contract | The balance owner                            |

Decryption goes through Zama's key management network. A user decrypts only values the contract has granted to them, after signing a permit.

## What is public

- Addresses of the organizer, verifier, auditor and every promoter.
- When each transaction happens and which function it calls.
- How many promoters a campaign has and the last batch epoch.
- Encrypted handles, which reveal nothing about the values.

## Known leaks and mitigations

| Leak                                                                    | Cause                                                        | Mitigation                                                                     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Promoter performance from transaction patterns                          | One transaction per signup naming one promoter               | Each batch carries an encrypted count for every promoter, zeros included       |
| A claim shows that a promoter expects a payout                          | The claim transaction comes from the promoter's address      | Promoters may delay claims; a payout round for all promoters is on the roadmap |
| Budget visible at wrap time                                             | Wrapping USDCMock into cUSDCMock is a public ERC-20 transfer | Wrap a larger round amount, then fund campaigns with encrypted transfers       |
| Amount visible at unwrap time                                           | Unwrapping needs a public decryption before finalization     | The app warns before unwrapping                                                |
| Totals of a campaign with very few promoters hint at individual amounts | Aggregates over few people                                   | Auditors get aggregate scope by default                                        |
| Wrong values without a revert                                           | FHE arithmetic wraps on overflow                             | Rates and counts are capped with `FHE.min` before use                          |

## Trust assumptions

- **Zama protocol.** Coprocessors compute correctly, and the key management network decrypts only for allowed addresses.
- **Verifier.** The verifier reports referral counts honestly. In this version the organizer is the verifier, counts per epoch are capped, and every batch is logged.
- **Organizer.** The organizer can decrypt every value in their own campaign by design. The contract has no owner, no pause, no upgrade path and no admin route to funds. Unspent budget returns to the organizer only after the claim deadline.
- **Access is permanent.** FHEVM access grants cannot be revoked. A replaced auditor keeps access to values shared before the change.
