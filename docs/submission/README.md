# Automata submission kit

For the **Zama · Confidential Onchain Finance** track of the [BNB Privacy Hackathon on HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).

## Project description

See [Why Automata?](JUDGES.md) for the short judging pitch, a wallet-free walkthrough and the proposed first 90 days after an award.

The [20-screen gallery](GALLERY.md) follows a private commission from campaign setup through public receipt checks. It includes desktop and mobile views and distinguishes the mock example from BSC testnet records.

Automata pays event promoters for verified signups on BNB Smart Chain. Public transfers can reveal individual earnings and negotiated rates. With Zama FHEVM, the vault computes a commission and checks a shared budget while both stay encrypted. Each promoter can reveal their own results. The organizer can grant an auditor access to campaign totals.

Our [BSC testnet run](../EVIDENCE.md#campaign-4) used three promoters and five mock registrations. One encrypted batch included every promoter, even the one with zero referrals. A claimed 6 cUSDCMock. The aggregate auditor checked 20 funded, 6 paid and 14 remaining. When B tried to decrypt A’s rate, the network refused.

[The privacy model](../../PRIVACY.md) explains who can decrypt each value. Addresses, timing and promoter counts remain public. Shielding exposes the amount wrapped. A verifier must report the counts honestly. Before mainnet, we need a supported token, a security review and a reliable source of signup attestations.

## Local materials

| Material               | Location                                                                                   | Notes                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Visual guide           | `reports/terminal-ui/Automata-visual-guide.pdf`                                            | Select **How it works**, then **Print guide** on the guided build to reproduce the illustrated example.                                   |
| Judge brief            | `reports/terminal-ui/Automata-brief.pdf`                                                   | One page with the public inspector, claim receipt, code and proposed pilot. The speaking notes are in [JUDGES.md](JUDGES.md).             |
| English video          | `reports/T10/Automata.mp4`                                                                 | 3 minutes, 1920 × 1080, 24 fps, synthetic English narration and burned-in captions                                                        |
| Narration and captions | [Pitch](PITCH.md) · [SRT](Automata.en.srt)                                                 | The video uses edited Chrome captures and explanatory graphics.                                                                           |
| X thread               | [Seven posts](X-THREAD.md)                                                                 | Draft only                                                                                                                                |
| Track archive          | `reports/T10/HackQuest-Zama-2026-12-17.pdf`                                                | Two pages from Prizes & Judging, reformatted for print. Keep the archive local.                                                           |
| Technical evidence     | [Receipts](../EVIDENCE.md) · [Gas and HCU](../HCU.md) · [Verifier regression](VERIFIER.md) | The [20-promoter run](https://testnet.bscscan.com/tx/0xf763779433a1c4d1af057e77391dee44405c87196e444157e50bacc6a230856e) was campaign #2. |

Files under `reports/` stay outside Git. `reports/T10/Automata-source.zip` contains the editable video, captures and narration track. The opening graphic shows the [public 25 USDCMock transfer to the wrapper](https://testnet.bscscan.com/tx/0x79a5bc56db2aefb562441e36741e2978435f9441c7d2818a57d65c89068be1d2). The commission example explains what an observer could infer from a public payout. The actual [campaign #4 claim](https://testnet.bscscan.com/tx/0x0ba4c155cfcc960968fd681187a586205806f51a2f9e84d4954aaa95b8e68a51) used confidential tokens.

## Publication checklist

The app went live on 31 December 2026. The other entries reflect the 17 December 2026 review. The submission has not been sent.

| Required link                                       | Signed-out check                                                                                                           | Before submission                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Codebase](https://github.com/Axlnd3r/Automata)     | The repository returned HTTP 200 in the initial review.                                                                    | Confirm the latest revision, screenshot gallery, vault address and evidence links in a fresh signed-out session. |
| [App website](https://automata-one-blue.vercel.app) | Signed-out Chrome loaded the home page and campaigns 4 and 5. The registration list returned HTTP 401 without a signature. | Check a fresh mock signup with an active referral window before submission.                                      |
| X post                                              | Unpublished.                                                                                                               | Open the first post and confirm the replies are readable while signed out.                                       |
| Video pitch                                         | The local MP4 played to 03:00 in Chrome. No public URL.                                                                    | Open the hosted video without signing in. Check playback through 03:00, sound and captions.                      |

The [project schedule](../TASKS.md) targets **15 January 2027 at 23:59 WIB**. The track lists **15 January 2027 at 23:59 UTC**, seven hours later. Use the earlier project target. Once all four final URLs pass a signed-out check, submit through HackQuest and retain its confirmation.
