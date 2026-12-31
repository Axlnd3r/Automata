# Privacy model

Automata encrypts amounts. It does not hide who transacts with whom.

## What stays encrypted and who can decrypt it

| Data                                      | Onchain form                    | Who can decrypt                              |
| ----------------------------------------- | ------------------------------- | -------------------------------------------- |
| Commission rate per promoter              | `euint64` in CommissionVault    | Organizer, that promoter, full-scope auditor |
| Pending referrals per promoter            | `euint32` in CommissionVault    | Organizer, that promoter, full-scope auditor |
| Amount paid to each promoter              | `euint64` in CommissionVault    | Organizer, that promoter, full-scope auditor |
| Campaign budget, total funded, total paid | `euint64` in CommissionVault    | Organizer, auditor (aggregate or full scope) |
| cUSDCMock balances                        | `euint64` in the token contract | The balance owner                            |

Decryption goes through Zama's key management network. A user decrypts only values the contract has granted to them, after signing a permit. The app scopes permits to the vault and the token and keeps them valid for one day. Changing the account, wallet connector, network or campaign, disconnecting, or leaving a cached route clears revealed values and claim results from the view. Selecting a different field or receiving a replacement handle resets that field. Returning requires a fresh click.

Each Reveal uses a separate in-memory query cache. The app clears it when the view closes. It filters writes to the Zama SDK 3.9.2 decrypt cache in IndexedDB while retaining the SDK's credential storage. Older cached amounts are ignored. This does not guarantee erasure of previously stored browser data or JavaScript memory. Changing wallets stops pending claim preparation. A wallet prompt already opened or a transaction already sent can still complete.

The public view in the app lets anyone pick an encrypted value and an address and ask the Zama ACL contract whether that address may decrypt it. With a wallet connected, they can also try to decrypt it and see the network refuse.

## What is public

- Addresses of the organizer, verifier, auditor and every promoter.
- When each transaction happens and which function it calls.
- How many promoters a campaign has and the last batch epoch.
- Which promoter claimed and when (the claim is sent from the promoter's address).
- Encrypted handles, which reveal nothing about the values.

The off-chain mock registrations (display name, referring promoter, time, status) are stored in Redis and returned only to the campaign verifier after a signed request.

Each verifier signature names the chain, vault, campaign, action and a one-time nonce. Changes also bind the request details. The verifier tab closes the list on HTTP 401 or 403. Changing account, connector, chain or campaign, disconnecting, or leaving a cached route requires a new signature to view the list again. The app clears that session's query and mutation cache, including the referral counts passed to encryption. A wallet prompt or request already submitted may still complete. Check the reserved epoch and receipt before retrying.

The app requests its API from the same origin and rejects redirects. API responses carry `Cache-Control: no-store`. Pages disallow framing and omit the referrer. These controls do not erase prior copies or prevent a verifier from keeping data they already received.

## Known leaks and mitigations

| Leak                                                                    | Cause                                                        | Mitigation                                                                                                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Promoter performance from transaction patterns                          | One transaction per signup naming one promoter               | Each batch carries an encrypted count for every promoter, zeros included                                                                                                 |
| A claim shows that a promoter expects a payout                          | The claim transaction comes from the promoter's address      | A claim looks the same whether it paid in full or paid zero. Promoters may delay claims. A payout round for all promoters at once is planned (PRD F12) and not built yet |
| Budget visible at wrap time                                             | Wrapping USDCMock into cUSDCMock is a public ERC-20 transfer | The Funding tab says so, and warns when a funding amount equals an amount minted or shielded publicly in the same session                                                |
| Amount visible at unwrap time                                           | Unwrapping needs a public decryption before finalization     | The app does not offer unwrapping; unwrapping with other tools reveals the amount                                                                                        |
| Totals of a campaign with very few promoters hint at individual amounts | Aggregates over few people                                   | Auditors get aggregate scope by default, and the public view flags campaigns with one or two promoters                                                                   |
| Wrong values without a revert                                           | FHE arithmetic wraps on overflow                             | Rates and counts are capped with `FHE.min` before use                                                                                                                    |

## Trust assumptions

- **Zama protocol.** Coprocessors compute correctly, and the key management network decrypts only for allowed addresses.
- **Verifier.** The verifier reports referral counts honestly. The organizer is the default verifier. Each count is capped at 500. The app reserves up to 1,000 verified registrations for one epoch and checks the mined calldata before finalizing them. A direct contract call can bypass the app. The vault cannot check registration IDs or their relationship to the encrypted vector.
- **Organizer.** The organizer can decrypt every value in their own campaign by design. The contract has no owner, no pause, no upgrade path and no admin route to funds. Unspent budget returns to the organizer only after the claim deadline.
- **Access is permanent.** FHEVM access grants cannot be revoked. A replaced auditor keeps access to values shared before the change.
- **App server.** The server holds mock registrations, public activity, a pending selection of IDs with its epoch and call digests, and completed receipt references. The browser can retain the public transaction hash for recovery. No private key or decrypted vault data is sent to Redis. A lost Redis database can invalidate the app's deduplication history.
