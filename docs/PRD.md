# PRD: Komisi Rahasia

Versi 1 · 16 Desember 2026

## 1. Ringkasan

Komisi Rahasia adalah vault komisi promotor di BNB Smart Chain testnet. Penyelenggara event membayar promotor per pendaftar terverifikasi dalam stablecoin. Tarif, jumlah referral, anggaran, dan payout tersimpan terenkripsi dan dihitung dengan FHE dari Zama. Hanya pihak yang berhak yang bisa membuka nilainya.

| Item            | Keputusan                                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Track           | Zama, "Confidential Onchain Finance", BNB Privacy Hackathon di HackQuest                                                           |
| Hadiah          | 10.000 cUSDT untuk hingga 5 pemenang (usulan 3.500 / 2.500 / 2.000 / 1.000 / 1.000)                                                |
| Jaringan        | BSC testnet, chain ID 97                                                                                                           |
| Token           | cUSDCMock (ERC-7984) di `0xbD875FBC6048461f703691793049Da082CeF9e78`                                                               |
| Tenggat resmi   | 15 Jan 2027 23:59 UTC, yaitu Sabtu 16 Jan 2027 06:59 WIB                                                                           |
| Tenggat pribadi | Jumat 15 Jan 2027 23:59 WIB                                                                                                        |
| Prior work      | Humi: vault BNB Chain yang membayar promotor per pendaftar terverifikasi. Semua komponen privasi dibangun selama window hackathon. |

Pitch untuk juri: "Pay promoters per verified signup in stablecoins. Rates, earnings and payouts stay encrypted onchain, computed with FHE, and only the right people can decrypt."

## 2. Masalah

Di BSC, setiap payout stablecoin terbaca oleh siapa pun. Penyelenggara yang membayar promotor per hasil membocorkan tarif tiap promotor, performa tiap promotor, dan total anggaran pemasaran. Promotor membocorkan pendapatannya. Alternatif yang ada belum menjawab masalah ini:

| Alternatif                             | Kekurangan                                                |
| -------------------------------------- | --------------------------------------------------------- |
| Transfer bank manual                   | Lambat, tidak otomatis per pendaftar, mahal lintas negara |
| Payout on-chain publik (Humi hari ini) | Semua tarif dan pendapatan terbaca di explorer            |
| Privacy Pools v2 di BNB                | Tanpa viewing key untuk auditor, tanpa perhitungan komisi |
| Stealth address (Fluidkey)             | Nominal tetap terlihat                                    |

## 3. Pengguna dan peran

| Peran                     | Kebutuhan                                                             | Yang boleh dibuka                                                 |
| ------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Penyelenggara (organizer) | Membayar per pendaftar terverifikasi tanpa membuka tarif dan anggaran | Semua nilai di kampanyenya                                        |
| Promotor                  | Dibayar otomatis tanpa pendapatannya dipamerkan                       | Tarif, referral, dan komisinya sendiri                            |
| Auditor                   | Memastikan dana terpakai sesuai anggaran                              | Total; rincian per promotor hanya dengan cakupan penuh            |
| Verifier                  | Mencatat referral terverifikasi per epoch                             | Hanya angka yang ia kirim. Di MVP, verifier adalah penyelenggara. |
| Publik                    | Tidak ada                                                             | Alamat, waktu, jumlah promotor, handle terenkripsi                |

## 4. Scope

### P0: wajib untuk submission

| ID  | Kebutuhan                                                                      | Kriteria terima                                                                                                              |
| --- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| F1  | Penyelenggara membuat kampanye: verifier, tenggat referral, tenggat klaim      | Kampanye punya ID; event tanpa nilai sensitif; tenggat tidak valid ditolak                                                   |
| F2  | Penyelenggara menambah promotor dengan tarif yang dienkripsi di browser        | Tarif tersimpan sebagai `euint64`; hanya penyelenggara, promotor ybs, dan auditor penuh yang bisa membukanya                 |
| F3  | Penyelenggara mendanai kampanye dengan transfer cUSDCMock terenkripsi          | Anggaran bertambah sebesar jumlah yang benar-benar berpindah                                                                 |
| F4  | Verifier mencatat referral per epoch untuk SEMUA promotor dalam satu transaksi | Nol terenkripsi untuk yang tidak dapat; epoch naik ketat                                                                     |
| F5  | Promotor membuka tarif, referral, dan komisinya                                | Angka tampil setelah tanda tangan; promotor lain gagal membukanya                                                            |
| F6  | Promotor mengklaim komisi                                                      | Kontrak menghitung tarif × referral; bayar penuh jika anggaran cukup, nol jika tidak; hak promotor tetap utuh saat bayar nol |
| F7  | Penyelenggara memberi akses auditor, cakupan agregat atau penuh                | Auditor agregat membuka total; auditor penuh juga membuka rincian                                                            |
| F8  | Web app tiga peran plus panel Tampilan publik                                  | Juri menjalankan alur tanpa instalasi selain dompet                                                                          |
| F9  | Tes kontrak dan skrip deploy                                                   | Tes lulus di mock; alamat dan tx hash di `EVIDENCE.md`                                                                       |

### P1: hanya setelah P0 stabil

| ID  | Kebutuhan                                                 | Kriteria terima                                            |
| --- | --------------------------------------------------------- | ---------------------------------------------------------- |
| F10 | Penyelenggara menarik sisa anggaran setelah tenggat klaim | Ditolak sebelum tenggat; hanya sekali                      |
| F11 | Halaman pendaftaran event tiruan dengan link referral     | Pendaftaran berlabel Mock; tanpa data pribadi asli         |
| F12 | Ronde payout serentak oleh penyelenggara                  | Semua promotor dibayar dalam satu ronde, termasuk yang nol |
| F13 | Ekspor laporan audit                                      | Ringkasan dengan tx hash, tanpa nilai di luar izin auditor |

### P2: roadmap setelah hackathon

| ID  | Kebutuhan                                                                    |
| --- | ---------------------------------------------------------------------------- |
| F14 | Tarif bertingkat, bonus setelah N referral, dihitung terenkripsi             |
| F15 | Integrasi Humi sungguhan dan attestation bertanda tangan dari platform tiket |
| F16 | Multi-token dan wrapper ERC-7984 resmi di jaringan produksi                  |

### Non-tujuan

- Menyembunyikan alamat pengirim dan penerima. FHE menyembunyikan nominal, bukan graf transaksi.
- Deployment di BSC mainnet. Kontrak host Zama sudah terdaftar di BSC mainnet, tetapi registry Zama belum mencatat wrapper ERC-7984 di sana dan SDK 3.9.2 belum punya preset BSC mainnet.
- Off-ramp fiat dan integrasi Humi sungguhan.
- Multi-token, bonus bertingkat, dan banyak event per kampanye.
- Layanan verifier headless atau server yang memegang private key.

## 5. User stories

**US-1. Membuat kampanye.** Sebagai penyelenggara, saya membuat kampanye dengan verifier dan dua tenggat. Diterima jika kampanye muncul di dasbor dengan ID, dan tenggat referral di masa lalu atau tenggat klaim sebelum tenggat referral ditolak dengan pesan yang jelas.

**US-2. Menambah promotor.** Sebagai penyelenggara, saya memasukkan alamat dan tarif per pendaftar untuk tiap promotor. Diterima jika tarif dienkripsi di browser sebelum dikirim, explorer hanya menampilkan handle, dan saya bisa membuka tarif itu kembali.

**US-3. Mendanai.** Sebagai penyelenggara, saya mendanai kampanye dari saldo cUSDCMock. Diterima jika anggaran yang saya buka sama dengan jumlah yang benar-benar berpindah, dan UI menjelaskan bahwa wrap USDCMock ke cUSDCMock terlihat publik.

**US-4. Mendaftar lewat referral (mock).** Sebagai pendaftar, saya membuka link referral dan mengisi nama tampilan. Diterima jika pendaftaran tercatat sebagai `pending` dengan label Mock, tanpa email.

**US-5. Mengirim batch.** Sebagai verifier, saya memverifikasi pendaftaran lalu mengirim satu batch. Diterima jika satu transaksi menyentuh semua promotor, pendaftaran berstatus `batched` dengan nomor epoch, dan batch yang sama tidak bisa dikirim dua kali.

**US-6. Melihat komisi.** Sebagai promotor, saya menekan "Reveal" untuk melihat tarif, referral tertunda, dan total dibayar. Diterima jika nilai tampil setelah tanda tangan permit, dan promotor lain tidak bisa membukanya.

**US-7. Mengklaim.** Sebagai promotor, saya menekan "Claim". Diterima jika saldo cUSDCMock saya bertambah sebesar tarif × referral saat anggaran cukup, dan jika tidak cukup, saldo tidak berubah, referral tetap tertunda, dan UI menjelaskan alasannya.

**US-8. Memberi akses auditor.** Sebagai penyelenggara, saya memberi akses auditor dengan cakupan agregat atau penuh. Diterima jika UI memperingatkan bahwa akses tidak bisa dicabut untuk nilai yang sudah dibagikan.

**US-9. Mengaudit.** Sebagai auditor, saya membuka total dana, total dibayar, dan sisa anggaran. Diterima jika rincian per promotor hanya terbuka di cakupan penuh.

**US-10. Tampilan publik.** Sebagai juri, saya membuka panel Tampilan publik. Diterima jika panel menampilkan persis yang terlihat di BscScan: alamat, waktu, dan handle, tanpa nominal.

**US-11. Menarik sisa (P1).** Sebagai penyelenggara, saya menarik sisa anggaran setelah tenggat klaim. Diterima jika penarikan sebelum tenggat ditolak dan penarikan kedua ditolak.

## 6. Model privasi

FHE menyembunyikan nominal. FHE tidak menyembunyikan siapa bertransaksi dengan siapa.

| Data                                  | Bentuk on-chain            | Yang bisa membuka                          |
| ------------------------------------- | -------------------------- | ------------------------------------------ |
| Tarif per promotor                    | `euint64`                  | Penyelenggara, promotor ybs, auditor penuh |
| Referral tertunda per promotor        | `euint32`                  | Penyelenggara, promotor ybs, auditor penuh |
| Total dibayar per promotor            | `euint64`                  | Penyelenggara, promotor ybs, auditor penuh |
| Anggaran, total masuk, total dibayar  | `euint64`                  | Penyelenggara, auditor                     |
| Saldo cUSDCMock                       | `euint64` di kontrak token | Pemilik saldo                              |
| Alamat, waktu, jumlah promotor        | Publik                     | Semua orang                                |
| Pendaftar dan pemetaannya ke promotor | Off-chain, Redis           | Penyelenggara sebagai verifier             |

Kebocoran yang diketahui: wrap dan unwrap memperlihatkan jumlah; transaksi klaim memperlihatkan siapa yang mengklaim; alamat promotor publik; total kampanye dengan sedikit promotor bisa mengisyaratkan nilai per orang. Asumsi kepercayaan: dekripsi Zama butuh ambang node KMS, verifier dipercaya mencatat referral dengan jujur, dan penyelenggara melihat semua nilai kampanyenya.

## 7. Aturan bisnis

- Tarif dalam unit dasar cUSDCMock, maksimal 100 token per referral.
- Referral per promotor per epoch maksimal 500.
- Promotor per kampanye maksimal 20.
- Klaim membayar penuh atau nol, tidak pernah sebagian.
- Dana masuk hanya dari penyelenggara kampanye itu.
- Batch hanya dari verifier kampanye itu, dengan epoch yang naik ketat.
- Tenggat referral harus sebelum tenggat klaim. Penarikan sisa hanya setelah tenggat klaim.

## 8. Metrik keberhasilan

| Metrik                    | Target                                          |
| ------------------------- | ----------------------------------------------- |
| Alur penuh di BSC testnet | Semua langkah P0 punya tx hash di `EVIDENCE.md` |
| Waktu setup kampanye      | Di bawah 5 menit, diuji 3 admin komunitas       |
| Latensi buka nilai        | Diukur dan dilaporkan                           |
| Tes kontrak               | Semua kasus di BLUEPRINT bagian 5 lulus         |
| Hasil hackathon           | Lima besar track Zama                           |

## 9. Kendala dari aturan track

- Wajib: deployment yang berjalan di BSC testnet dan demo web live.
- Wajib: kode kontrak dan frontend dengan dokumentasi jelas, video pitch 3 menit, thread atau artikel X.
- Wajib: penjelasan apa yang terenkripsi dan siapa yang bisa mendekripsi.
- Empat link global HackQuest: codebase, website aplikasi, post X, video pitch.
- Kriteria juri: use case, confidentiality design, functionality on BSC testnet, UX, mainnet readiness.

## 10. Pertanyaan terbuka

- Cara mendapat USDCMock di BSC testnet: fungsi mint, faucet, atau dari tim Zama.
- Pembagian hadiah final dan chain pembayaran cUSDT.
- Latensi user decryption di BSC testnet.
- Apakah satu proyek boleh ikut lebih dari satu track.
