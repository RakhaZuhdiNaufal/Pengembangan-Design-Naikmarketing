import { useEffect, useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';
import GlowOrb from '../primitives/GlowOrb.jsx';

import { CONFIG } from '../../config.js';
const CTA_HREF = CONFIG.paymentUrl;

// Kuota dinamis
function useKuota() {
  const [value, setValue] = useState(68);
  useEffect(() => {
    try {
      const KEY_VAL = 'dnm_kuota_value';
      const KEY_DAY = 'dnm_kuota_last_day';
      const KEY_DL  = 'dnm_kuota_last_deadline';
      const today   = new Date().toISOString().slice(0, 10);
      const deadline= window.sessionStorage?.getItem('dnm_deadline');

      let v = parseInt(localStorage.getItem(KEY_VAL) || '68', 10);
      const lastDay = localStorage.getItem(KEY_DAY);
      const lastDl  = localStorage.getItem(KEY_DL);

      // Reset siklus
      if (deadline && lastDl && deadline !== lastDl) {
        v = 88 + Math.floor(Math.random() * 11);
      }
      if (deadline) localStorage.setItem(KEY_DL, deadline);

      // Naik harian
      if (lastDay !== today) {
        v = Math.min(v + 1, 98);
        localStorage.setItem(KEY_DAY, today);
      }

      localStorage.setItem(KEY_VAL, String(v));
      setValue(v);
    } catch {}
  }, []);
  return value;
}

const INCLUDED = [
  '12 mode kreatif (Banner, Carousel, 9 Feed Konsisten, Thumbnail, Ads, Copy, Face Card, Menu F&B)',
  '4 Affiliate Tools (Logo, Try-On, Review, Storyboard)',
  '48+ kategori preset + 9 template Menu F&B siap pakai',
  'Unlimited render, tanpa kuota harian',
  'Multi-format output (1:1 · 9:16 · 16:9 · 4:5 · A4)',
  'Update mode & kategori baru, selamanya',
  'Akses dashboard via email kamu',
];

const STARTER = [
  '3 mode inti: Banner, Thumbnail, dan Copy',
  '48+ kategori preset siap pakai',
  'Unlimited render, tanpa kuota harian',
  'Multi-format output (1:1 · 9:16 · 16:9 · 4:5 · A4)',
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
function KartuHarga({ sorot, nama, chip, strike, harga, satuan, ringkas, fitur, cta, ctaHref, catatan, children }) {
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
          {fitur.map((f) => (
            <li key={f} className={`flex items-start gap-2.5 text-sm ${sorot ? 'text-white/90' : 'text-text'}`}>
              <Check
                className={`w-4 h-4 mt-0.5 shrink-0 ${sorot ? 'text-white' : 'text-accent'}`}
                strokeWidth={2.5}
              />
              {f}
            </li>
          ))}
        </ul>
      </div>

      {/* mt-auto menahan tombol di dasar, supaya dua kartu rata bawah */}
      <div className="mt-auto pt-8">
        {children}
        <a
          href={ctaHref}
          target="_blank"
          rel="noreferrer"
          className={`w-full flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold transition-colors ${
            sorot
              ? 'bg-white text-[var(--accent)] hover:bg-white/90'
              : 'bg-accent text-white hover:opacity-90'
          }`}
        >
          {cta}
          <ArrowRight className="w-4 h-4" />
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
  const kuota = useKuota();
  const strikeNum = toNum(CONFIG.priceStrike);
  const priceNum = toNum(CONFIG.price);
  const discount = strikeNum > 0 && priceNum > 0 && priceNum < strikeNum
    ? Math.round((1 - priceNum / strikeNum) * 100)
    : null;

  return (
    <section id="harga" className="relative py-24 overflow-hidden">
      <GlowOrb size={580} color="rgba(var(--accent-rgb),0.18)" className="left-1/2 -translate-x-1/2 top-10" />

      <div className={`relative mx-auto px-4 sm:px-6 ${CONFIG.showResellerTier ? 'max-w-6xl' : 'max-w-4xl'}`}>
        <div className="text-center reveal">
          <h2 className="h-section">
            Akses penuh, <span className="text-grad-red">satu kali bayar</span>
            <br />Selamanya
          </h2>
          <p className="mt-4 text-text-mut leading-relaxed max-w-xl mx-auto text-balance">
            Harga naik tiap batch. Begitu kuota batch ini penuh, harganya jadi
            Rp {CONFIG.priceStrike} dan tidak turun lagi.
          </p>
        </div>

        <div className={`mt-12 grid gap-6 items-stretch ${CONFIG.showResellerTier ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          <div className="reveal reveal-d1 h-full">
            <KartuHarga
              nama="Starter"
              strike={CONFIG.starterStrike}
              harga={CONFIG.starterPrice}
              satuan="Sekali bayar, akses selamanya"
              ringkas="Buat yang cuma butuh visual harian: banner jualan, thumbnail, dan copy iklan, tanpa fitur lanjutan."
              fitur={STARTER}
              cta="Ambil Starter"
              ctaHref={CONFIG.starterPaymentUrl || CTA_HREF}
              catatan="Transfer · QRIS · OVO · Gopay · Dana"
            />
          </div>

          <div className="reveal reveal-d2 h-full">
            <KartuHarga
              sorot
              nama="Early Access"
              chip={discount !== null ? `Hemat ${discount}%` : null}
              strike={CONFIG.priceStrike}
              harga={CONFIG.price}
              satuan="Sekali bayar, akses selamanya"
              ringkas={`${CONFIG.brandName} menyesuaikan gaya visualnya dengan karakter produkmu, dari minimalis sampai luxury, dengan hasil setara karya designer profesional.`}
              fitur={INCLUDED}
              cta="Klaim Early Access"
              ctaHref={CTA_HREF}
              catatan="Transfer · QRIS · OVO · Gopay · Dana"
            >
              {/* Sisa kuota batch */}
              <div className="mb-6">
                <div className="flex items-center justify-between text-[10px] mono uppercase tracking-widest text-white/75 mb-2">
                  <span>kuota batch 1</span>
                  <span>{kuota} / 100 terisi</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-700"
                    style={{ width: `${kuota}%` }}
                  />
                </div>
                <div className="mt-2.5 text-[10px] mono uppercase tracking-widest text-white text-center">
                  Sisa {Math.max(100 - kuota, 0)} slot sebelum harga naik
                </div>
              </div>
            </KartuHarga>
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
                ctaHref={CONFIG.resellerPaymentUrl}
                catatan="File + panduan lengkap"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
