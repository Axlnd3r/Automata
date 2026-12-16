# DECISIONS

Setiap penyimpangan dari BLUEPRINT dicatat di sini: tanggal, keputusan, alasan, dan dampaknya. Entri baru ditambahkan di bawah, tidak mengubah entri lama.

| ID | Tanggal | Keputusan | Alasan | Dampak |
|---|---|---|---|---|
| D-001 | 2026-12-16 | Pakai `@fhevm/solidity@0.14.9` (tag `next`), bukan `latest` 0.13.4 | Hanya 0.14.x yang punya `ZamaBscConfig` untuk chain 97; template resmi juga memakai ^0.14.9 | Kontrak mewarisi `ZamaBscConfig` |
| D-002 | 2026-12-16 | Override peer `@fhevm/solidity` untuk `@openzeppelin/confidential-contracts@0.5.3` | Paket OZ mem-pin 0.11.1; panduan Zama menyarankan override, bukan `--legacy-peer-deps` | Kompilasi referensi dengan kombinasi ini lulus tanpa warning; perilaku dibuktikan di T2 |
| D-003 | 2026-12-16 | Verifier MVP = dompet penyelenggara di browser; server hanya menyimpan pendaftaran tiruan | Tidak ada private key di server, tidak ada enkripsi FHE di serverless | Layanan verifier headless menjadi P2 |
| D-004 | 2026-12-16 | Batch hanya menjumlah referral; perkalian tarif × referral terjadi di `claim` | `mul` euint64 adalah operasi termahal (596 ribu HCU); batch 20 promotor tetap sekitar 4,84 juta HCU | Total kewajiban baru diketahui saat klaim |
| D-005 | 2026-12-16 | Tanpa owner, pause, proxy, atau upgrade | Tidak ada jalur admin ke dana | Bug kontrak hanya diperbaiki dengan deploy ulang |
| D-006 | 2026-12-16 | `MAX_PROMOTERS = 20`, `MAX_RATE = 100` token, `MAX_REFERRALS_PER_EPOCH = 500` | Batas HCU per transaksi dan perlindungan overflow | Kampanye besar perlu beberapa kampanye |
| D-007 | 2026-12-16 | Klaim membayar penuh atau nol, tidak sebagian | Pembayaran sebagian butuh pelacakan sisa terenkripsi yang menambah HCU dan kompleksitas | UI menjelaskan bayar nol saat anggaran kurang |
