# Design Naikmarketing: Frontend User

Aplikasi pelanggan: landing page, akun, studio 12 layanan desain, generate gambar dan teks dengan AI, galeri, kuota, dan pembayaran plan lewat Midtrans Snap.

Stack: React 18, Vite 5, Tailwind CSS 3, React Router 6, TanStack Query 5, Axios, Zustand, React Hook Form + Zod.

## Menjalankan project

Butuh Node.js 18 atau lebih baru.

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev              # http://localhost:5174
```

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server development |
| `npm run build` | Build produksi ke folder `dist/` |
| `npm run lint` | ESLint, gagal kalau ada satu peringatan pun |
| `npm test` | Tes alur API dan izin plan |

## Environment

| Variabel | Isi |
|---|---|
| `VITE_API_URL` | Alamat API, termasuk `/api/v1` |
| `VITE_API_MOCK` | `true` memakai data contoh di browser tanpa backend. Wajib `false` di produksi |
| `VITE_SNAP_DEMO_URL` | Opsional, hanya mode demo: server lokal untuk transaksi Snap sandbox, email kode OTP, dan gambar AI. Kosong = semuanya memakai data contoh |

Jangan menaruh kunci rahasia di `VITE_*`: semua nilainya ikut terkirim ke browser. Client key Midtrans datang dari `GET /public/settings`.

### Mode demo (`VITE_API_MOCK=true`)

Dipakai selama endpoint `/api/v1` belum siap. Bentuk responsnya mengikuti kontrak API di spesifikasi. Datanya tersimpan di localStorage; hapus key `dnm_mock_db_v1` untuk mengulang dari awal. Akun contoh ada di `src/api/mock/fixtures.js`. Tombol "Mode demo" di kanan bawah berisi pengganti kotak masuk email.

Yang ditiru, bukan sungguhan: gambar hasil (diambil dari contoh di landing page), teks copywriting, email, dan pembayaran.

## Struktur folder

```
src/
  api/          instance Axios, interceptor token, fungsi per modul, mock/
  app/          router, provider, penjaga halaman
  features/
    auth/           masuk, daftar, verifikasi, reset password
    studio/         StudioApp, modes/ (form), prompts/ (penyusun prompt), data/
    generations/    tombol generate, status, galeri, detail
    billing/        harga, checkout, hasil pembayaran, invoice
    notifications/  lonceng dan daftar notifikasi
    profile/        profil dan keamanan
    landing/        landing page dan showcase
  components/   komponen UI bersama
  hooks/        useAuth, useQuota, usePlanAccess, useGenerationStatus, useHistory
  stores/       Zustand: token di memori dan state UI
```

## Aturan yang perlu dijaga

- `features/studio/prompts/` adalah logika inti; hasil prompt tidak boleh berubah.
- Access token hanya di memori. Refresh token ada di cookie httpOnly milik backend.
- Status pembayaran selalu dibaca dari `GET /billing/orders/:orderNumber`, bukan dari callback Snap.
- Nama brand, logo, warna aksen, dan harga plan datang dari API. `src/config.js` hanya cadangan.

## Cara menambah layanan

1. Opsi di `features/studio/data/`, penyusun prompt di `prompts/`, form di `modes/`
2. Daftarkan di `data/services.js`, `StudioApp.jsx`, `StatusBar.jsx`, dan `PromptPanel.jsx`
