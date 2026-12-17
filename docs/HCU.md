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

## Gas dan HCU di BSC testnet

Pada 17 Desember 2026, 14 transaksi untuk deploy dan dua kampanye berhasil di chain 97. Tabel memakai `gasUsed` dari receipt. Kolom HCU dihitung dari event executor dalam receipt yang sama menggunakan `computeReceiptHCU` dan tabel biaya `@fhevm/hardhat-plugin-v3` 0.14.2. Alamat executor berasal dari `ZamaBscConfig` untuk chain 97. Seluruh 206 log executor berhasil didekode.

HCU global menjumlahkan biaya operasi. Kedalaman mengukur jalur dependensi handle termahal dalam satu transaksi. Hasil ini bergantung pada tarif plugin. RPC tidak melaporkan HCU secara langsung.

| Transaksi                           | Gas terukur | Log executor | HCU global | Kedalaman HCU | Tx hash                                                                                                                                                                 |
| ----------------------------------- | ----------: | -----------: | ---------: | ------------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy CommissionVault              |   2.194.331 |            0 |          0 |             0 | [0x24600415799d64344184fdb082249d611ed5e7bc2b5f7b4ee9ef02ce27c4423c](https://testnet.bscscan.com/tx/0x24600415799d64344184fdb082249d611ed5e7bc2b5f7b4ee9ef02ce27c4423c) |
| #1 createCampaign                   |     353.451 |            3 |         96 |            32 | [0xe08099a71f22bb6a9e57ceec2d75d8d6eb32f1d015b895b523fd70c59d14fa47](https://testnet.bscscan.com/tx/0xe08099a71f22bb6a9e57ceec2d75d8d6eb32f1d015b895b523fd70c59d14fa47) |
| #1 addPromoters                     |   1.023.533 |            8 |    300.128 |       150.000 | [0x086eb830fa1902ae64097440e138e42a7a69327017fce11c242d0cbf3b8823d8](https://testnet.bscscan.com/tx/0x086eb830fa1902ae64097440e138e42a7a69327017fce11c242d0cbf3b8823d8) |
| #1 USDCMock.mint                    |      52.575 |            0 |          0 |             0 | [0x500855ea90662685d10dd7dabb00eb0f743fdaa5a07df6dc5bb46ed210e6c5c1](https://testnet.bscscan.com/tx/0x500855ea90662685d10dd7dabb00eb0f743fdaa5a07df6dc5bb46ed210e6c5c1) |
| #1 USDCMock.approve                 |      46.892 |            0 |          0 |             0 | [0xecf4c4fa169032fb8b004e7f625ae0f016d372ea37c363192477ff767a154ad5](https://testnet.bscscan.com/tx/0xecf4c4fa169032fb8b004e7f625ae0f016d372ea37c363192477ff767a154ad5) |
| #1 shield                           |     374.961 |            8 |    586.096 |       531.032 | [0xfd86f93edaca87b8442648b9fe295125c51dd3656d27f7d6915d3d26a6b047d7](https://testnet.bscscan.com/tx/0xfd86f93edaca87b8442648b9fe295125c51dd3656d27f7d6915d3d26a6b047d7) |
| #1 confidentialTransferAndCall      |   1.082.263 |           20 |  1.713.160 |       738.000 | [0xaf0fc6689fd2329672d1fddb728630b27e82202caf8c3ed203d37736c19cf562](https://testnet.bscscan.com/tx/0xaf0fc6689fd2329672d1fddb728630b27e82202caf8c3ed203d37736c19cf562) |
| #1 recordBatch                      |     546.089 |            6 |    484.000 |       242.000 | [0x5bb64933d81b58a46979f25086e2cbab08fb33f294bc13de92c799d52c721e05](https://testnet.bscscan.com/tx/0x5bb64933d81b58a46979f25086e2cbab08fb33f294bc13de92c799d52c721e05) |
| #1 tBNB to promoter A for claim gas |      21.000 |            0 |          0 |             0 | [0x31d62e03a37a5f59684121229e5b9095b21d79592ce652274341b5f1ce5db954](https://testnet.bscscan.com/tx/0x31d62e03a37a5f59684121229e5b9095b21d79592ce652274341b5f1ce5db954) |
| #1 claim                            |     938.620 |           18 |  2.047.160 |     1.182.032 | [0x5d702475bd02694bf954af80a84869f5dfd2e0caf42224fe6cd1e1b538c57bc6](https://testnet.bscscan.com/tx/0x5d702475bd02694bf954af80a84869f5dfd2e0caf42224fe6cd1e1b538c57bc6) |
| #1 grantAuditor                     |     196.579 |            0 |          0 |             0 | [0xa193dfc18a58604d071883f4a9dadd9ac657df9bdc679d5b0c0d1a9b9d6d78db](https://testnet.bscscan.com/tx/0xa193dfc18a58604d071883f4a9dadd9ac657df9bdc679d5b0c0d1a9b9d6d78db) |
| #2 createCampaign                   |     336.351 |            3 |         96 |            32 | [0xa31c3215780c0ac4781c2f3cc441ed9895b9ebf7aea6ccc2d9453029ef56ff02](https://testnet.bscscan.com/tx/0xa31c3215780c0ac4781c2f3cc441ed9895b9ebf7aea6ccc2d9453029ef56ff02) |
| #2 addPromoters (20)                |   7.461.771 |           80 |  3.001.280 |       150.000 | [0xb07b5450a6b680a3b4767d895d3c4997f176c3d4961f6dc18377b67657633133](https://testnet.bscscan.com/tx/0xb07b5450a6b680a3b4767d895d3c4997f176c3d4961f6dc18377b67657633133) |
| #2 recordBatch (20)                 |   3.576.278 |           60 |  4.840.000 |       242.000 | [0xf763779433a1c4d1af057e77391dee44405c87196e444157e50bacc6a230856e](https://testnet.bscscan.com/tx/0xf763779433a1c4d1af057e77391dee44405c87196e444157e50bacc6a230856e) |

### Hasil

- `recordBatch` untuk 20 promotor memakai 20 operasi `FheMin` dan 20 `FheAdd`. HCU global 4.840.000, kedalaman 242.000. Semua hitungan diproses dalam satu transaksi. `MAX_PROMOTERS` tetap 20.
- `addPromoters` untuk 20 promotor juga membuat 40 nilai awal dengan `TrivialEncrypt`. Ini menambah 1.280 HCU pada estimasi 3.000.000.
- Pendanaan dan klaim menyertakan operasi token. Klaim mencapai kedalaman terbesar di sini, 1.182.032 HCU. Semua transaksi berada di bawah kedua batas pada BLUEPRINT.
- [Hasil dekripsi dan peran penandatangan](EVIDENCE.md) dicatat terpisah dari pengukuran biaya.

### Biaya tBNB

Harga gas efektif semua receipt di atas adalah 0,1 gwei. Deploy dan kampanye #1 menghabiskan **6.830.294 gas (0,0006830294 tBNB)**. Kampanye #2 menghabiskan **11.374.400 gas (0,00113744 tBNB)**. Totalnya **18.204.694 gas (0,0018204694 tBNB)**. Transfer 0,0001185824 tBNB ke A tercatat sebagai perpindahan dana antardompet proyek. Hanya biaya gasnya yang masuk ke total.

Simulasi awal memperkirakan 6.698.174 gas untuk deploy dan E2E serta 11.255.024 gas untuk uji 20 promotor. Setelah pengukuran, [pemeriksaan saldo](../scripts/testnet-gas.ts) memakai pembulatan ke atas dari receipt dan cadangan 25%. Anggaran dihitung ulang memakai harga gas RPC.

| Setelah deploy        | Gas terukur | Dasar anggaran | Anggaran dengan cadangan pada 0,1 gwei |
| --------------------- | ----------: | -------------: | -------------------------------------: |
| Organizer kampanye #1 |   3.697.343 |      3.700.000 |                         0,0004625 tBNB |
| Klaim A               |     938.620 |        940.000 |                         0,0001175 tBNB |
| Kampanye #2           |  11.374.400 |     11.500.000 |                         0,0014375 tBNB |

Tepat sebelum klaim, skrip meminta estimasi gas terbaru dan hanya mengirim kekurangan saldo A. Estimasi aktual dan harga gas bisa berubah setiap kali skrip dijalankan.
