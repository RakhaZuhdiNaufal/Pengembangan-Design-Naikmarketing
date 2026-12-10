# Design Naikmarketing

Studio *prompt generator* untuk desain (banner, thumbnail, typography ads, carousel, menu F&B, face card, dan alat affiliate). Website ini **tidak membuat gambar**: user mengisi form, lalu prompt hasilnya disalin ke ChatGPT atau tool AI lain.

Stack: React 18, Vite 5, Tailwind CSS 3.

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
| `npm run preview` | Menjalankan hasil build secara lokal |

## Halaman

- `/` : landing page (`src/landing/`)
- `/app` atau `#/app` : aplikasi studio (`src/StudioApp.jsx`), perlu login

## Struktur folder

```
src/
  StudioApp.jsx    shell aplikasi studio (sidebar, form, preview, prompt)
  modes/           form untuk tiap mode desain
  prompts/         builder prompt untuk tiap mode (logika utama)
  data/            opsi dropdown dan preset demo
  components/      komponen UI bersama
  context/         state global: auth, history, theme
  auth/            logika login (API Laravel lewat VITE_API_URL)
  landing/         landing page: sections, primitives, data galeri
public/
  config.js        konfigurasi runtime: brand, harga, link (bisa diubah tanpa build)
  PANDUAN-SETUP.txt  panduan mengisi config.js
  landing/         gambar untuk landing page dan demo
```

## Cara menambah mode baru

Ikuti pola mode yang sudah ada:

1. Opsi dropdown di `src/data/`
2. Builder prompt di `src/prompts/`
3. Form di `src/modes/`
4. Daftarkan modenya di `src/StudioApp.jsx`, `src/components/Sidebar.jsx`, `src/components/StatusBar.jsx`, dan `src/components/PromptPanel.jsx` (cari id mode yang sudah ada, misalnya `gridfeed`, sebagai contoh)

## Catatan

- Konfigurasi runtime dibaca dari `window.__DNM_CONFIG` (`public/config.js`). Nilai default ada di `src/config.js`.
- Key localStorage memakai prefix `dnm_`. Script di `index.html` memindahkan key lama `af_*` ke `dnm_*` supaya data user lama tetap ada.
- Script `npm run gen:images` merujuk ke folder `scripts/` yang tidak disertakan, jadi script ini belum bisa dipakai.
- Komentar di kode sengaja dibuat singkat, hanya sebagai label.
