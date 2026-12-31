# Pengembangan-Design-Naikmarketing: Backend

API untuk **Design Naikmarketing v2**: akun per user, pembayaran **Midtrans Snap**, aktivasi otomatis,
riwayat prompt di server, voucher, affiliate, dan endpoint admin.

Stack: **Node.js 20+ · Express 4 · Prisma 6 · MySQL 8**.

## Menjalankan di lokal

Butuh Node.js 20.6+ dan MySQL (Laragon / XAMPP).

```bash
npm install
cp .env.example .env          # Windows: copy .env.example .env  → isi ADMIN_PASSWORD & kunci Midtrans
# buat database kosong: design_naikmarketing (utf8mb4)
npm run db:migrate            # buat tabel
npm run db:seed               # paket harga + akun admin
npm run dev                   # http://localhost:3000/api
```

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server development (auto-restart) |
| `npm start` | Server production |
| `npm run db:migrate` | Buat/ubah tabel dari `prisma/schema.prisma` |
| `npm run db:deploy` | Terapkan migrasi di server production |
| `npm run db:seed` | Isi paket harga + admin |
| `npm run db:studio` | Lihat isi database di browser |
| `npm test` | Tes alur API (pakai database `design_naikmarketing_test`, Midtrans disimulasikan) |

### Menghubungkan frontend

Di `.env` frontend: `VITE_API_URL=http://localhost:3000/api`.
Endpoint `/login`, `/user-profile`, `/change-password` mengikuti format yang **sudah dipakai frontend** di `base-app`.

### Midtrans (sandbox)

1. Daftar di https://dashboard.sandbox.midtrans.com → **Settings → Access Keys**, salin Server Key & Client Key ke `.env`.
2. **Settings → Payment → Notification URL** isi `https://<domain-api>/api/payments/midtrans/notification`.
   Untuk lokal pakai tunnel (mis. `ngrok http 3000`).
   Webhook tidak langsung percaya isi notifikasi: status selalu diambil ulang dari API Midtrans.
   Ini juga membuat Server Key berizin terbatas (Snap Checkout: Write, Core API: Read) tetap bisa dipakai,
   karena signature notifikasinya tidak dihitung dari key tersebut.
3. Tanpa webhook pun status tetap ter-update: `GET /api/orders/:code` mengecek langsung ke API Midtrans selama order masih `pending`.
4. Bayar pakai simulator: https://simulator.sandbox.midtrans.com

Di frontend:

```html
<script src="https://app.sandbox.midtrans.com/snap/snap.js" data-client-key="CLIENT_KEY"></script>
```
```js
const r = await fetch(`${API}/checkout`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ product_code: "regular" }) });
const order = await r.json();
window.snap.pay(order.snap_token, {
  onSuccess: () => location.href = `/payment/status?order=${order.order_code}`,
  onPending: () => location.href = `/payment/status?order=${order.order_code}`,
});
// Halaman status: polling GET /api/orders/:code sampai status "paid", lalu ke /app.
// JANGAN aktifkan akun dari onSuccess; aktivasi hanya dari backend.
```

## Alur

```
Daftar (/register) → akun "inactive" + kode OTP 6 angka ke email → POST /email/verify-otp → POST /checkout → popup Snap → bayar
→ Midtrans POST /payments/midtrans/notification → cek signature + nominal + status ke API Midtrans
→ order "paid", komisi affiliate, email → studio terbuka
```

### Verifikasi email (OTP)

- Kode berlaku 10 menit dan maksimal 5 kali salah; setelah itu harus minta kode baru. Database hanya menyimpan hash-nya.
- User yang belum verifikasi tetap bisa login, tapi `/checkout` membalas 403 `EMAIL_NOT_VERIFIED`. Cek `user.email_verified_at` untuk menampilkan halaman input kode.
- Akun yang sudah aktif sebelum fitur ini ada tidak perlu verifikasi.
- Tanpa `SMTP_HOST` (development) kodenya hanya tampil di console server. Di production `SMTP_HOST` wajib diisi.
- `email_sent` di respons daftar bernilai `true` hanya kalau server SMTP menerima emailnya (di `/api/v1`: `data.email_sent`). Kalau `false`, akun tetap dibuat dan kode bisa diminta lagi.
- Kalau gagal, `verification.error` dan `verification.message` menjelaskan penyebabnya. Kirim ulang kode dan lupa password membalas error dengan `code` dan `message` yang sama: 503 `SMTP_NOT_CONFIGURED` (belum diisi), atau 502 `SMTP_AUTH_FAILED`, `SMTP_SSL_ERROR`, `SMTP_HOST_NOT_FOUND`, `SMTP_TIMEOUT`, `SMTP_CONNECTION_FAILED`, `SMTP_RECIPIENT_REJECTED`, `SMTP_SEND_FAILED`.
- Pesan asli dari server SMTP hanya ada di console server (`[mail] ...`), yang juga mengecek SMTP saat start.

## Dokumentasi Swagger

Buka `http://localhost:3000/api/docs`. File OpenAPI 3.1-nya ada di `/api/docs/openapi.json` (bisa diimpor ke Postman).

- Sumbernya di `src/docs/`: `v1.js`, `legacy.js` (API lama dan webhook), `admin.js`, `schemas.js`, dan `examples.js`.
- Endpoint atau field baru harus ikut ditulis di sana. `npm test` gagal kalau ada endpoint yang terlewat, atau kalau request/response di tes tidak sesuai dokumentasi (`test/docs.test.js`, `test/responses.test.js`, `test/spec.js`).
- Contohnya data karangan. Jangan memakai kunci atau data asli.
- Halaman ini tidak tersedia kalau `NODE_ENV=production` (dijawab 404).

## Endpoint (`/api`)

Auth: header `Authorization: Bearer <access_token>`. Body wajib JSON (`Content-Type: application/json`).

Format error selalu sama:

```json
{ "message": "Password harus berisi huruf dan angka.",
  "errors": [{ "field": "password", "message": "Password harus berisi huruf dan angka." }] }
```

| Status | Arti |
|---|---|
| 400 | input tidak valid (pesan bahasa Indonesia, `errors` berisi semua field yang salah) |
| 401 | belum login / token salah / sesi habis |
| 402 | akun belum bayar (`code: "PAYMENT_REQUIRED"`) |
| 403 | email belum diverifikasi (`code: "EMAIL_NOT_VERIFIED"`) / bukan admin / akun diblokir / signature webhook salah |
| 404 | data tidak ditemukan |
| 409 | data dobel (email terdaftar, kode produk/voucher sudah ada, akun sudah aktif) |
| 415 | body bukan JSON |
| 429 | terlalu banyak percobaan (login, daftar, checkout, cek voucher) |

Aturan validasi utama: nama 2-100 huruf/angka; email valid maks 191; password 8-72 karakter berisi huruf **dan** angka;
nomor HP Indonesia (`08…`/`+628…`); kode paket/voucher/referral hanya huruf, angka, `-`, `_`; warna kode hex;
snapshot riwayat berupa objek maks 100 KB; total bayar minimal Rp1.000; harga coret harus lebih besar dari harga;
diskon persen maks 100; tanggal berakhir voucher setelah tanggal mulai; pengaturan admin hanya menerima key yang dikenal.
Server juga mengecek isi `.env` saat start dan menolak jalan kalau ada yang salah.

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/register` | publik | `name, email, password, password_confirmation?, phone?, ref?` → token + `verification: { email_sent, error, message, expires_in, resend_after }`; kode OTP dikirim ke email |
| POST | `/email/verify-otp` | login | `otp` (6 angka) → email terverifikasi. Error `code`: `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LOCKED` |
| POST | `/email/resend-otp` | login | kirim kode baru (jeda 60 detik, maks 5 kode/jam; 429 berisi `retry_after` detik) |
| POST | `/login` | publik | → `{ access_token, token_type, expires_at, user }` (maks 5x/menit) |
| POST | `/logout` | login | cabut token |
| GET / PATCH | `/user-profile` | login | `user.status` (lihat "Status akun"), `user.is_active` |
| POST | `/change-password` | login | `current_password, new_password, new_password_confirmation` |
| POST | `/forgot-password` | publik | kirim link reset ke email; 502 / 503 `SMTP_*` kalau SMTP bermasalah, sama untuk email terdaftar maupun tidak |
| POST | `/reset-password` | publik | `token, password, password_confirmation` |
| GET | `/config` | publik | brand, link, harga, client key Midtrans (pengganti `public/config.js`) |
| GET | `/products` | publik | daftar paket |
| GET | `/recent-purchases` | publik | pembelian terakhir yang asli (email disamarkan) |
| POST | `/vouchers/check` | login | `product_code, voucher_code` → harga akhir |
| POST | `/checkout` | login + email terverifikasi | `product_code, voucher_code?` → `order_code, snap_token, redirect_url, client_key` |
| POST | `/payments/midtrans/notification` | Midtrans | webhook (signature SHA-512) |
| GET | `/orders`, `/orders/:code` | login | riwayat & status order |
| GET / POST / DELETE | `/histories`, `/histories/:id` | sudah bayar | riwayat prompt (format sama dengan localStorage frontend) |
| POST | `/histories/import` | sudah bayar | impor file JSON hasil export lama |
| POST / GET | `/affiliate/join`, `/affiliate/me` | login | kode & link referral, jumlah komisi |
| GET | `/admin/stats` | admin | jumlah user, order, pendapatan; angka order plan di `plan_paid_orders`, `plan_pending_orders`, `plan_revenue` |
| GET / PATCH | `/admin/users`, `/admin/users/:id` | admin | cari user, ubah status dan role. `active` pada akun yang belum verifikasi = emailnya dianggap terverifikasi |
| GET | `/admin/orders` | admin | filter `status`, cari `q` |
| POST | `/admin/orders/:code/mark-paid` | admin | lunas manual |
| GET / POST / PATCH | `/admin/products`, `/admin/vouchers` | admin | kelola paket & voucher |
| GET / PATCH | `/admin/commissions` | admin | status komisi affiliate. Dari order plan: `planOrder: { orderCode, planName }`; dari order lama: `order: { orderCode }`. Yang tidak dipakai bernilai `null` |
| GET / POST / PATCH | `/admin/plans`, `/admin/plans/:id` | admin | kelola plan (`slug` tidak bisa diubah; jumlah pelanggan di `subscribers`) |
| GET | `/admin/plan-orders` | admin | order plan, filter `status`, cari `q` |
| POST | `/admin/plan-orders/:code/mark-paid` | admin | lunas manual: plan aktif, invoice terbit, tagihan Midtrans ditutup |
| GET | `/admin/users/:id` | admin | detail user, langganan, sisa kuota |
| POST | `/admin/users/:id/plan` | admin | ganti plan tanpa pembayaran, body `{ plan_slug }` |
| POST | `/admin/users/:id/quota` | admin | tambah/kurangi kuota, body `{ images, tokens, note }`; user bisa membaca `note` di riwayat pemakaian |
| GET | `/admin/users/:id/usage` | admin | riwayat kuota user |
| GET | `/admin/generations` | admin | pemakaian AI, filter `status`, `service`, `user_id`, cari `q`; tanpa prompt dan hasil |
| GET | `/admin/support/conversations` | admin | daftar live chat per user, filter `status=unread`, cari `q`; `meta.unread` = jumlah percakapan belum dibaca |
| GET / POST | `/admin/support/conversations/:userId/messages` | admin | isi chat dan balas, body `{ body }` |
| PATCH | `/admin/support/conversations/:userId/read` | admin | tandai dibaca sampai pesan tertentu, body `{ last_id }` |
| GET / PUT | `/admin/settings` | admin | brand, link, sosial |

Riwayat dan affiliate di API lama membalas **402** `{ code: "PAYMENT_REQUIRED" }` kalau user belum punya order lunas atau plan berbayar.

### Status akun

Status akun tidak terkait pembayaran. Sudah bayar atau belum dilihat dari order dan langganannya.

| `status` | Arti |
|---|---|
| `inactive` | email belum diverifikasi, belum bisa masuk ke `/api/v1` |
| `active` | email sudah diverifikasi (kode OTP, reset password, atau diaktifkan admin) |
| `suspended` | diblokir admin: semua sesi ditutup dan tidak bisa login |

## Endpoint `/api/v1` (frontend-user)

Dipakai branch `frontend-user` dengan `VITE_API_MOCK=false` dan `VITE_API_URL=http://localhost:3000/api/v1`.
API lama di atas tetap berjalan untuk panel admin.

- Sukses: `{ success: true, data, meta? }`. Gagal: `{ success: false, error: { code, message, details? } }`.
- Login mengembalikan access token 15 menit. Refresh token ada di cookie httpOnly `dnm_refresh` dan diganti setiap kali dipakai. Token dari API lama tidak berlaku di sini.
- Alamat frontend wajib ada di `CORS_ORIGINS`. Di production, frontend dan API harus satu domain induk (mis. `*.naikmarketing.com`) supaya cookie terkirim.
- User baru otomatis mendapat plan Free. Plan berbayar aktif setelah order lunas; habis masa aktif ada tenggang 3 hari, lalu kembali ke Free.
- Webhook Midtrans memakai URL yang sama dengan API lama.

| Path | Keterangan |
|---|---|
| `/public/settings`, `/public/plans` | publik |
| `/auth/register`, `verify-email`, `resend-verification`, `login`, `refresh`, `forgot-password`, `reset-password` | publik |
| `/auth/logout`, `/auth/logout-all`, `/auth/me`, `/me`, `/me/password`, `/me/sessions` | akun dan sesi |
| POST `/me/avatar` | foto profil: multipart, field `file`, JPG/PNG/WebP maks 2 MB |
| `/notifications`, PATCH `/notifications/:id/read`, `/notifications/read-all` | notifikasi; jumlah belum dibaca ada di `meta.unread` |
| GET / POST `/support/messages` | live chat dengan admin, body `{ body }` maks 1000 karakter; pesan lama lewat `?before=<id>` |
| `/services`, `/prompt-histories`, `/prompt-histories/import` | layanan dan riwayat prompt |
| `/usage/summary`, `/usage/history`, `/usage/estimate` | kuota |
| `/generations`, `/:id`, `/:id/cancel`, `/:id/regenerate`, `/:id/assets/:assetId/download` | generate gambar, edit foto, dan teks; galeri |
| `/uploads` | foto produk untuk edit foto (JPG/PNG/WebP, maks 10 MB) → `{ upload_id }` |
| `/billing/subscription`, `orders`, `orders/:code/cancel` | plan dan order |
| POST `/billing/vouchers/check` | `plan_slug, voucher_code` → `subtotal, discount, total` |
| POST `/billing/checkout` | `plan_slug, voucher_code?` → `order_number, status, snap_token, redirect_url` |
| `/billing/invoices`, `/:id`, `/:id/pdf` | invoice dan unduhan PDF |

Voucher plan: satu voucher sekali per akun. Order yang masih menunggu (24 jam) ikut memakai kuota, dan `used` bertambah saat lunas.
Voucher 100% langsung lunas tanpa Midtrans (`status: "paid"`, `snap_token: null`). Total selain Rp0 minimal Rp1.000.

Komisi affiliate: `/auth/register` menerima `ref?` (kode referral; kode yang tidak ada ditolak). Komisi dibuat saat pembelian plan
berbayar pertama user itu lunas, nominalnya tetap (`commission_amount` milik affiliate). Order Rp0 dan kode milik sendiri tidak dapat
komisi. Refund membatalkan komisinya, dan pembelian berikutnya tidak menghasilkan komisi baru.

Notifikasi dibuat saat pembayaran plan lunas, dikembalikan, masa plan habis, hasil generate siap, atau admin membalas live chat (`type: "support"`, satu sampai chat dibuka).
Live chat memakai polling (frontend mengecek tiap 5 detik), bukan WebSocket.
Foto profil disimpan di `UPLOAD_DIR` (default `uploads/`) dan dibuka lewat `APP_URL/uploads/avatars/...`. Di production, `APP_URL` harus alamat publik API dan foldernya tidak boleh terhapus saat deploy.

### Generate AI

- Penyedia: OpenAI kalau `OPENAI_API_KEY` diisi. Kalau kosong, Cloudflare Workers AI (`CLOUDFLARE_ACCOUNT_ID` dan `CLOUDFLARE_API_TOKEN`).
- Cloudflare punya jatah gratis harian (sekitar 95 gambar 1024x1024, dipakai bersama semua user, reset 07.00 WIB). Pilihan kualitas tidak berpengaruh, dan tulisan di dalam gambar sering salah eja.
- Kuota user dipotong di awal dan dikembalikan kalau gagal, ditolak, atau terputus lebih dari 5 menit.
- Hasil disimpan di `UPLOAD_DIR/generations`. Penghapusan otomatis sesuai `gallery_retention_days` belum ada.

- `type`: `image`, `image_edit` (wajib `upload_ids`), atau `text`. Untuk dua yang terakhir frontend hanya mengirim `input`, jadi prompt disusun di `src/prompts/`, salinan dari `src/features/studio/prompts/` di branch `frontend-user`. Kalau prompt di sana berubah, salin ulang.
- Foto produk disimpan di `UPLOAD_DIR/products` dan tidak bisa dibuka lewat URL.
- Filter keamanan Cloudflare kadang menahan gambar yang wajar, jadi permintaannya diulang sekali.
- Generate teks memakai sekitar 1.300–1.600 token, sedikit di atas perkiraan 1.100 yang ditampilkan; yang dipotong adalah pemakaian sebenarnya.

## Struktur

```
prisma/schema.prisma   tabel database
prisma/seed.js         data awal
src/server.js          start server
src/app.js             middleware, routing, error handler
src/config.js          baca .env
src/routes/            auth, payments (produk/checkout/webhook/order), histories, public, affiliate, admin
src/routes/v1/         API untuk frontend-user
src/docs/              dokumentasi Swagger (/api/docs)
src/services/          logika order & pengaturan
src/lib/               midtrans, openai, cloudflare, mailer, prisma, token, validasi
src/middleware/auth.js requireAuth / requireActive / requireAdmin
test/api.test.js       tes alur end-to-end API lama
test/v1.test.js        tes alur end-to-end /api/v1
test/support.test.js   tes live chat
```

## Belum dikerjakan

- Pencairan saldo affiliate (payout).
- Hapus otomatis galeri lama dan foto produk yang sudah tidak dipakai.
- Halaman panel admin untuk live chat (endpoint-nya sudah ada).
- Halaman panel admin untuk plan, order plan, kuota user, dan pemakaian AI (endpoint-nya sudah ada).
- Halaman frontend: daftar, input kode OTP, checkout, status pembayaran, akun, lupa/reset password (tim frontend).
