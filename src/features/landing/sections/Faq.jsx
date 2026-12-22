import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CONFIG } from '../../../config.js';

// Disusun 5W1H: apa, siapa, kapan, di mana, kenapa, bagaimana.
const FAQS = [
  {
    q: `Apa itu ${CONFIG.brandName}?`,
    a: `Studio desain otomatis. Kamu isi brief singkat, engine yang menyusun komposisi, tipografi, dan warnanya. Hasilnya visual siap upload, tanpa perlu membuka editor.`,
  },
  {
    q: 'Siapa yang cocok memakainya?',
    a: 'Pemilik usaha, admin sosial media, afiliator, dan siapa pun yang butuh visual rutin tanpa menyewa desainer. Tidak perlu latar belakang desain.',
  },
  {
    q: 'Kapan hasilnya bisa dipakai?',
    a: 'Dalam hitungan detik setelah brief dikirim. Tidak ada antrean revisi. Jumlah gambar per hari mengikuti plan yang kamu pilih.',
  },
  {
    q: 'Di mana desainnya bisa dipakai?',
    a: 'Feed 1:1, story dan reels 9:16, thumbnail 16:9, sampai bahan iklan 4:5. Semuanya bebas dipakai untuk keperluan komersial, termasuk cetak.',
  },
  {
    q: 'Kenapa tidak pakai Canva atau Photoshop saja?',
    a: 'Keduanya editor: kamu yang harus tahu desain dan mengatur layer satu per satu. Di sini kamu cukup menjelaskan produkmu, sisanya dikerjakan otomatis.',
  },
  {
    q: 'Bagaimana cara mulai memakainya?',
    a: 'Daftar dengan email, buka tautan verifikasi yang kami kirim, lalu masuk. Plan berbayar aktif otomatis begitu pembayaran terkonfirmasi.',
  },
];

export default function Faq() {
  const [open, setOpen] = useState(0);

  return (
    <section id="faq" className="relative py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-[1fr_2fr] gap-10 lg:gap-16">
        {/* font-serif = stack bawaan Tailwind, tidak nambah webfont */}
        <h2 className="h-display font-serif italic reveal self-start">FAQ</h2>

        <div className="reveal reveal-d2 divide-y divide-border border-t border-b border-border">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={i}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  aria-expanded={isOpen}
                  className="w-full py-5 flex items-center justify-between gap-6 text-left group"
                >
                  <span className="text-base sm:text-lg font-bold text-text">{f.q}</span>
                  <span className="shrink-0 text-text-mut group-hover:text-text transition-colors">
                    {isOpen ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                  </span>
                </button>
                <div
                  className="grid transition-all duration-300"
                  style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <p className="pb-6 pr-10 text-sm text-text-mut leading-relaxed">{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
