# TASKS: urutan eksekusi Komisi Rahasia

Kerjakan berurutan. Satu task per sesi agen. Task berikutnya baru dimulai setelah semua kriteria terima task sebelumnya terpenuhi dan laporannya kamu baca.

| Task | Isi                                                      | Jadwal (WIB)                    |
| ---- | -------------------------------------------------------- | ------------------------------- |
| T0   | Repo dari template resmi, dependensi terpin, Zama Skills | **Hari ini**, Rabu 16 Des       |
| T1   | Kontrak CommissionVault dan token mock                   | **Hari ini**, Rabu 16 Des       |
| T2   | Tes kontrak C1 sampai C21                                | **Hari ini**, Rabu 16 Des       |
| T3   | Deploy ke BSC testnet, skrip E2E, EVIDENCE.md            | Kamis 17 Des                    |
| T4   | Kerangka web app dan koneksi SDK                         | Jumat 18 sampai Minggu 20 Des   |
| T5   | Alur penyelenggara                                       | Jumat 18 sampai Minggu 20 Des   |
| T6   | API pendaftaran dan konsol verifier                      | Senin 21 sampai Rabu 23 Des     |
| T7   | Alur promotor                                            | Kamis 24 sampai Minggu 27 Des   |
| T8   | Auditor dan Tampilan publik; feature freeze Sabtu 2 Jan  | Senin 28 Des sampai Sabtu 2 Jan |
| T9   | Dokumen untuk juri dan uji dengan 3 admin komunitas      | Senin 4 sampai Minggu 10 Jan    |
| T10  | Video, thread X, submit                                  | Senin 11 sampai Jumat 15 Jan    |

Tanggal penting: office hours Zama Selasa 22 Des pukul 17:00 WIB (daftar di luma.com/zama-bnb-workshop). Tenggat resmi Sabtu 16 Jan 2027 pukul 06:59 WIB; tenggat pribadi Jumat 15 Jan pukul 23:59 WIB.

---

## T0. Repo dari template resmi

**Tujuan:** repo Hardhat 3 yang compile dan lulus tes contoh, dengan versi paket sesuai BLUEPRINT dan Zama Skills terpasang.

**Langkah manual (kamu, sebelum memanggil agen):**

1. `git clone --depth 1 https://github.com/zama-ai/fhevm-hardhat-template komisi-rahasia`
2. `cd komisi-rahasia && rm -rf .git && git init && git add -A && git commit -m "chore: import fhevm-hardhat-template"`
3. Salin dari kit ke root repo: `AGENTS.md`, `CLAUDE.md`, `PRIVACY.md`, `.cursor/`, `docs/`, `reference/`, `.env.example`.
4. Pastikan Node ≥ 22.23.4 (`node -v`).
5. Pasang Zama Skills:
   - Claude Code: `/plugin marketplace add zama-ai/skills`, lalu `/plugin install zama-protocol@zama-skills`
   - Agen lain: `npx skills add zama-ai/skills`
   - Cursor: `git clone https://github.com/zama-ai/skills.git ~/src/zama-skills`, lalu `uv run ~/src/zama-skills/scripts/translate_for_cursor.py --output .cursor/rules`

**Prompt untuk agen:**

```
Kerjakan T0 dari docs/TASKS.md. Baca AGENTS.md dan docs/BLUEPRINT.md bagian 2, 6, 10, dan 11 lebih dulu.

1. Ubah package.json root:
   - dependencies: "@fhevm/solidity": "0.14.9" (persis), "@openzeppelin/confidential-contracts": "0.5.3", "@openzeppelin/contracts": "5.6.1", "encrypted-types" tetap.
   - devDependencies: tambah "@zama-fhe/sdk": "3.9.2". Yang lain biarkan seperti template.
   - tambah "overrides" untuk @openzeppelin/confidential-contracts persis seperti BLUEPRINT 2.1, digabung dengan override yang sudah ada.
   - tambah script "export-abi": "hardhat run scripts/export-abi.ts" (file-nya dibuat di T1).
2. Jalankan npm install tanpa --legacy-peer-deps. Jika ada konflik peer, berhenti dan laporkan output persisnya.
3. Tambahkan network bscTestnet ke hardhat.config.ts persis seperti BLUEPRINT bagian 6. Jangan ubah network lain.
4. Pastikan .gitignore memuat .env dan .env.local. Jangan membuat file .env.
5. Jalankan: npm run compile, npm test, npm run lint. Tempel ringkasan output nyata.
6. Commit: "chore: pin fhevm 0.14.9, add confidential contracts and bscTestnet network".

Jangan menyentuh contracts/ dan test/ di task ini. Tutup dengan laporan format AGENTS.md bagian 11.
```

**Kriteria terima:**

- `npm ls @fhevm/solidity` hanya menampilkan 0.14.9.
- `npm run compile` dan `npm test` lulus: 3 tes FHECounter passing.
- `hardhat.config.ts` punya network `bscTestnet` dengan `chainId: 97` dan `configVariable`.
- Tidak ada `.env` di git.

---

## T1. Kontrak CommissionVault dan token mock

**Tujuan:** kontrak utama dan token mock ada di `contracts/`, compile tanpa warning, dan contoh template dibersihkan.

**Prompt untuk agen:**

```
Kerjakan T1 dari docs/TASKS.md. Muat skill zama-protocol dan zama-solidity. Baca AGENTS.md bagian 6 dan docs/BLUEPRINT.md bagian 4.

1. Salin reference/contracts/CommissionVault.sol ke contracts/CommissionVault.sol dan reference/contracts/test/MockConfidentialToken.sol ke contracts/test/MockConfidentialToken.sol tanpa mengubah logika.
2. Bandingkan kedua kontrak dengan BLUEPRINT bagian 4 baris per baris: konstanta, state, setiap fungsi, revert, operasi FHE, izin ACL, event. Tulis tabel singkat "BLUEPRINT vs kode" di laporan. Jika ada beda, jangan ubah diam-diam: laporkan dan tunggu keputusan.
3. Cek setiap fungsi FHE dan ERC-7984 yang dipakai ada di node_modules/@fhevm/solidity/lib/FHE.sol dan node_modules/@openzeppelin/confidential-contracts dengan signature yang sama. Sebutkan path dan nomor baris bukti di laporan.
4. Hapus contoh template: contracts/FHECounter.sol, test/FHECounter.ts, ignition/modules/FHECounter.ts, task FHECounter di folder tasks/ beserta pendaftarannya di hardhat.config.ts. Jangan hapus file lain.
5. Buat ignition/modules/CommissionVault.ts persis seperti BLUEPRINT bagian 6.
6. Buat scripts/export-abi.ts yang menyalin ABI CommissionVault dan MockConfidentialToken dari artifacts ke app/src/lib/abi/ sebagai file .ts dengan `as const`. Buat folder app/src/lib/abi/ jika belum ada.
7. Jalankan npm run compile dan npm run lint. Laporkan ukuran deployed bytecode CommissionVault (harus di bawah 24.576 byte).
8. Commit: "feat(contracts): add CommissionVault and test token".

Tidak ada tes di task ini; tes dikerjakan di T2. Tutup dengan laporan AGENTS.md bagian 11.
```

**Kriteria terima:**

- Compile tanpa error dan warning.
- Tabel "BLUEPRINT vs kode" tanpa selisih, atau selisih yang sudah kamu putuskan.
- Bukti path dan baris untuk setiap fungsi FHE dan ERC-7984 yang dipakai.
- `contracts/` hanya berisi `CommissionVault.sol` dan `test/MockConfidentialToken.sol`.

---

## T2. Tes kontrak C1 sampai C21

**Tujuan:** semua perilaku kontrak terbukti di mock FHEVM, termasuk jalur transfer nol dan izin dekripsi.

**Prompt untuk agen:**

```
Kerjakan T2 dari docs/TASKS.md. Muat skill zama-protocol dan zama-solidity. Baca AGENTS.md bagian 7 dan docs/BLUEPRINT.md bagian 4 dan 5.

1. Buat test/CommissionVault.ts dengan node:test dan viem, mengikuti pola test FHECounter dari template (cek riwayat git jika file-nya sudah dihapus).
2. Buat fixture persis seperti BLUEPRINT bagian 5. Untuk memajukan waktu, cari API network helpers Hardhat 3 di node_modules; jangan menebak nama fungsinya.
3. Tulis satu test untuk setiap baris C1 sampai C21 di BLUEPRINT bagian 5. Nama test diawali ID-nya, misalnya "C13 claim pays rate x referrals when budget covers it".
4. Enkripsi satu nilai: fhevm.helpers.encryptUint32 atau encryptUint64. Banyak nilai dengan satu proof: fhevm.client.encryptValues. Perhatikan contractAddress: vault untuk tarif dan batch, alamat token untuk pendanaan.
5. Dekripsi berizin: fhevm.helpers.decryptUint32 atau decryptUint64. Uji kegagalan dekripsi pihak tanpa izin dengan assert.rejects.
6. Panggil confidentialTransferAndCall dengan overload 4 argumen. Jika viem tidak bisa memilih overload otomatis, pakai potongan ABI overload itu secara eksplisit.
7. Pakai fhevm.cleartextDb hanya untuk C20.
8. Jalankan npm test dan npm run test:coverage. Tempel jumlah passing dan failing, serta ringkasan coverage untuk CommissionVault.sol.
9. Jika sebuah tes menemukan bug kontrak: jangan ubah tes agar lulus. Tulis temuan, perbaiki kontrak dengan perubahan sekecil mungkin, catat di docs/DECISIONS.md, dan jalankan ulang semua tes.
10. Commit: "test(contracts): cover CommissionVault C1-C21".

Tutup dengan laporan AGENTS.md bagian 11.
```

**Kriteria terima:**

- 21 tes (C1 sampai C21) passing, 0 failing, 0 skipped.
- Coverage baris CommissionVault minimal 95 persen.
- Setiap perubahan kontrak tercatat di DECISIONS.md dengan tes regresinya.

---

## T3. Deploy ke BSC testnet dan E2E

**Tujuan:** vault berjalan di BSC testnet dengan cUSDCMock asli, dan setiap langkah alur punya tx hash.

**Langkah manual:**

1. Siapkan 4 dompet testnet baru: organizer (juga verifier), promotor A, promotor B, auditor. Isi tBNB dari faucet resmi BNB Chain.
2. Simpan kunci di keystore Hardhat (`npx hardhat keystore --help`), bukan di file.
3. Cari cara mendapat USDCMock (`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`) di BscScan testnet. Jika tidak ada fungsi mint publik, tanyakan ke developer@zama.org.

**Prompt untuk agen:**

```
Kerjakan T3 dari docs/TASKS.md. Muat skill zama-protocol dan zama-typescript. Baca docs/BLUEPRINT.md bagian 3 dan 6.

1. Deploy: npx hardhat ignition deploy --network bscTestnet ignition/modules/CommissionVault.ts dengan parameter token cUSDCMock dari BLUEPRINT bagian 3. Catat alamat vault dan tx hash.
2. Buat scripts/e2e-testnet.ts memakai @zama-fhe/sdk dengan viem di Node. Ikuti contoh node-viem di repo zama-ai/sdk pada tag v3.9.2 dan tipe di node_modules/@zama-fhe/sdk/dist. Jangan memakai @fhevm/sdk atau @zama-fhe/relayer-sdk. Pakai preset chain bscTestnet.
3. Skrip menjalankan: createCampaign (verifier = organizer), addPromoters A dan B (tarif 2 dan 3 token), shield USDCMock jika saldo cUSDCMock kurang, pendanaan 20 token lewat confidentialTransferAndCall, recordBatch epoch 1 dengan [3, 1], klaim A, grantAuditor agregat, lalu dekripsi saldo cUSDCMock A, paidTo A, dan totals sebagai organizer dan auditor.
4. Setiap langkah mencetak tx hash, gasUsed, dan nilai hasil dekripsi. Tunggu nilai bisa didekripsi dengan timeout dan retry terbatas, bukan sleep tetap.
5. Tulis hasilnya ke docs/EVIDENCE.md mengikuti formatnya, dengan link testnet.bscscan.com untuk setiap tx.
6. Catat gasUsed per fungsi dan perkiraan HCU dari BLUEPRINT bagian 4.7 di docs/HCU.md.
7. Opsional: verifikasi kontrak di BscScan testnet. Jika gagal, catat alasannya di DECISIONS.md; verifikasi bukan syarat track.
8. Commit: "feat(scripts): deploy to bscTestnet and run E2E".

Jangan menulis private key ke file atau log. Tutup dengan laporan AGENTS.md bagian 11.
```

**Kriteria terima:**

- `docs/EVIDENCE.md` berisi minimal 8 tx hash yang bisa dibuka di BscScan testnet.
- Nilai hasil dekripsi: saldo A naik 6 token, paidTo A = 6 token, budget = 14 token, paid = 6 token.
- Jika gagal karena infrastruktur (bukan kode), tulis error persisnya dan bawa ke office hours 22 Des.

---

## T4. Kerangka web app dan koneksi SDK

**Prompt untuk agen:**

```
Kerjakan T4 dari docs/TASKS.md. Muat skill zama-protocol dan zama-typescript. Baca AGENTS.md bagian 8 dan docs/BLUEPRINT.md bagian 2.2, 7, dan 10.

1. Buat app/ dengan create-next-app: TypeScript, App Router, Tailwind, ESLint, folder src/. Pastikan "strict": true.
2. Pasang wagmi 2.x, viem 2.x, @tanstack/react-query 5.x, @zama-fhe/sdk dan @zama-fhe/react-sdk 3.9.2 (persis), vitest (dev).
3. Susun provider (wagmi, React Query, ZamaProvider) mengikuti contoh react-wagmi di zama-ai/sdk tag v3.9.2. Chain: preset bscTestnet. Konektor: injected saja.
4. Buat src/lib/contracts.ts yang membaca NEXT_PUBLIC_VAULT_ADDRESS, NEXT_PUBLIC_TOKEN_ADDRESS, NEXT_PUBLIC_UNDERLYING_ADDRESS dan ABI dari src/lib/abi/. Validasi env saat start: alamat tidak valid menghasilkan error yang jelas.
5. Buat layout dengan navigasi Organizer, Promoter, Auditor, Public, tombol Connect, dan indikator jaringan yang meminta pindah ke BSC testnet.
6. Buat komponen EncryptedValue: ikon gembok, label "Encrypted", tombol "Reveal" yang memakai useHasPermit dan useGrantPermit untuk [VAULT, TOKEN], lalu useDecryptValues. Nilai hilang saat akun atau chain berganti.
7. Buat src/lib/format.ts (unit dasar ke string token dan sebaliknya, bigint saja) dengan tes vitest.
8. Jalankan npm run build, npm run lint, npx tsc --noEmit, npx vitest run. Tempel hasilnya.
9. Commit: "feat(app): scaffold Next.js app with Zama SDK providers".

Tidak ada halaman fitur di task ini. Ikuti larangan UI di AGENTS.md bagian 4.
```

**Kriteria terima:** build, lint, typecheck, dan vitest lulus; tombol Reveal membuka nilai handle uji dari T3 di BSC testnet.

---

## T5. Alur penyelenggara

**Prompt untuk agen:**

```
Kerjakan T5 dari docs/TASKS.md. Baca docs/PRD.md US-1 sampai US-3 dan US-8, serta docs/BLUEPRINT.md bagian 4.3, 4.5, dan 7.

1. /organizer: daftar kampanye milik akun (iterasi campaignCount dan campaign(id), tanpa getLogs) dan form buat kampanye. Verifier default = alamat penyelenggara.
2. /organizer/[id] tab Promoters: tambah promotor dengan tarif. Semua tarif dienkripsi dalam satu input untuk alamat vault, lalu addPromoters. Tolak lebih dari 20 promotor di UI sebelum mengirim.
3. Tab Funding: tampilkan saldo cUSDCMock, tombol Shield (useShield) dengan peringatan bahwa jumlah shield publik, dan form pendanaan: enkripsi untuk alamat TOKEN, lalu confidentialTransferAndCall(VAULT, handle, proof, abi.encode(id)).
4. Tab Auditor: grantAuditor dengan pilihan Aggregate atau Full dan peringatan bahwa akses tidak bisa dicabut.
5. Totals (budget, funded, paid) memakai komponen EncryptedValue.
6. Setiap aksi memakai state machine BLUEPRINT 7.4. Pencatatan tx ke /api/activity belum dibuat di task ini; T6 menambahkannya.
7. Jalankan build, lint, typecheck, vitest. Uji manual di BSC testnet dan tempel tx hash.
8. Commit per sub-fitur.
```

**Kriteria terima:** penyelenggara bisa membuat kampanye, menambah 2 promotor, mendanai, dan memberi akses auditor dari browser; tx hash setiap aksi tampil di UI dengan link BscScan.

---

## T6. API pendaftaran dan konsol verifier

**Prompt untuk agen:**

```
Kerjakan T6 dari docs/TASKS.md. Baca AGENTS.md bagian 9, docs/PRD.md US-4 dan US-5, dan docs/BLUEPRINT.md bagian 8.

1. Pasang @upstash/redis. Buat src/lib/registrations.ts untuk akses Redis sesuai skema BLUEPRINT 8.1.
2. Buat Route Handlers sesuai tabel BLUEPRINT 8.2. Endpoint ber-otorisasi memverifikasi tanda tangan dengan verifyMessage dari viem, nonce sekali pakai dengan TTL 10 menit, dan mencocokkan alamat dengan campaign(id).verifier on-chain.
3. POST /api/registrations/batch dan POST /api/activity memeriksa receipt on-chain sebelum menulis.
4. Halaman /e/[id]: form nama tampilan, parameter ref = alamat promotor, label "Mock event", tanpa email.
5. Tab Verifier di /organizer/[id]: daftar pending, tombol Verify, lalu tombol Send batch yang menjalankan algoritma BLUEPRINT 8.3.
6. Tambahkan pencatatan tx ke POST /api/activity untuk semua aksi dari T5 dan T6.
7. Tes vitest untuk agregasi count (urutan promotor, batas 500, sisa ke epoch berikutnya) dan verifikasi tanda tangan.
8. Jalankan build, lint, typecheck, vitest. Uji manual: 5 pendaftaran, 1 batch, tempel tx hash.
```

**Kriteria terima:** GET daftar pendaftaran tanpa tanda tangan verifier ditolak 401; batch yang sama tidak bisa dikirim dua kali.

---

## T7. Alur promotor

**Prompt untuk agen:**

```
Kerjakan T7 dari docs/TASKS.md. Baca docs/PRD.md US-6 dan US-7 dan docs/BLUEPRINT.md bagian 4.3 (claim) dan 7.4.

1. /promoter: daftar kampanye tempat isPromoter(id, akun) bernilai true.
2. /promoter/[id]: link referral ke /e/[id]?ref=<alamat>, tombol salin, EncryptedValue untuk rate, pending referrals, dan paid, serta saldo cUSDCMock.
3. Tombol Claim: baca paidTo sebelum klaim, kirim claim, tunggu, baca ulang dan dekripsi paidTo, lalu tampilkan salah satu pesan BLUEPRINT 7.4.
4. Uji manual dua kasus di BSC testnet: anggaran cukup dan anggaran kurang. Tempel tx hash dan tangkapan layar.
```

**Kriteria terima:** kedua kasus menampilkan pesan yang benar; promotor lain tidak bisa membuka nilai promotor ini.

---

## T8. Auditor dan Tampilan publik

**Prompt untuk agen:**

```
Kerjakan T8 dari docs/TASKS.md. Baca docs/PRD.md US-9 dan US-10 serta docs/BLUEPRINT.md bagian 7.

1. /auditor dan /auditor/[id]: totals, dan rincian per promotor hanya jika auditorFull bernilai true.
2. /public/[id]: alamat organizer, verifier, auditor, tenggat, jumlah promotor, epoch terakhir, handle (disingkat, monospace), dan daftar tx dari /api/activity dengan link BscScan. Tanpa nominal.
3. Komponen perbandingan di /organizer/[id]: "Public view" dan "Your view" berdampingan untuk data yang sama.
4. Beranda / dengan kalimat "Amounts are encrypted. Addresses and timing are public." dan dua daftar singkat.
5. Feature freeze setelah task ini: Sabtu 2 Jan. Setelahnya hanya perbaikan bug.
```

**Kriteria terima:** juri bisa menjalankan alur penuh dari beranda tanpa instruksi lisan.

---

## T9. Dokumen untuk juri

**Prompt untuk agen:**

```
Kerjakan T9 dari docs/TASKS.md. Semua dokumen di task ini berbahasa Inggris.

1. README.md: masalah, solusi satu paragraf, demo live, cara menjalankan lokal, alamat kontrak, bagian "How this meets Zama's criteria" (use case, confidentiality design, functionality on BSC testnet, UX, mainnet readiness), bagian "Prior work" yang menyebut Humi dan apa yang dibangun selama window.
2. PRIVACY.md: lengkapi template dari kit dengan data nyata.
3. Pastikan docs/EVIDENCE.md dan docs/HCU.md mutakhir.
4. Hapus klaim yang tidak bisa dibuktikan (AGENTS.md bagian 4).
```

**Kriteria terima:** orang yang belum pernah melihat proyek bisa menjalankan demo hanya dari README.

---

## T10. Video, thread X, submit

**Langkah manual:**

1. Rekam video 3 menit (sekitar 380 kata) dengan urutan ini:

   | Waktu     | Adegan                                                                             | Pesan                                        |
   | --------- | ---------------------------------------------------------------------------------- | -------------------------------------------- |
   | 0:00–0:20 | Explorer menampilkan payout promotor biasa; setiap nominal terbaca                 | Payout on-chain membuka tarif dan pendapatan |
   | 0:20–0:35 | Judul dan pitch satu kalimat                                                       | Komisi dihitung dalam keadaan terenkripsi    |
   | 0:35–1:20 | Penyelenggara membuat kampanye, menambah 3 promotor dengan tarif berbeda, mendanai | Tarif dienkripsi di browser                  |
   | 1:20–1:50 | Lima pendaftaran lewat link referral; verifier mengirim satu batch                 | Satu batch menyentuh semua promotor          |
   | 1:50–2:20 | Promotor membuka komisi lalu klaim; panel Public view hanya menunjukkan handle     | FHE menghitung tarif × referral              |
   | 2:20–2:40 | Auditor membuka total; promotor lain gagal membuka nilai orang lain                | Disclosure terpilih                          |
   | 2:40–3:00 | Tabel PRIVACY.md, kebocoran yang tersisa, kesiapan mainnet                         | Jujur soal batas privasi                     |

2. Tulis thread X.
3. Buka keempat link (codebase, website, post X, video) dari jendela incognito.
4. Arsipkan halaman track Zama sebagai PDF.
5. Submit di HackQuest sebelum Jumat 15 Jan 2027 pukul 23:59 WIB.
