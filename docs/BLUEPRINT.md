# BLUEPRINT: Automata

Versi 1 · 16 Desember 2026

Semua alamat, versi paket, dan signature di dokumen ini dicek pada 16 Desember 2026 terhadap source paket npm, Zama protocol registry (`zama-ai/protocol-registry`, sinkron 15 Des 2026), dan template resmi `zama-ai/fhevm-hardhat-template`. Kontrak referensi di `reference/contracts/` sudah dikompilasi dengan solc 0.8.27 tanpa error dan tanpa warning. Kontrak itu **belum dijalankan di tes**; itu pekerjaan T2.

## 1. Arsitektur

```
Browser: Next.js + @zama-fhe/react-sdk                       Upstash Redis
 ├─ Penyelenggara: enkripsi tarif (untuk vault)                  ▲ pendaftaran tiruan + log aktivitas
 ├─ Penyelenggara: enkripsi dana (untuk TOKEN)                   │
 ├─ Verifier = penyelenggara: enkripsi vektor referral (vault)   │ Route Handlers Next.js
 ├─ Promotor: buka nilai, klaim                                  │ (tanpa private key)
 └─ Auditor: buka total
        │ transaksi                     │ dekripsi berizin (permit EIP-712)
        ▼                               ▼
BSC testnet (97)                  Zama Relayer → Gateway (chain 10901) → KMS
 CommissionVault ◀── onConfidentialTransferReceived ── cUSDCMock (ERC-7984)
       └──────────── confidentialTransfer(promoter, euint64) ──▶
       │ operasi FHE
       ▼
 Kontrak host Zama: ACL, FHEVMExecutor, InputVerifier, KMSVerifier, HCULimit → Coprocessor Zama
```

Keputusan MVP (lihat `DECISIONS.md`): verifier dijalankan dari browser dompet penyelenggara. Server hanya menyimpan pendaftaran tiruan dan log tx, tidak pernah memegang private key dan tidak mengenkripsi apa pun.

## 2. Versi dan dependensi

### 2.1 Kontrak (root repo, dari template Hardhat 3 resmi Zama)

| Paket                                | Versi                     | Catatan                                                                |
| ------------------------------------ | ------------------------- | ---------------------------------------------------------------------- |
| hardhat                              | ^3.20.0                   | dari template                                                          |
| @fhevm/hardhat-plugin-v3             | 0.14.2                    | mock FHEVM untuk Hardhat 3                                             |
| @fhevm/sdk                           | ^0.14.9                   | peer plugin, hanya untuk tes; jangan diimpor di app                    |
| @fhevm/solidity                      | 0.14.9                    | tag `next`; berisi `ZamaBscConfig` (chain 56, 97, 31337)               |
| @openzeppelin/confidential-contracts | 0.5.3                     | ERC-7984; peer-nya mem-pin @fhevm/solidity 0.11.1, jadi pakai override |
| @openzeppelin/contracts              | 5.6.1                     | `ReentrancyGuard`, juga peer OZ confidential                           |
| encrypted-types                      | ^0.0.4                    | dari template                                                          |
| viem                                 | 2.55.19                   | dari template                                                          |
| @zama-fhe/sdk                        | 3.9.2                     | devDependency root, hanya untuk `scripts/e2e-testnet.ts`               |
| Solidity                             | 0.8.27, evmVersion cancun | dari template                                                          |

Tambahkan ke `package.json` root:

```json
"overrides": {
  "@openzeppelin/confidential-contracts": { "@fhevm/solidity": "$@fhevm/solidity" }
}
```

### 2.2 App (`app/`)

| Paket                              | Versi                                                           | Catatan                              |
| ---------------------------------- | --------------------------------------------------------------- | ------------------------------------ |
| next, react, react-dom             | versi stabil dari `create-next-app` saat init, dikunci lockfile | App Router                           |
| typescript, tailwindcss, eslint    | dari `create-next-app`                                          | `strict: true`                       |
| wagmi                              | 2.x                                                             | peer `@zama-fhe/react-sdk`           |
| viem                               | 2.x                                                             |                                      |
| @tanstack/react-query              | 5.x                                                             | peer `@zama-fhe/react-sdk`           |
| @zama-fhe/sdk, @zama-fhe/react-sdk | 3.9.2                                                           | dipin persis                         |
| @upstash/redis                     | versi stabil saat init                                          | pendaftaran tiruan dan log aktivitas |
| vitest                             | dev                                                             | unit test fungsi murni               |

Dependensi lain butuh entri di `DECISIONS.md`.

## 3. Jaringan dan alamat

BSC testnet, chain ID 97. Kolom "Sumber": R = Zama protocol registry `testnet.json`, C = `ZamaConfig.sol` di @fhevm/solidity 0.14.9, S = preset `bscTestnet` di @zama-fhe/sdk 3.9.2, H = halaman HackQuest.

| Item                         | Nilai                                        | Sumber  | Dipakai oleh                    |
| ---------------------------- | -------------------------------------------- | ------- | ------------------------------- |
| ACL                          | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` | R, C, S | otomatis (config dan preset)    |
| FHEVMExecutor                | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` | R, C    | otomatis                        |
| KMSVerifier                  | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` | R, C, S | otomatis                        |
| InputVerifier                | `0xDd378841F0125656b97818d9d371e1027Df4c424` | R, S    | otomatis                        |
| HCULimit                     | `0x7bDfa66E82659de3e47C6bc69E97B82f7142441E` | R       | referensi                       |
| cUSDCMock (ERC-7984)         | `0xbD875FBC6048461f703691793049Da082CeF9e78` | R, H    | parameter deploy vault, env app |
| USDCMock (ERC-20 underlying) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` | R, H    | shield ke cUSDCMock             |
| Wrapper registry             | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` | R, S, H | referensi                       |
| Relayer                      | `https://relayer.testnet.zama.org`           | S       | otomatis lewat preset           |
| Gateway chain ID             | 10901                                        | S       | otomatis                        |
| RPC publik                   | `https://bsc-testnet.bnbchain.org`           | S       | pakai RPC sendiri untuk deploy  |
| Explorer                     | `https://testnet.bscscan.com`                | R       | EVIDENCE.md                     |

Aturan:

- Kontrak tidak menulis alamat protokol; ia mewarisi `ZamaBscConfig`.
- App memakai preset `bscTestnet` dari `@zama-fhe/sdk/chains`. Alamat yang boleh ada di env app hanya vault, token, dan underlying.
- Desimal token: baca `decimals()` dari kontrak. Wrapper Zama memakai maksimal 6 desimal.
- Jika relayer testnet meminta API key, buat route proxy di server sesuai panduan konfigurasi SDK. Key tidak boleh sampai ke browser.

**BSC mainnet:** registry mencatat kontrak host Zama di chain 56 dan `ZamaBscConfig` mendukungnya. Namun registry belum mencatat wrapper ERC-7984 di BSC mainnet, dan SDK 3.9.2 belum punya preset BSC mainnet. Mainnet di luar scope. Cerita kesiapan mainnet: kode kontrak yang sama, cukup ganti alamat token saat wrapper resmi tersedia.

**Dana uji:** tBNB dari faucet resmi BNB Chain. Untuk USDCMock, cek di BscScan testnet apakah kontraknya punya fungsi mint atau faucet publik. Jika tidak, tanyakan ke developer@zama.org atau di office hours 22 Des. Tes lokal memakai `MockConfidentialToken`.

## 4. Logika smart contract

Implementasi referensi: `reference/contracts/CommissionVault.sol` dan `reference/contracts/test/MockConfidentialToken.sol`. Hasil kompilasi (solc 0.8.27, optimizer 200 runs, cancun): CommissionVault 9.436 byte deployed bytecode, MockConfidentialToken 7.751 byte.

### 4.1 Konstanta

| Nama                      | Nilai                                  | Alasan                           |
| ------------------------- | -------------------------------------- | -------------------------------- |
| `MAX_RATE`                | 100_000_000 (100 token pada 6 desimal) | membatasi overflow perkalian     |
| `MAX_REFERRALS_PER_EPOCH` | 500                                    | membatasi input verifier         |
| `MAX_PROMOTERS`           | 20                                     | menjaga batch di bawah batas HCU |

### 4.2 State

```solidity
struct Campaign {
    address organizer;      // pembuat kampanye
    address verifier;       // satu-satunya pengirim batch
    address auditor;        // nol jika belum ada
    bool auditorFull;       // true = auditor membuka rincian per promotor
    bool withdrawn;         // sisa anggaran sudah ditarik
    uint64 referralDeadline;
    uint64 claimDeadline;
    uint64 lastEpoch;       // epoch batch terakhir
    euint64 budget;         // sisa anggaran
    euint64 funded;         // total dana masuk
    euint64 paid;           // total dibayar ke promotor
}
IERC7984 public immutable TOKEN;
uint256 public campaignCount;
mapping(uint256 => Campaign) _campaigns;
mapping(uint256 => address[]) _promoters;                      // urutan = urutan vektor batch
mapping(uint256 => mapping(address => bool)) isPromoter;
mapping(uint256 => mapping(address => euint64)) _rate;
mapping(uint256 => mapping(address => euint32)) _pendingReferrals;
mapping(uint256 => mapping(address => euint64)) _paidTo;
```

### 4.3 Fungsi

**`constructor(IERC7984 token)`.** Revert `ZeroAddress` jika token nol.

**`createCampaign(address verifier, uint64 referralDeadline, uint64 claimDeadline) returns (uint256 id)`**

- Pemanggil menjadi organizer.
- Revert: `ZeroAddress` (verifier nol), `InvalidDeadlines` (referralDeadline ≤ sekarang, atau claimDeadline ≤ referralDeadline).
- FHE: `budget`, `funded`, `paid` = `FHE.asEuint64(0)`; bagikan totals.
- Event: `CampaignCreated(id, organizer, verifier, referralDeadline, claimDeadline)`.

**`addPromoters(uint256 id, address[] promoters, externalEuint64[] encryptedRates, bytes inputProof)`**

- Hanya organizer, sebelum `referralDeadline`.
- Revert: `NotOrganizer`, `UnknownCampaign`, `ReferralWindowClosed`, `LengthMismatch`, `TooManyPromoters`, `ZeroAddress`, `DuplicatePromoter`.
- FHE per promotor: `rate = FHE.min(FHE.fromExternal(r, proof), MAX_RATE)`, `pending = FHE.asEuint32(0)`, `paidTo = FHE.asEuint64(0)`, lalu bagikan ketiganya.
- Klien: semua tarif dalam SATU input terenkripsi, `contractAddress = vault`, `userAddress = organizer`.
- Event: `PromotersAdded(id, total)`.

**`onConfidentialTransferReceived(address operator, address from, euint64 amount, bytes data) returns (ebool)`**

- Dipanggil token saat organizer menjalankan `TOKEN.confidentialTransferAndCall(vault, encAmount, proof, abi.encode(id))` (overload 4 argumen).
- Revert: `UnexpectedToken` (`msg.sender != TOKEN`), `UnknownCampaign`, `FundingNotFromOrganizer` (`from != organizer`), `ClaimWindowClosed`. Revert di callback membatalkan seluruh transaksi.
- FHE: `budget += amount`, `funded += amount`, bagikan totals; kembalikan `FHE.asEbool(true)` setelah `FHE.allowTransient(ok, msg.sender)`.
- Klien: jumlah dienkripsi untuk `contractAddress = TOKEN`, bukan vault.
- Event: `Funded(id)`.

**`recordBatch(uint256 id, uint64 epoch, externalEuint32[] encryptedCounts, bytes inputProof)`**

- Hanya verifier, sebelum `referralDeadline`.
- Revert: `NotVerifier`, `ReferralWindowClosed`, `StaleEpoch` (epoch ≤ lastEpoch), `LengthMismatch` (panjang ≠ jumlah promotor).
- FHE per promotor: `count = FHE.min(FHE.fromExternal(c, proof), MAX_REFERRALS_PER_EPOCH)`, `pending += count`, bagikan.
- Klien: satu nilai untuk SETIAP promotor (nol untuk yang tidak dapat), urutan `promotersOf(id)`, satu input, `contractAddress = vault`, `userAddress = verifier`.
- Event: `BatchRecorded(id, epoch)`.

**`claim(uint256 id)`**, `nonReentrant`

- Hanya promotor terdaftar, sebelum `claimDeadline`.
- Revert: `NotPromoter`, `ClaimWindowClosed`, `UnknownCampaign`.
- FHE berurutan:
  1. `owed = FHE.mul(rate, FHE.asEuint64(pending))`
  2. `affordable = FHE.le(owed, budget)`
  3. `payment = FHE.select(affordable, owed, FHE.asEuint64(0))`
  4. `FHE.allowTransient(payment, address(TOKEN))`
  5. `sent = TOKEN.confidentialTransfer(msg.sender, payment)`
  6. `settled = FHE.eq(sent, owed)`
  7. `pending = FHE.select(settled, FHE.asEuint32(0), pending)`
  8. `paidTo += sent`, `budget -= sent`, `paid += sent`, lalu bagikan semua handle baru
- Hasil: bayar penuh atau nol, tidak pernah sebagian, tidak pernah revert karena anggaran.
- Event: `Claimed(id, promoter)`.

**`grantAuditor(uint256 id, address auditor, bool full)`**

- Hanya organizer. Revert `ZeroAddress`.
- Bagikan totals ke auditor. Jika `full`, bagikan juga `rate`, `pending`, `paidTo` setiap promotor.
- Akses ACL tidak bisa dicabut. Mengganti auditor hanya berlaku untuk handle baru.
- Event: `AuditorGranted(id, auditor, full)`.

**`withdrawRemaining(uint256 id)`**, `nonReentrant`, P1

- Hanya organizer, setelah `claimDeadline`, sekali.
- Revert: `ClaimWindowOpen`, `AlreadyWithdrawn`.
- FHE: transfer `budget` ke organizer, `budget -= sent`, bagikan totals.
- Event: `RemainderWithdrawn(id)`.

**View:** `campaign(id)` (metadata plaintext), `totals(id)` (tiga handle), `promotersOf(id)`, `rateOf(id, p)`, `pendingReferralsOf(id, p)`, `paidTo(id, p)`, `isPromoter(id, p)`, `campaignCount()`, `TOKEN()`, dan konstanta.

### 4.4 Invariant

1. Dana keluar hanya lewat `claim` (ke pemanggil yang promotor) dan `withdrawRemaining` (ke organizer, setelah `claimDeadline`, sekali).
2. Setelah setiap fungsi: funded − paid − ditarik = budget, dicek lewat dekripsi di tes.
3. Referral tertunda promotor hanya menjadi nol jika `sent == owed`.
4. Klaim tidak pernah revert karena anggaran kurang; ia mentransfer nol.
5. Tidak ada percabangan atas nilai terenkripsi.
6. Event tidak membawa nominal.
7. Setiap handle tersimpan punya `allowThis` dan izin sesuai matriks 4.6.
8. Tidak ada owner, pause, proxy, atau selfdestruct.

### 4.5 Binding enkripsi

| Nilai              | Dienkripsi oleh | `contractAddress` | `userAddress` | Dipakai di                          |
| ------------------ | --------------- | ----------------- | ------------- | ----------------------------------- |
| Tarif per promotor | organizer       | vault             | organizer     | `addPromoters`                      |
| Jumlah pendanaan   | organizer       | TOKEN (cUSDCMock) | organizer     | `TOKEN.confidentialTransferAndCall` |
| Vektor referral    | verifier        | vault             | verifier      | `recordBatch`                       |

Input yang dienkripsi untuk kontrak atau pengguna yang salah akan ditolak `fromExternal`.

### 4.6 Matriks ACL

| Handle                                            | vault | organizer | promotor ybs | auditor agregat | auditor penuh |
| ------------------------------------------------- | ----- | --------- | ------------ | --------------- | ------------- |
| `rate`, `pendingReferrals`, `paidTo` per promotor | ya    | ya        | ya           | tidak           | ya            |
| `budget`, `funded`, `paid`                        | ya    | ya        | tidak        | ya              | ya            |

### 4.7 Anggaran HCU

Biaya dari tabel HCU Zama, yang dinyatakan untuk devnet. Batas per transaksi: 20.000.000 global dan 5.000.000 kedalaman.

| Fungsi                       | Operasi FHE utama                                                                                                                                  | Perkiraan HCU global                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `addPromoters`, per promotor | `min` skalar euint64 (150 ribu)                                                                                                                    | sekitar 150 ribu                                   |
| `recordBatch`, per promotor  | `min` skalar euint32 (117 ribu) + `add` euint32 (125 ribu)                                                                                         | sekitar 242 ribu; 20 promotor sekitar 4,84 juta    |
| `claim`                      | `mul` euint64 (596 ribu), `le` (149 ribu), `select` (55 ribu), `eq` (120 ribu), `select` euint32 (55 ribu), `sub` (162 ribu), `add` × 2 (324 ribu) | sekitar 1,46 juta, ditambah operasi internal token |
| Callback pendanaan           | `add` euint64 × 2                                                                                                                                  | sekitar 324 ribu, ditambah transfer token          |

Perkalian (`mul` euint64, operasi termahal) sengaja ditunda ke `claim`; batch hanya menjumlah. Ukur HCU nyata di BSC testnet dan catat di `docs/HCU.md`. Jika ada transaksi revert karena HCU, turunkan `MAX_PROMOTERS` dan catat di DECISIONS.md.

## 5. Rencana tes kontrak

File: `test/CommissionVault.ts` (`node:test` + `viem`, pola `test/FHECounter.ts`). Fixture per tes: deploy `MockConfidentialToken`, deploy `CommissionVault(token)`, mint 1.000 token ke organizer, buat kampanye (tenggat referral +7 hari, klaim +14 hari), tambahkan promotor A, B, C dengan tarif 2, 3, dan 5 token. Majukan waktu dengan network helpers Hardhat 3; cek API-nya di `node_modules`.

| ID  | Skenario                                               | Hasil yang diharapkan                                                                                                    |
| --- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| C1  | `createCampaign` valid                                 | Metadata tersimpan, event terbit, organizer membuka totals = 0                                                           |
| C2  | Tenggat tidak valid, verifier nol                      | Revert `InvalidDeadlines`, `ZeroAddress`                                                                                 |
| C3  | Promotor A membuka tarifnya                            | 2.000.000; promotor B gagal membuka tarif A                                                                              |
| C4  | Tarif 200 token                                        | Tersimpan 100 token (`MAX_RATE`)                                                                                         |
| C5  | Revert `addPromoters`                                  | `NotOrganizer`, `LengthMismatch`, `DuplicatePromoter`, `TooManyPromoters` (ke-21), `ZeroAddress`, `ReferralWindowClosed` |
| C6  | Pendanaan 50 token lewat `confidentialTransferAndCall` | budget = funded = 50 token; saldo organizer berkurang 50 token                                                           |
| C7  | Pendanaan dari bukan organizer                         | Seluruh transaksi revert (`FundingNotFromOrganizer`); saldo pengirim tetap                                               |
| C8  | EOA memanggil callback langsung                        | Revert `UnexpectedToken`                                                                                                 |
| C9  | Pendanaan melebihi saldo                               | Token memindahkan nol; budget tetap                                                                                      |
| C10 | Batch [5, 0, 2], lalu [1, 1, 1]                        | Referral tertunda [6, 1, 3]                                                                                              |
| C11 | Revert `recordBatch`                                   | `NotVerifier`, `StaleEpoch`, `LengthMismatch`, `ReferralWindowClosed`                                                    |
| C12 | Count 900                                              | Tersimpan 500                                                                                                            |
| C13 | A klaim dengan budget 50, owed 10                      | Saldo A +10; tertunda A = 0; paidTo A = 10; budget 40; paid 10                                                           |
| C14 | A klaim dengan budget 5, owed 10                       | Saldo A tetap; tertunda A tetap 5; budget tetap 5                                                                        |
| C15 | Klaim kedua berturut-turut                             | Transfer nol; totals tidak berubah                                                                                       |
| C16 | Bukan promotor klaim; klaim setelah tenggat            | Revert `NotPromoter`, `ClaimWindowClosed`                                                                                |
| C17 | Auditor agregat                                        | Membuka totals; gagal membuka tarif                                                                                      |
| C18 | Auditor penuh                                          | Membuka tarif, dan membuka handle `paidTo` baru setelah klaim berikutnya                                                 |
| C19 | `withdrawRemaining`                                    | Sebelum tenggat `ClaimWindowOpen`; sesudahnya organizer menerima sisa, budget 0; kedua kali `AlreadyWithdrawn`           |
| C20 | Invariant setelah skenario campuran                    | funded − paid − ditarik = budget                                                                                         |
| C21 | Batch dengan 20 promotor                               | Berhasil; catat bahwa mock mungkin tidak menegakkan HCU                                                                  |

## 6. Deploy dan bukti

Tambahkan jaringan di `hardhat.config.ts`:

```ts
bscTestnet: {
  type: 'http',
  chainType: 'l1',
  chainId: 97,
  url: configVariable('BSC_TESTNET_RPC_URL'),
  accounts: [configVariable('BSC_TESTNET_PRIVATE_KEY')],
},
```

Simpan private key di keystore Hardhat, bukan di file. Cek perintah dengan `npx hardhat keystore --help`.

Modul Ignition `ignition/modules/CommissionVault.ts`:

```ts
import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

export default buildModule('CommissionVaultModule', (m) => {
  const token = m.getParameter('token', '0xbD875FBC6048461f703691793049Da082CeF9e78');
  const vault = m.contract('CommissionVault', [token]);
  return { vault };
});
```

Deploy: `npx hardhat ignition deploy --network bscTestnet ignition/modules/CommissionVault.ts`.

Skrip E2E `scripts/e2e-testnet.ts` memakai `@zama-fhe/sdk` dengan viem di Node, mengikuti contoh `node-viem` pada tag `v3.9.2`. Akun: organizer (juga verifier), promotor A, promotor B, auditor, masing-masing dengan tBNB. Langkah: buat kampanye, tambah 2 promotor, shield USDCMock jika perlu, danai, kirim batch, A klaim, beri akses auditor, lalu dekripsi saldo A dan totals. Setiap tx hash dan nilai hasil dekripsi dicatat ke `docs/EVIDENCE.md`.

## 7. Frontend

### 7.1 Rute

| Rute                             | Isi                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `/`                              | Satu kalimat produk, daftar singkat apa yang terenkripsi dan apa yang publik, tombol ke dasbor dan Tampilan publik |
| `/demo`                          | Guided campaign 4 receipt check and altered-copy test. No wallet or live RPC required.                             |
| `/demo/practice`                 | Six manual steps for a new two-wallet test campaign.                                                               |
| `/vision`                        | Disclosed testnet results, proposed pilot, launch conditions and longer-term use cases.                            |
| `/organizer`                     | Daftar kampanye milik akun ini dan form buat kampanye                                                              |
| `/organizer/[id]`                | Tab Promoters, Funding, Verifier, Auditor, Activity                                                                |
| `/promoter` dan `/promoter/[id]` | Link referral, buka nilai, klaim                                                                                   |
| `/auditor` dan `/auditor/[id]`   | Buka totals, dan rincian jika cakupan penuh                                                                        |
| `/public/[id]`                   | Persis yang terlihat publik: alamat, tenggat, jumlah promotor, epoch terakhir, handle, tx hash dengan link BscScan |
| `/e/[id]`                        | Pendaftaran event tiruan berlabel "Mock event"                                                                     |

### 7.2 Membaca data

- Daftar kampanye: baca `campaignCount()`, lalu `campaign(id)` untuk 1 sampai N. Tidak memakai `getLogs` karena RPC publik BSC testnet membatasi rentang log.
- Promotor: `promotersOf(id)` dan `isPromoter(id, account)`.
- Handle: `rateOf`, `pendingReferralsOf`, `paidTo`, `totals`.
- ABI: ekspor dari artifact Hardhat ke `app/src/lib/abi/` dengan skrip `npm run export-abi`. ABI token diambil dari artifact `MockConfidentialToken`, yang memuat fungsi ERC-7984 yang sama.

### 7.3 Integrasi SDK

- Provider: ikuti contoh `react-wagmi` tag `v3.9.2`, dengan preset `bscTestnet` dan relayer `web()`.
- Enkripsi: `useEncrypt().mutateAsync({ values: [{ type: 'euint64', value }], contractAddress, userAddress })` menghasilkan `{ encryptedValues, inputProof }`.
- Gerbang dekripsi: `useHasPermit({ contractAddresses: [VAULT, TOKEN] })` dan `useGrantPermit()`, dipicu klik.
- Dekripsi: `useDecryptValues([{ encryptedValue: handle, contractAddress: VAULT }])`.
- Saldo token: `useConfidentialBalance({ address: TOKEN, account })`.
- Shield USDCMock: `useShield`, dengan peringatan bahwa jumlahnya publik.
- Pendanaan: enkripsi jumlah untuk TOKEN, lalu tulis `confidentialTransferAndCall(VAULT, encryptedValues[0], inputProof, encodeAbiParameters([{ type: 'uint256' }], [id]))` dengan ABI overload 4 argumen. Pakai `useConfidentialTransferAndCall` jika tipe terpasangnya menerima penerima dan `data` arbitrer.

Nama hook di atas diambil dari `dist` paket 3.9.2. Cek ulang tipe sebelum dipakai.

### 7.4 State aksi

`idle → encrypting → awaiting-signature → pending-tx → awaiting-decryption → done`, dengan `error` dari setiap langkah. Setelah receipt, baca ulang handle, lalu dekripsi.

Pesan hasil klaim dibandingkan dari `paidTo` sebelum dan sesudah:

- Berhasil: "Paid 10.00 cUSDCMock."
- Bayar nol: "The campaign budget can't cover this claim yet. Nothing was paid and your referrals are still pending."

### 7.5 Desain

- Inter untuk teks, JetBrains Mono untuk label, alamat dan handle. Kedua font disajikan lokal. Handle disingkat `0x1a2b…9f0e`.
- Teks `#e4dfda` di atas kanvas `#12130f`. Pantulan merah muda hanya pada logo 3D. Kontras minimal WCAG AA.
- Beranda memuat logo WebGL 2 yang bisa diputar, jam lokal, tautan peran dan tombol Explore privacy untuk membuka daftar data terenkripsi dan publik. Tampilkan WebP saat WebGL tidak tersedia (D-038).
- Nilai terenkripsi tampil sebagai ikon gembok, label "Encrypted", dan tombol "Reveal".
- Mobile-first. Satu kolom di layar kecil.
- Kalimat tetap di beranda dan Tampilan publik: "Amounts are encrypted. Addresses and timing are public."

## 8. API pendaftaran dan konsol verifier

### 8.1 Redis

Sejak D-029, satu hash `reg:{campaignId}` juga menyimpan metadata khusus server. Field `@active` berisi reservasi urutan ID, epoch dan daftar digest calldata yang ditandatangani verifier. Nilai kosong berarti reservasi selesai. Field `@epoch:<n>` menyimpan hash transaksi, digest calldata dan digest urutan ID. Seluruh perubahan status memeriksa nilai lama di Redis lewat EVAL lalu memakai satu HSET. Reservasi tidak kedaluwarsa otomatis. Gunakan basis data terpisah per deployment.

| Key                     | Isi                                                                               |
| ----------------------- | --------------------------------------------------------------------------------- |
| `reg:{campaignId}`      | Hash: registrationId → `{ id, promoter, displayName, createdAt, status, epoch? }` |
| `activity:{campaignId}` | List `{ kind, txHash, at }`, tanpa nominal                                        |
| `nonce:{address}`       | Nonce tanda tangan, TTL 10 menit                                                  |

### 8.2 Endpoint

GET pendaftaran juga memulangkan reservasi aktif kepada verifier. POST `/api/registrations/reserve` memerlukan tanda tangan verifier dan memeriksa epoch berikutnya serta tenggat sebelum membuat reservasi. Semua pesan verifier mencantumkan jaringan, vault, kampanye, aksi, dan nonce. Perubahan state juga mengikat parameter permintaan. POST batch memeriksa pengirim, tujuan, event dan digest calldata. Pengulangan konfirmasi identik diterima.

Semua respons handler API memakai `Cache-Control: no-store`. Klien membatasi panggilan API ke origin aplikasi dan menolak pengalihan. Saat sesi verifier berubah, batalkan permintaan yang tertunda, bersihkan cache sesi, dan minta tanda tangan baru. Tutup daftar lama jika server menjawab 401 atau 403.

| Metode dan path                      | Otorisasi                 | Fungsi                                                                                    |
| ------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------- |
| `POST /api/registrations`            | publik, rate limit per IP | Buat pendaftaran `pending`; cek `isPromoter` on-chain; kembalikan `{ id }` saja           |
| `GET /api/registrations?campaignId=` | tanda tangan verifier     | Daftar pendaftaran                                                                        |
| `POST /api/registrations/verify`     | tanda tangan verifier     | `pending` → `verified`                                                                    |
| `POST /api/registrations/batch`      | tanda tangan verifier     | `verified` → `batched` setelah server memeriksa receipt berisi `BatchRecorded(id, epoch)` |
| `POST /api/activity`                 | publik                    | Catat tx hash setelah server memeriksa receipt sukses dan `to` = vault atau token         |
| `GET /api/activity?campaignId=`      | publik                    | Untuk Tampilan publik                                                                     |

Daftar pendaftaran berisi jumlah referral per promotor dalam plaintext. Tanpa tanda tangan verifier, API ini akan membocorkan data yang dilindungi kontrak. Tanda tangan diverifikasi dengan `verifyMessage` dari viem, lalu alamatnya dicocokkan dengan `campaign(id).verifier` on-chain.

### 8.3 Algoritma batch (di browser verifier)

1. Ambil pendaftaran `verified` yang belum `batched`.
2. Baca `promotersOf(id)` dan `lastEpoch` dari kontrak.
3. Urutkan berdasarkan waktu dan ID, hitung `counts[i]` sesuai urutan kontrak, maksimal 500 per promotor dan 1.000 ID total. Sisanya menunggu epoch berikutnya.
4. Enkripsi semua `counts` sebagai `euint32` dalam satu input untuk vault dan alamat verifier.
5. Susun calldata dan reservasi ID, epoch serta digest calldata melalui API sebelum meminta transaksi `recordBatch(id, lastEpoch + 1, encryptedValues, inputProof)`. Simpan hanya hash transaksi di penyimpanan lokal untuk pemulihan.
6. Setelah receipt sukses, kirim `POST /api/registrations/batch` dengan daftar ID, epoch, dan hash transaksi. Jika gagal, muat ulang reservasi dan konfirmasi receipt asli. Enkripsi ulang secara eksplisit hanya untuk daftar dan epoch yang sama bila transaksi ditolak atau revert. Jangan kirim ulang otomatis.

## 9. Struktur repo

```
Automata/
├── AGENTS.md  CLAUDE.md  .cursor/rules/
├── README.md                     (Inggris, untuk juri)
├── PRIVACY.md                    (Inggris: apa yang terenkripsi, siapa membuka, apa yang bocor)
├── contracts/CommissionVault.sol
├── contracts/test/MockConfidentialToken.sol
├── test/CommissionVault.ts
├── ignition/modules/CommissionVault.ts
├── scripts/e2e-testnet.ts
├── scripts/export-abi.ts
├── hardhat.config.ts  package.json  tsconfig.json
├── app/                          (Next.js, package.json sendiri)
│   ├── src/app/...               (rute dan api/)
│   ├── src/lib/abi/              (hasil export-abi)
│   ├── src/lib/                  (contracts.ts, zama.ts, format.ts, registrations.ts)
│   └── src/components/
└── docs/  PRD.md  BLUEPRINT.md  TASKS.md  DECISIONS.md  EVIDENCE.md  HCU.md
```

## 10. Variabel lingkungan

Root (Hardhat, lewat keystore atau env): `BSC_TESTNET_RPC_URL`, `BSC_TESTNET_PRIVATE_KEY`, `ETHERSCAN_API_KEY` (opsional), serta `PROMOTER_A_PRIVATE_KEY`, `PROMOTER_B_PRIVATE_KEY`, `AUDITOR_PRIVATE_KEY` untuk skrip E2E.

App (`app/.env.local`): `NEXT_PUBLIC_CHAIN_ID=97`, `NEXT_PUBLIC_VAULT_ADDRESS`, `NEXT_PUBLIC_TOKEN_ADDRESS`, `NEXT_PUBLIC_UNDERLYING_ADDRESS`, `NEXT_PUBLIC_BSC_RPC_URL`, serta `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` (hanya server).

## 11. Perintah

| Perintah                                                                               | Fungsi                              |
| -------------------------------------------------------------------------------------- | ----------------------------------- |
| `npm run compile`                                                                      | Kompilasi kontrak (`hardhat build`) |
| `npm test`                                                                             | Tes kontrak di mock FHEVM           |
| `npm run lint`                                                                         | ESLint dan Prettier                 |
| `npm run export-abi` (`hardhat run scripts/export-abi.ts`)                             | Salin ABI ke `app/src/lib/abi/`     |
| `npx hardhat ignition deploy --network bscTestnet ignition/modules/CommissionVault.ts` | Deploy vault                        |
| `npx hardhat run scripts/e2e-testnet.ts --network bscTestnet`                          | E2E di BSC testnet                  |
| `cd app && npm run dev`                                                                | Jalankan web app                    |
| `cd app && npm run build && npm run lint && npx tsc --noEmit && npx vitest run`        | Verifikasi app                      |
