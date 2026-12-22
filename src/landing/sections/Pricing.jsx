import { useState } from 'react';
import { Check, Lock } from 'lucide-react';

// Daftar fitur dipotong supaya kartu tidak kepanjangan; sisanya dilihat setelah beli.
const MAKS_FITUR = 4;
import GlowOrb from '../primitives/GlowOrb.jsx';

import { CONFIG } from '../../config.js';
// Hanya paket yang punya baris di tabel products yang boleh lewat Snap.
// Sekarang itu "regular" dan "reseller". Starter dan opsi bulanan belum
// ada produknya, jadi tombolnya tetap ke link luar — mengarahkannya ke
// /checkout berarti menagih harga paket penuh.
const CHECKOUT = '/checkout';
const LINK_LUAR = CONFIG.paymentUrl;

const INCLUDED = [
  '12 mode kreatif, dari Banner sampai Menu F&B',
  '4 Affiliate Tools',
  '48+ kategori preset siap pakai',
  'Unlimited render, tanpa kuota harian',
  'Multi-format output',
  'Update mode & kategori baru, selamanya',
  'Akses dashboard via email kamu',
];

const STARTER = [
  '3 mode inti: Banner, Thumbnail, Copy',
  '48+ kategori preset siap pakai',
  'Unlimited render, tanpa kuota harian',
  'Multi-format output',
  'Akses dashboard via email kamu',
];

const RESELLER = [
  'File website lengkap + sistem login & akses tools member, siap upload',
  'Rebrand bebas: nama, logo, warna, harga, link pembayaran sendiri',
  'Jual ulang sepuasnya, 100% keuntungan jadi milikmu',
  'Login pelanggan pakai Google Spreadsheet, tanpa biaya bulanan',
  'Panduan setup lengkap + tool ganti password, tanpa coding',
  'Semua mode dan Affiliate Tools, termasuk update ke depan',
];

const toNum = (s) => parseInt(String(s).replace(/\D/g, ''), 10) || 0;

/** Satu kartu harga. `sorot` = kartu utama berlatar accent. */
function KartuHarga({ sorot, nama, chip, strike, harga, satuan, ringkas, fitur, cta, ctaHref, catatan }) {
  const mut = sorot ? 'text-white/75' : 'text-text-mut';
  const garis = sorot ? 'border-white/20' : 'border-border';
  return (
    <div
      className={`flex flex-col rounded-2xl p-7 sm:p-8 h-full ${
        sorot
          ? 'bg-accent text-white shadow-[0_30px_80px_-24px_rgba(var(--accent-rgb),0.6)]'
          : 'bg-bg-panel border border-border'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className={`text-base font-bold ${sorot ? 'text-white' : 'text-text'}`}>{nama}</h3>
        {chip && (
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] mono uppercase tracking-widest font-bold ${
              sorot ? 'bg-white/15 text-white' : 'bg-accent-sm text-accent'
            }`}
          >
            {chip}
          </span>
        )}
      </div>

      <div className="mt-6">
        {strike && <div className={`text-sm line-through mono ${mut}`}>Rp {strike}</div>}
        <div className={`text-4xl sm:text-5xl font-black leading-none ${sorot ? 'text-white' : 'text-text'}`}>
          Rp {harga}
        </div>
        <div className={`mt-2 text-sm ${mut}`}>{satuan}</div>
      </div>

      <div className={`mt-7 pt-6 border-t ${garis}`}>
        <div className={`text-[10px] mono uppercase tracking-widest ${mut}`}>Fitur</div>
        <p className={`mt-2 text-sm leading-relaxed ${mut}`}>{ringkas}</p>

        <ul className="mt-5 space-y-2.5">
          {fitur.slice(0, MAKS_FITUR).map((f) => (
            <li key={f} className={`flex items-start gap-2.5 text-sm ${sorot ? 'text-white/90' : 'text-text'}`}>
              <Check
                className={`w-4 h-4 mt-0.5 shrink-0 ${sorot ? 'text-white' : 'text-accent'}`}
                strokeWidth={2.5}
              />
              {f}
            </li>
          ))}
          {fitur.length > MAKS_FITUR && (
            <li className={`flex items-start gap-2.5 text-sm ${mut}`}>
              <Lock className={`w-4 h-4 mt-0.5 shrink-0 ${mut}`} strokeWidth={2.5} />
              +{fitur.length - MAKS_FITUR} fitur lain, kebuka setelah beli
            </li>
          )}
        </ul>
      </div>

      {/* mt-auto menahan tombol di dasar, supaya dua kartu rata bawah */}
      <div className="mt-auto pt-8">
        <a
          href={ctaHref}
          {...(String(ctaHref || '').startsWith('/')
            ? {}
            : { target: '_blank', rel: 'noreferrer' })}
          className={`w-full flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold transition-colors ${
            sorot
              ? 'bg-white text-[var(--accent)] hover:bg-white/90'
              : 'bg-accent text-white hover:opacity-90'
          }`}
        >
          {cta}
        </a>
        {catatan && (
          <div className={`mt-3 text-center text-[10px] mono uppercase tracking-widest ${mut}`}>
            {catatan}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Pricing() {
  const [periode, setPeriode] = useState('tahunan');
  const tahunan = periode === 'tahunan';

  const strikeNum = toNum(CONFIG.priceStrike);
  const priceNum = toNum(CONFIG.price);
  const discount = strikeNum > 0 && priceNum > 0 && priceNum < strikeNum
    ? Math.round((1 - priceNum / strikeNum) * 100)
    : null;

  const satuan = tahunan ? 'Dibayar per tahun' : 'Dibayar per bulan';

  return (
    <section id="harga" className="relative py-24 overflow-hidden">
      <GlowOrb size={580} color="rgba(var(--accent-rgb),0.18)" className="left-1/2 -translate-x-1/2 top-10" />

      <div className={`relative mx-auto px-4 sm:px-6 ${CONFIG.showResellerTier ? 'max-w-6xl' : 'max-w-4xl'}`}>
        <div className="text-center reveal">
          <h2 className="h-section">
            Akses penuh, <span className="text-grad-red">harga terjangkau</span>
          </h2>
          <p className="mt-4 text-text-mut leading-relaxed max-w-3xl mx-auto">
            Pilih paket sesuai kebutuhanmu.
          </p>

          <div className="mt-7 inline-flex p-1 rounded-full bg-bg-panel border border-border">
            {['bulanan', 'tahunan'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriode(p)}
                aria-pressed={periode === p}
                className={`px-5 py-2 rounded-full text-sm font-bold capitalize transition-colors ${
                  periode === p ? 'bg-accent text-white' : 'text-text-mut hover:text-text'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className={`mt-12 grid gap-6 items-stretch ${CONFIG.showResellerTier ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          <div className="reveal reveal-d1 h-full">
            <KartuHarga
              nama="Starter"
              strike={tahunan ? CONFIG.starterStrike : null}
              harga={tahunan ? CONFIG.starterPrice : CONFIG.starterPriceMonthly}
              satuan={satuan}
              ringkas="Buat yang cuma butuh visual harian: banner jualan, thumbnail, dan copy iklan, tanpa fitur lanjutan."
              fitur={STARTER}
              cta="Ambil Starter"
              ctaHref={
                (tahunan ? CONFIG.starterPaymentUrl : CONFIG.starterMonthlyPaymentUrl) || LINK_LUAR
              }
            />
          </div>

          <div className="reveal reveal-d2 h-full">
            <KartuHarga
              sorot
              nama="Early Access"
              chip={tahunan && discount !== null ? `Hemat ${discount}%` : null}
              strike={tahunan ? CONFIG.priceStrike : null}
              harga={tahunan ? CONFIG.price : CONFIG.priceMonthly}
              satuan={satuan}
              ringkas={`${CONFIG.brandName} menyesuaikan gaya visualnya dengan karakter produkmu, dari minimalis sampai luxury, dengan hasil setara karya designer profesional.`}
              fitur={INCLUDED}
              cta="Klaim Early Access"
              ctaHref={tahunan ? CHECKOUT : CONFIG.priceMonthlyPaymentUrl || LINK_LUAR}
            />
          </div>

          {CONFIG.showResellerTier && (
            <div className="reveal reveal-d3 h-full">
              <KartuHarga
                nama="Lisensi Reseller"
                chip="Profit 100%"
                strike={CONFIG.resellerStrike}
                harga={CONFIG.resellerPrice}
                satuan="Sekali bayar, hak jual kembali"
                ringkas="Punya produk digital sendiri: rebrand bebas, jual ulang sepuasnya, dan seluruh keuntungan jadi milikmu."
                fitur={RESELLER}
                cta="Ambil Lisensi Reseller"
                ctaHref={`${CHECKOUT}?paket=reseller`}
                catatan="File + panduan lengkap"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
