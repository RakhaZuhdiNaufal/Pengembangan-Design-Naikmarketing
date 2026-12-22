import { Zap, Facebook, Instagram } from 'lucide-react';
import SafeImage from '../primitives/SafeImage.jsx';
import { CONFIG, brandParts } from '../../../config.js';

const LINKS = [
  { href: '/', label: 'Beranda' },
  { href: '/#kenapa', label: 'Kenapa Kami' },
  { href: '/#fitur', label: 'Fitur' },
  { href: '/#cara', label: 'Cara Kerja' },
  { href: '/showcase', label: 'Showcase' },
  { href: '/#harga', label: 'Harga' },
  { href: '/#faq', label: 'FAQ' },
];

export default function LandingFooter() {
  return (
    <footer className="relative border-t border-border bg-bg-deep/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid gap-12 md:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            {/* logo tanpa kotak & glow: tampil apa adanya */}
            <SafeImage
              src={CONFIG.logoUrl}
              alt={CONFIG.brandName}
              className="w-9 h-9 object-contain"
              fallback={<Zap className="w-7 h-7 text-accent" strokeWidth={2.5} />}
            />
            <span className="text-lg font-bold">
              {brandParts().lead && <>{brandParts().lead} </>}
              <span className="text-accent">{brandParts().accent}</span>
            </span>
          </div>
          <p className="mt-5 text-sm text-text-mut max-w-md leading-relaxed text-justify">
            {CONFIG.brandName} adalah studio desain otomatis. Kamu cukup mengisi
            brief singkat, lalu engine yang menyusun komposisi, tipografi, dan
            warnanya sampai hasilnya siap dipasang. Satu tempat untuk banner,
            thumbnail, typography ads, copywriting, face card analysis, dan menu
            F&amp;B. Dibangun di Indonesia untuk pelaku usaha yang butuh visual
            rutin tanpa menyewa desainer.
          </p>
        </div>

        <div>
          <div className="text-[10px] mono uppercase tracking-widest text-text-dim mb-4">Studio</div>
          <ul className="space-y-3 text-sm">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="text-text-mut hover:text-accent transition-colors">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="text-[10px] mono uppercase tracking-widest text-text-dim mb-4">Social</div>
          <ul className="space-y-3 text-sm">
            <li>
              <a
                href={CONFIG.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2.5 text-text-mut hover:text-accent transition-colors"
              >
                <Instagram className="w-4 h-4" />
                {CONFIG.instagramHandle}
              </a>
            </li>
            <li>
              <a
                href={CONFIG.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2.5 text-text-mut hover:text-accent transition-colors"
              >
                <Facebook className="w-4 h-4" />
                {CONFIG.facebookHandle}
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
