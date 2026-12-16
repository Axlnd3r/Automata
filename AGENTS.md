# AGENTS.md: aturan kerja untuk agen coding

Berlaku untuk Cursor, Claude Code, Windsurf, Codex, Copilot, dan tools lain. Baca file ini sampai habis sebelum menulis kode.

## 0. Proyek dalam satu paragraf

Komisi Rahasia adalah vault komisi promotor di BNB Smart Chain testnet (chain ID 97) untuk track Zama di BNB Privacy Hackathon. Penyelenggara event membayar promotor per pendaftar terverifikasi dalam cUSDCMock, token ERC-7984. Tarif, jumlah referral, anggaran, dan payout tersimpan terenkripsi dan dihitung dengan FHE (Zama FHEVM). Alamat, waktu transaksi, dan jumlah promotor tetap publik. Tenggat submission: 15 Januari 2027, 23:59 UTC.

## 1. Sumber kebenaran

Urutan prioritas jika ada konflik:

1. **Source paket yang terpasang** di `node_modules` beserta tipe TypeScript-nya. Ini mengalahkan ingatanmu, tutorial, dan contoh di internet.
2. **`docs/BLUEPRINT.md`** untuk semua keputusan teknis: versi, alamat, signature, ACL, dan tes.
3. **`docs/PRD.md`** untuk scope dan perilaku. Fitur di luar PRD tidak dibangun.
4. **`docs/TASKS.md`** untuk urutan kerja.
5. **`docs/DECISIONS.md`** untuk mencatat setiap penyimpangan dari BLUEPRINT beserta alasannya.

Jika source paket berbeda dari BLUEPRINT, ikuti source paket, catat perbedaannya di `docs/DECISIONS.md`, dan sebutkan di laporan task.

## 2. Pengetahuan Zama wajib dimuat

Pasang Zama Skills (repo `zama-ai/skills`) sebelum menyentuh kode FHE. Caranya ada di T0. Untuk kontrak, muat `zama-protocol` lalu `zama-solidity`. Untuk frontend dan skrip, muat `zama-protocol` lalu `zama-typescript`. Skill ini lebih baru daripada data latihanmu.

## 3. Alur kerja per task

1. Baca task di `docs/TASKS.md`: tujuan, file yang boleh diubah, dan kriteria terima.
2. Tulis rencana maksimal 10 baris: file yang dibuat atau diubah, dan perintah verifikasi yang akan dijalankan.
3. Kerjakan di cabang `task/<ID>-<nama-singkat>` dengan commit kecil.
4. Jalankan semua perintah verifikasi task. Tempel output nyata yang diringkas: jumlah tes lulus dan gagal, error, alamat, tx hash.
5. Tutup dengan laporan sesuai bagian 11.
6. Jangan memulai task berikutnya sebelum diminta.

Jika sebuah langkah butuh informasi yang tidak ada di dokumen maupun di source paket, berhenti dan tanyakan. Jangan menebak.

## 4. Anti-slop: hal yang dilarang

**Kebenaran**

- Mengarang API, nama fungsi, parameter, alamat kontrak, versi paket, biaya HCU, atau hasil tes.
- Mengklaim "tes lulus", "sudah dideploy", atau "berjalan" tanpa output perintah yang membuktikannya.
- Menyalin pola versi lama: `TFHE.`, `fhevm/lib/TFHE.sol`, `SepoliaConfig`, `ZamaEthereumConfig` (tidak mendukung chain 97), `@zama-fhe/relayer-sdk`, `createInstance()`, `GatewayCaller`, `Gateway.requestDecryption`, atau halaman docs di bawah `/v0.11/` dan `/v0.12/`.

**Kode**

- Placeholder: `TODO`, `FIXME`, `// implement later`, fungsi kosong, `throw new Error("not implemented")`.
- Data palsu di jalur produksi. Data tiruan hanya boleh ada di tes atau di halaman berlabel "Mock".
- Abstraksi spekulatif: factory, manager, service layer, base class, generic utils, hook pembungkus satu baris, atau folder `helpers/` serba ada.
- Dependensi baru di luar BLUEPRINT bagian 2 tanpa entri di `docs/DECISIONS.md`.
- `any`, `as unknown as`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, atau `solhint-disable` tanpa alasan satu baris di sebelahnya.
- `catch` kosong atau error yang ditelan. Setiap error menjelaskan apa yang gagal dan apa yang bisa dilakukan pengguna.
- `console.log` yang tertinggal di kode yang di-commit.
- Komentar yang mengulang isi kode. Komentar hanya untuk alasan, asumsi, batas, atau keputusan keamanan.
- Mengubah, memformat ulang, atau mengganti nama file di luar scope task.
- Menghapus, melemahkan, atau men-skip tes agar lulus. Tes yang gagal adalah informasi, bukan hambatan.
- Menjalankan perintah merusak (`rm -rf`, `git push --force`, reset riwayat) tanpa izin pemilik.

**UI dan teks**

- Lorem ipsum, emoji dekoratif, gradien ungu-biru, glassmorphism, ilustrasi stok, dan animasi yang tidak membawa informasi.
- Copy hiperbola: "revolutionary", "seamless", "unlock", "next-gen", "game-changing", "empower".
- Klaim yang tidak bisa dibuktikan: "fully private", "untraceable", "anonymous", "audited", "production-ready", "bank-grade security". Pakai klaim yang tepat, misalnya "Amounts are encrypted. Addresses and timing are public."

## 5. Wajib di semua kode

- Nama konsisten dengan BLUEPRINT: `CommissionVault`, campaign, promoter, verifier, auditor, rate, referrals, budget, funded, paid.
- Fungsi kecil dengan satu tanggung jawab. File di bawah 300 baris, kecuali kontrak utama.
- Setiap perilaku punya tes. Setiap bug yang ditemukan diberi tes regresi lebih dulu, baru diperbaiki.
- Bahasa: kode, komentar, pesan commit, README, PRIVACY.md, dan teks UI dalam bahasa Inggris. Dokumen di `docs/` boleh berbahasa Indonesia.
- Pesan commit memakai Conventional Commits, misalnya `feat(contracts): add claim` atau `test(contracts): cover zero-transfer claim`.

## 6. Aturan Solidity dan FHEVM

Diverifikasi terhadap source paket pada 16 Desember 2026.

**Versi**

- Solidity `0.8.27`, evmVersion `cancun`, optimizer aktif (200 runs) di profil production.
- `@fhevm/solidity@0.14.9`. Ini tag `next`. Tag `latest` (0.13.4) belum punya `ZamaBscConfig`.
- `@openzeppelin/confidential-contracts@0.5.3` dengan override `@fhevm/solidity` sesuai BLUEPRINT bagian 2. Jangan memakai `--legacy-peer-deps`.
- Hardhat 3 dengan `@fhevm/hardhat-plugin-v3`.

**Konfigurasi jaringan**

- Setiap kontrak yang memanggil `FHE` mewarisi `ZamaBscConfig` dari `@fhevm/solidity/config/ZamaConfig.sol`. Config ini mendukung chain 56, 97, dan 31337.
- Jangan menulis alamat ACL, executor, atau KMS di kode.

**Input terenkripsi**

- `FHE.fromExternal(input, proof)` hanya bekerja di kontrak yang menjadi tujuan enkripsi. Tarif dan vektor referral dienkripsi untuk alamat vault. Jumlah pendanaan dienkripsi untuk alamat token cUSDCMock.
- Jangan pernah meneruskan input dan proof ke kontrak lain. Teruskan handle setelah `FHE.allowTransient(handle, kontrakTujuan)`.
- Nilai plaintext yang masuk ke `FHE.asEuint64(...)` bersifat publik. Nilai rahasia selalu datang dari klien dalam bentuk terenkripsi.

**ACL**

- Setiap operasi FHE menghasilkan handle baru tanpa izin persisten. Setelah setiap pembaruan state, panggil `FHE.allowThis(h)` lalu `FHE.allow(h, pihak)` untuk setiap pihak yang berhak menurut matriks ACL di BLUEPRINT bagian 4.6.
- Sebelum mengoper handle ke kontrak lain, panggil `FHE.allowTransient(h, kontrak)`.
- Fungsi yang menerima handle `euint*` dari luar memeriksa `FHE.isSenderAllowed(h)`.

**Kontrol alur**

- `if`, `require`, dan `revert` tidak boleh bergantung pada nilai terenkripsi. Hitung kedua hasil, lalu pilih dengan `FHE.select`.
- Revert hanya untuk kondisi plaintext: pemanggil, tenggat, panjang array, epoch.

**Token ERC-7984**

- Kreditkan jumlah yang dikembalikan transfer, bukan jumlah yang diminta. Transfer dengan saldo kurang memindahkan nol terenkripsi tanpa revert.
- Callback `onConfidentialTransferReceived` memeriksa `msg.sender == address(TOKEN)`, lalu mengembalikan `ebool` yang sudah di-`allowTransient` ke token.
- Fungsi yang memanggil token memakai `nonReentrant`.

**Aritmetika dan biaya**

- Aritmetika FHE membungkus saat overflow tanpa revert. Batasi input dengan `FHE.min` sebelum dipakai (`MAX_RATE`, `MAX_REFERRALS_PER_EPOCH`).
- Pakai tipe terkecil yang cukup: referral `euint32`, uang `euint64` dalam unit dasar token.
- Batas HCU per transaksi: 20.000.000 global dan 5.000.000 kedalaman. Fungsi yang loop atas promotor dibatasi `MAX_PROMOTERS = 20`.

**Keamanan umum**

- Tidak ada `owner`, `pause`, proxy, `selfdestruct`, atau fungsi upgrade. Tidak ada jalur admin ke dana.
- Event tidak membawa nilai sensitif, hanya ID, epoch, dan alamat.
- Custom error, bukan string revert. NatSpec singkat pada fungsi publik.
- Checks-effects-interactions bila mungkin. Jika efek bergantung pada hasil panggilan token, pakai `nonReentrant`.

## 7. Aturan tes kontrak

- Framework: `node:test` dan `viem` lewat Hardhat 3, mengikuti `test/FHECounter.ts` dari template.
- Helper: `fhevm.helpers.encryptUint32` dan `encryptUint64` untuk satu nilai, `fhevm.client.encryptValues` untuk banyak nilai dengan satu proof, `fhevm.helpers.decryptUint32` dan `decryptUint64` untuk dekripsi berizin, `fhevm.cleartextDb` hanya untuk mengecek invariant.
- Tes wajib mencakup jalur yang mudah terlewat di mock: transfer yang memindahkan nol, akses handle tersimpan di transaksi berikutnya, pihak tanpa izin gagal mendekripsi, dan semua revert plaintext.
- Mock menghitung dalam cleartext. Lulus tes mock tidak membuktikan perilaku di BSC testnet. E2E di testnet adalah task tersendiri.

## 8. Aturan frontend

- Next.js App Router, TypeScript `strict`, Tailwind, wagmi, viem, `@tanstack/react-query`, serta `@zama-fhe/react-sdk` dan `@zama-fhe/sdk` versi 3.9.2.
- Mulai dari contoh resmi `react-wagmi` di repo `zama-ai/sdk` pada tag `v3.9.2`. Cek setiap signature hook di `node_modules/@zama-fhe/react-sdk/dist`.
- Pakai preset chain `bscTestnet` dari `@zama-fhe/sdk/chains`. Jangan menyalin alamat protokol ke kode.
- Jangan mengimpor `@fhevm/sdk` atau `@zama-fhe/relayer-sdk` di kode aplikasi.
- Enkripsi untuk kontrak yang akan mengimpor nilai: vault untuk tarif dan batch, token untuk pendanaan. Kirim hasil enkripsi apa adanya.
- Dekripsi hanya setelah klik. Permit dibatasi ke alamat vault dan token, dengan masa berlaku pendek.
- Hapus semua nilai hasil dekripsi saat akun atau chain berganti.
- Jumlah uang selalu `bigint` dalam unit dasar. Baca `decimals()` dari token.
- Setiap aksi menampilkan state: idle, encrypting, waiting for signature, pending transaction, waiting for decryption, done, error.
- Receipt yang sudah mined belum berarti nilainya bisa didekripsi. Tampilkan state tunggu, lalu baca ulang handle.

## 9. Aturan API pendaftaran dan konsol verifier

- Pendaftaran tiruan disimpan lewat Route Handler Next.js di Upstash Redis. Simpan nama tampilan, alamat promotor, waktu, dan status saja. Jangan menyimpan email atau data pribadi asli.
- Status pendaftaran: `pending`, lalu `verified`, lalu `batched` beserta nomor epoch. Satu pendaftar hanya masuk satu batch.
- Konsol verifier berjalan di browser dompet verifier (default: penyelenggara). Browser menyusun vektor jumlah referral sesuai urutan `promotersOf(id)`, mengenkripsi seluruh vektor dalam satu input untuk alamat vault, lalu memanggil `recordBatch` dengan `epoch = lastEpoch + 1`.
- Server tidak pernah memegang private key.

## 10. Rahasia dan git

- `.env` tidak pernah di-commit. Sediakan `.env.example` tanpa nilai.
- Private key hanya untuk dompet testnet khusus proyek ini.
- Hardhat memakai `configVariable(...)` untuk RPC dan private key.
- Jangan menempel private key, seed phrase, atau token API di chat, log, atau issue.

## 11. Definition of Done dan format laporan

Task selesai jika:

- Semua kriteria terima task terpenuhi.
- Compile, tes, lint, dan typecheck lulus untuk paket yang disentuh.
- Tidak ada placeholder, `console.log`, atau dependensi baru tanpa catatan.
- Dokumen yang terdampak (`EVIDENCE.md`, `DECISIONS.md`, README) sudah diperbarui.

Format laporan di akhir setiap task:

```
## Laporan T<n>
- File diubah: ...
- Perintah dan hasil: `npm test` → 24 passing, 0 failing; ...
- Keputusan: ... (dan entri DECISIONS.md jika ada)
- Belum selesai atau risiko: ...
- Pertanyaan untuk pemilik: ...
```
