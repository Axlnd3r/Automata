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

### Simulasi biaya pada 17 Desember 2026

RPC chain 97 menjalankan `eth_simulateV1` dengan bytecode produksi, cUSDCMock dan proof dari relayer Zama. Simulasi pertama menghitung biaya 11 transaksi utama, lalu 3 transaksi kampanye terpisah untuk 20 promotor. Gas EVM dan HCU mengukur pekerjaan yang berbeda. Semua angka di bawah berasal dari simulasi. [Catatan T3](EVIDENCE.md) memuat status transaksi aktual.

| Langkah                       |   Gas simulasi |
| ----------------------------- | -------------: |
| Deploy `CommissionVault`      |      2.194.331 |
| Transfer tBNB ke promotor A   |         21.000 |
| `createCampaign`              |        353.451 |
| `addPromoters` (2)            |        983.705 |
| `USDCMock.mint`               |         52.575 |
| `USDCMock.approve`            |         46.892 |
| `wrap`                        |        374.957 |
| `confidentialTransferAndCall` |      1.060.371 |
| `recordBatch` (2)             |        546.073 |
| `claim`                       |        868.240 |
| `grantAuditor`                |        196.579 |
| **Deploy dan E2E**            |  **6.698.174** |
| `createCampaign` kedua        |        296.547 |
| `addPromoters` (20)           |      7.382.179 |
| `recordBatch` (20)            |      3.576.298 |
| **Tambahan uji 20 promotor**  | **11.255.024** |

Pada 0,1 gwei per gas, biaya simulasi deploy dan E2E mencapai 0,0006698174 tBNB, atau 0,0017953198 tBNB jika ditambah kampanye 20 promotor. Nilai transfer antarwallet tetap berada di dompet proyek. Biaya aktual dapat berubah sesuai harga gas, isi proof dan kondisi kontrak.

`scripts/testnet-gas.ts` membulatkan kebutuhan setelah deploy ke atas dan menambahkan 25% untuk mengantisipasi variasi gas. Pada harga yang sama, pemeriksaan awal E2E membutuhkan maksimal 0,000565 tBNB untuk 3.650.000 gas organizer dan 870.000 gas klaim, termasuk cadangan tersebut. Uji 20 promotor memiliki anggaran terpisah 0,0014125 tBNB untuk 11.300.000 gas ditambah cadangan. Skrip menghitung ulang biaya klaim setelah batch dan hanya mengirim kekurangan saldo promotor A.
