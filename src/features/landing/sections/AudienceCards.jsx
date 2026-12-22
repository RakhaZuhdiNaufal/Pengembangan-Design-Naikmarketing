import { Wand2, Palette, Infinity as InfinityIcon, Clock, Layers3, RefreshCw } from 'lucide-react';
import { CONFIG } from '../../../config.js';

const ALASAN = [
  {
    icon: Wand2,
    title: 'Tanpa skill desain',
    body: 'Isi brief singkat, engine yang menyusun komposisi, lighting, dan typography-nya.',
  },
  {
    icon: Palette,
    title: 'Hasil setara designer',
    body: 'Dilatih membaca karakter desain commercial-grade, bukan template yang tinggal ganti teks.',
  },
  {
    icon: Clock,
    title: 'Selesai dalam hitungan detik',
    body: 'Tidak ada antre revisi tiga hari. Brief pagi, visual siap pasang menit itu juga.',
  },
  {
    icon: InfinityIcon,
    title: 'Mulai gratis, upgrade nanti',
    body: 'Tanpa langganan bulanan dan tanpa biaya tersembunyi setelah pembelian.',
  },
  {
    icon: RefreshCw,
    title: 'Render tanpa batas',
    body: 'Coba sebanyak yang kamu mau sampai dapat yang pas, sesuai kuota planmu.',
  },
  {
    icon: Layers3,
    title: 'Siap untuk semua kanal',
    body: 'Feed, story, thumbnail, sampai bahan iklan, langsung dalam rasio yang benar.',
  },
];

export default function AudienceCards() {
  return (
    <section id="kenapa" className="relative py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mx-auto text-center reveal">
          <h2 className="h-section">
            Kenapa pakai <span className="text-grad-red">{CONFIG.brandName}</span>
          </h2>
          <p className="mt-3 text-text-mut leading-relaxed">
            Enam alasan yang bikin orang berhenti cari jasa desain.
          </p>
        </div>

        {/* gap-px di atas latar border = garis rambut antar sel, tanpa border ganda */}
        <div className="reveal reveal-d2 mt-10 rounded-2xl overflow-hidden border border-border bg-border grid sm:grid-cols-2 lg:grid-cols-3 gap-px items-stretch">
          {ALASAN.map((a) => {
            const Icon = a.icon;
            return (
              <article key={a.title} className="group bg-bg-panel flex flex-col items-start">
                <div className="w-14 h-14 shrink-0 flex items-center justify-center border-r border-b border-border rounded-br-2xl bg-accent-sm transition-colors group-hover:bg-accent/20">
                  <Icon className="w-6 h-6 text-accent" strokeWidth={1.75} />
                </div>
                <div className="px-6 pt-4 pb-8">
                  <h3 className="text-base font-bold text-text">{a.title}</h3>
                  <p className="mt-1.5 text-sm text-text-mut leading-relaxed">{a.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
