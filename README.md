# Pengembangan-Design-Naikmarketing: Frontend Admin

Panel admin **Design Naikmarketing** (PIC: Satria).
Semua data diambil langsung dari API backend (branch `backend`), tanpa data dummy.

Stack: **React 18 · Vite 5 · React Router 6 · TanStack Query & Table · Axios · Zustand · Tailwind CSS 3 · React Hook Form + Zod**.

## Menjalankan di lokal

Butuh Node.js 20+ dan backend yang sudah jalan di `http://localhost:3000` (lihat README branch `backend`).

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run dev               # http://localhost:5175
```

Login pakai akun dengan role `admin` (akun dari `npm run db:seed` di backend). Akun role `user` ditolak.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server development di port 5175 |
| `npm run build` | Build production ke `dist/` |
| `npm run preview` | Coba hasil build |
| `npm run lint` | Cek ESLint |
| `npm run format` | Rapikan kode dengan Prettier |

## Variabel environment

| Nama | Contoh | Keterangan |
|---|---|---|
| `VITE_API_URL` | `/api` | Alamat API. Saat development `/api` diteruskan oleh proxy Vite ke backend, jadi `CORS_ORIGINS` backend tidak perlu diubah. Production: URL lengkap, mis. `https://api-designer.naikmarketing.com/api` |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Tujuan proxy `/api` saat `npm run dev` |
| `VITE_IDLE_TIMEOUT_MINUTES` | `30` | Sesi admin berakhir otomatis setelah tidak ada aktivitas |

Untuk production, tambahkan domain panel admin ke `CORS_ORIGINS` di `.env` backend.

## Modul & endpoint

| Halaman | Route | Endpoint backend |
|---|---|---|
| Login | `/login` | `POST /login`, `POST /logout`, `GET /user-profile` |
| Dashboard | `/dashboard` | `GET /admin/stats`, `/admin/users`, `/admin/orders`, `/admin/plan-orders`, `/admin/plans`, `/admin/generations`. Estimasi biaya AI menunggu harga token dari backend |
| User | `/users` | `GET /admin/users`, `PATCH /admin/users/:id` (aktifkan, blokir, jadikan/cabut admin) |
| Detail user | `/users/:id` | `GET /admin/users/:id`, `GET /admin/users/:id/usage`, `POST /admin/users/:id/plan`, `POST /admin/users/:id/quota` |
| Transaksi plan | `/orders` | `GET /admin/plan-orders`, `POST /admin/plan-orders/:code/mark-paid` |
| Transaksi paket | `/orders/products` | `GET /admin/orders`, `POST /admin/orders/:code/mark-paid` |
| Plan & Kuota | `/plans` | `GET/POST /admin/plans`, `PATCH /admin/plans/:id` |
| Pemakaian AI | `/generations` | `GET /admin/generations` |
| Paket | `/products` | `GET/POST /admin/products`, `PATCH /admin/products/:id` |
| Voucher | `/vouchers` | `GET/POST /admin/vouchers`, `PATCH /admin/vouchers/:id` |
| Komisi Affiliate | `/commissions` | `GET /admin/commissions`, `PATCH /admin/commissions/:id` |
| Pengaturan umum | `/settings/general` | `GET/PUT /admin/settings`. Maintenance, pendaftaran, dan kontak menunggu endpoint backend |
| Pengaturan pembayaran | `/settings/payment` | `GET /v1/public/settings` (hanya lihat). Ubah konfigurasi menunggu endpoint backend |
| Pengaturan AI, email | `/settings/ai`, `/settings/email` | Menunggu endpoint backend (kolom terkunci) |
| Akun saya | `/account` | `POST /change-password` |

Fitur pendukung:

- Tabel memakai paginasi server (`?page=&per_page=`), pencarian dengan jeda 400 ms, dan filter tersimpan di query string URL.
- Aksi berisiko (blokir, ubah role, tandai lunas, nonaktifkan paket/voucher, ubah status komisi) memakai dialog konfirmasi.
- Sesi berakhir otomatis setelah 30 menit tanpa aktivitas.
- Validasi form sama dengan aturan Zod di backend; error per field dari backend ditampilkan di field yang bersangkutan.
- State loading, kosong, dan error di setiap halaman; tema gelap/terang; tampilan responsif.

## Catatan teknis

Panel ini mengikuti endpoint yang tersedia di backend (branch `backend`).

- Backend memakai satu token akses (berlaku `TOKEN_TTL_DAYS`) tanpa refresh token, jadi token disimpan di `sessionStorage` (hilang saat tab ditutup).
- `GET /admin/products`, `/admin/vouchers`, dan `/admin/commissions` mengembalikan field camelCase (`isActive`, `strikePrice`), berbeda dari endpoint lain yang snake_case. Panel sudah menyesuaikan.
- `GET /admin/commissions` tidak mengirim `meta.total`, jadi paginasinya memakai tombol sebelumnya/berikutnya.
- Warna dan token tema disalin dari `src/index.css` branch `frontend-user` (aksen `#1F108E`, default tema terang).

## Struktur

```
src/
  api/          axios client (token, error), endpoint auth & admin
  app/          App (QueryClient), router, guard login admin
  components/   layout (sidebar, header) dan ui (tabel, modal, form, badge, toast)
  features/     halaman per modul: auth, dashboard, users, orders, plans, generations, products, vouchers, commissions, settings
  hooks/        useListParams (filter di URL), useDebounce, useIdleLogout
  lib/          format Rupiah/tanggal, label status, helper form
  stores/       Zustand: sesi admin, tema, toast
```
