import GlowOrb from '../primitives/GlowOrb.jsx';
import { CONFIG } from '../../../config.js';

const STEPS = [
  {
    title: 'Isi brief 30 detik',
    body: 'Pilih kategori industri, isi nama produk, headline, dan warna brand. Tidak ada form panjang yang bikin males.',
  },
  {
    title: 'Engine racik visualnya',
    body: `${CONFIG.brandName} otomatis menyusun komposisi, lighting, typography, dan color grading — semua dipetakan presisi.`,
  },
  {
    title: 'Design jadi, tinggal upload',
    body: 'Visualmu lahir dalam hitungan detik — siap pasang ke feed, story, thumbnail, atau bahan iklan.',
  },
];

export default function HowItWorks() {
  return (
    <section id="cara" className="relative pt-20 pb-0 overflow-hidden">
      <GlowOrb size={500} color="rgba(var(--accent-rgb),0.10)" className="right-[-180px] top-20" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <ol className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="reveal flex flex-col gap-2 py-6 first:pt-0 last:pb-0
                         md:py-0 md:px-8 md:first:pl-0 md:last:pr-0"
              style={{ animationDelay: `${i * 120}ms` }}
            >
              <h3 className="text-xl font-semibold text-text">{s.title}</h3>
              <p className="text-sm text-text-mut leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
