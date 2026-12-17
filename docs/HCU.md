# HCU dan gas

Batas per transaksi menurut [BLUEPRINT §4.7](BLUEPRINT.md#47-anggaran-hcu) adalah 20.000.000 HCU global dan 5.000.000 HCU kedalaman. Angka HCU berikut memakai tarif devnet untuk operasi utama vault. Biaya internal token belum masuk dalam hitungan.

| Fungsi                        | Kondisi            | Perhitungan                                                       | Perkiraan HCU global |
| ----------------------------- | ------------------ | ----------------------------------------------------------------- | -------------------: |
| `addPromoters`                | 2 promotor         | 2 × 150.000                                                       |              300.000 |
| `addPromoters`                | 20 promotor        | 20 × 150.000                                                      |            3.000.000 |
| `recordBatch`                 | 2 promotor         | 2 × (117.000 + 125.000)                                           |              484.000 |
| `recordBatch`                 | 20 promotor        | 20 × (117.000 + 125.000)                                          |            4.840.000 |
| `confidentialTransferAndCall` | Callback pendanaan | 2 × 162.000                                                       |              324.000 |
| `claim`                       | 1 promotor         | 596.000 + 149.000 + 55.000 + 120.000 + 55.000 + 162.000 + 324.000 |            1.461.000 |

## Gas di BSC testnet

Pada [blok 148952718](https://testnet.bscscan.com/block/148952718), `eth_estimateGas` untuk deploy `CommissionVault` dengan parameter cUSDCMock menghasilkan **2.212.914 gas**. Simulasi memakai solc 0.8.27, target Cancun dan optimizer 200 runs.

Belum ada receipt untuk mengukur `gasUsed`. [Catatan T3](EVIDENCE.md) menjelaskan status deploy. Pengukuran untuk 2 promotor berasal dari `scripts/e2e-testnet.ts` dan untuk 20 promotor dari `scripts/hcu-testnet.ts`. Gas EVM dan HCU mengukur pekerjaan yang berbeda.
