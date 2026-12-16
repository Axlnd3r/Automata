# Kit vibecoding Komisi Rahasia

Paket ini berisi PRD, blueprint teknis, aturan coding, dan urutan task untuk membangun Komisi Rahasia dengan tools vibecoding. Mulai dari logika smart contract hari ini, lalu frontend sampai submission 15 Januari 2027.

## Isi

| File                               | Untuk apa                                                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AGENTS.md`                        | Aturan wajib untuk agen: sumber kebenaran, alur kerja per task, larangan anti-slop, aturan Solidity/FHEVM, frontend, rahasia, dan format laporan |
| `CLAUDE.md`                        | Penghubung untuk Claude Code; mengimpor `AGENTS.md`                                                                                              |
| `.cursor/rules/komisi-rahasia.mdc` | Penghubung untuk Cursor; selalu aktif                                                                                                            |
| `docs/PRD.md`                      | Scope, user stories, kriteria terima, aturan bisnis, model privasi                                                                               |
| `docs/BLUEPRINT.md`                | Versi paket, alamat terverifikasi, spesifikasi kontrak per fungsi, matriks ACL, HCU, rencana tes, frontend, API                                  |
| `docs/TASKS.md`                    | Urutan T0 sampai T10, prompt siap tempel, kriteria terima                                                                                        |
| `docs/DECISIONS.md`                | Keputusan teknis awal D-001 sampai D-007                                                                                                         |
| `docs/EVIDENCE.md`, `docs/HCU.md`  | Template bukti tx dan pengukuran biaya                                                                                                           |
| `PRIVACY.md`                       | Model privasi dalam bahasa Inggris untuk juri                                                                                                    |
| `reference/contracts/`             | Kontrak referensi `CommissionVault.sol` dan `MockConfidentialToken.sol`                                                                          |
| `.env.example`                     | Daftar variabel lingkungan tanpa nilai                                                                                                           |

## Cara memakai hari ini

1. Ikuti langkah manual T0 di `docs/TASKS.md`: clone template resmi Zama, salin isi kit ke root repo, pasang Zama Skills.
2. Buka repo di tools vibecoding. Cursor membaca `.cursor/rules/`, Claude Code membaca `CLAUDE.md`, tools lain membaca `AGENTS.md`. Jika tools-mu tidak membaca file aturan otomatis, tempel isi `AGENTS.md` sekali di awal sesi.
3. Tempel prompt T0. Baca laporannya. Cek kriteria terima sendiri sebelum lanjut.
4. Ulangi untuk T1 dan T2. Target hari ini: kontrak dan 21 tes lulus.
5. Satu task per sesi. Jika agen menyimpang dari aturan, hentikan dan minta ia membaca ulang bagian `AGENTS.md` yang dilanggar.

## Yang sudah diverifikasi dan yang belum

Sudah dicek pada 16 Desember 2026:

- Zama protocol registry mencatat kontrak host FHEVM (ACL, executor, verifier) dan cUSDCMock di BSC testnet.
- `@fhevm/solidity@0.14.9` punya `ZamaBscConfig` dengan alamat BSC testnet yang sama dengan registry. Versi `latest` 0.13.4 belum punya.
- `@zama-fhe/sdk@3.9.2` punya preset chain `bscTestnet`.
- Kontrak referensi lolos kompilasi solc 0.8.27 dengan `@fhevm/solidity` 0.14.9, `@openzeppelin/confidential-contracts` 0.5.3, dan `@openzeppelin/contracts` 5.6.1, tanpa error dan tanpa warning.

Belum dicek, dan menjadi tugas T2 dan T3:

- Perilaku kontrak saat dijalankan (tes di mock FHEVM).
- Transaksi dan dekripsi nyata di BSC testnet.
- Cara mendapat USDCMock di BSC testnet.
