import { CheckCircle2, Cpu, Wand2, Layers3 } from 'lucide-react';
import { CONFIG } from '../../../config.js';
import GlowOrb from '../primitives/GlowOrb.jsx';
import SafeImage from '../primitives/SafeImage.jsx';
import SampleAdCard from '../primitives/SampleAdCard.jsx';

const POINTS = [
  { icon: Cpu, text: 'Engine kreatif yang ngerti karakter visual komersial' },
  {
    icon: Layers3,
    text: '12 mode kerja: Banner, Carousel, 9 Feed Konsisten, Thumbnail, Typography, Copy, Face Card, Menu F&B + Logo, Try-On, Review, Storyboard',
  },
  { icon: Wand2, text: 'Output siap upload — tanpa edit manual, tanpa retouch' },
  { icon: CheckCircle2, text: 'Tanpa Canva, tanpa Photoshop, tanpa desainer freelance' },
];

const SHOWCASE = [
  { src: '/landing/ads-1x1/ig-01.jpg', brand: 'AuraSkin', kind: 'Skincare', v: 4 },
  { src: '/landing/ads-1x1/ig-10.jpg', brand: 'GoldCraft', kind: 'Fine Jewelry', v: 9 },
  { src: '/landing/ads-1x1/ig-19.jpg', brand: 'TerraMotors', kind: 'Automotive', v: 6 },
  { src: '/landing/ads-1x1/ig-08.jpg', brand: 'NailNova', kind: 'Beauty Studio', v: 12 },
];

export default function SolutionIntro() {
  return (
    <section id="fitur" className="relative py-24 overflow-hidden">
      <GlowOrb size={520} color="rgba(var(--accent-rgb),0.12)" className="-left-40 top-10" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-14 lg:gap-16">
        {/* Editorial split: judul kiri, daftar fitur kanan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
          <header className="reveal lg:col-span-7 flex flex-col items-start gap-5">
            <h2 className="h-section">
              Satu studio untuk <span className="text-grad-red">semua kebutuhan visual</span> brand kamu
            </h2>
            <p className="text-text-mut leading-relaxed max-w-prose">
              {CONFIG.brandName} adalah studio visual otomatis — engine yang sudah dilatih
              membaca karakter desain commercial-grade, sehingga hasilnya konsisten,
              sesuai brand, dan layak naik di feed.
            </p>
          </header>

          <div className="reveal reveal-d2 lg:col-span-5">
            <ul className="h-full flex flex-col lg:justify-between divide-y divide-border">
              {POINTS.map((p, i) => {
                const Icon = p.icon;
                return (
                  <li key={i} className="py-2 first:pt-0 last:pb-0 flex items-start gap-4">
                    <Icon className="w-5 h-5 text-accent mt-0.5 shrink-0" />
                    <span className="text-sm text-text-mut leading-relaxed">{p.text}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Strip visual 4 kolom */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {SHOWCASE.map((it, i) => (
            <div
              key={i}
              className="reveal aspect-square w-full rounded-lg overflow-hidden bg-bg-deep"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <SafeImage
                src={it.src}
                alt={`Visual ${it.kind} ${it.brand} dibuat dengan ${CONFIG.brandName}`}
                className="w-full h-full object-cover"
                fallback={<SampleAdCard ratio="1/1" variant={it.v} />}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
