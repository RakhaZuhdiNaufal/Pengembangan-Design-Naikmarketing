import { useState, Children, isValidElement, Fragment } from 'react';
import Section from './Section.jsx';

// Children.toArray menghitung sebuah fragment (<>...</>) sebagai SATU anak,
// sehingga <Section> di dalamnya tidak terlihat. CarouselMode membungkus
// seksi B/C/D dalam fragment di cabang ternary-nya — tanpa perataan ini
// hanya seksi A yang muncul sebagai tab.
function flattenChildren(nodes) {
  const out = [];
  for (const c of Children.toArray(nodes)) {
    if (isValidElement(c) && c.type === Fragment) {
      out.push(...flattenChildren(c.props.children));
    } else {
      out.push(c);
    }
  }
  return out;
}

// Strip tab bergaya konsep "Design Feeds": menampilkan satu <Section> saja
// sekaligus, dengan pemilih bersegmen di atasnya.
//
// Anak yang BUKAN <Section> (mis. ReferenceModal) tetap dirender terus-menerus,
// bukan ikut jadi tab — modal harus hidup walau panelnya berganti.
//
// Seksi yang tidak aktif dilepas dari DOM. Itu aman karena nilai form disimpan
// di reducer mode, bukan di dalam Section; yang hilang hanya ketikan yang belum
// jadi di dalam field (mis. chip fitur yang belum di-Enter).
export default function SectionTabs({ children }) {
  const all = flattenChildren(children);
  const sections = all.filter((c) => isValidElement(c) && c.type === Section);
  const [active, setActive] = useState(0);

  // Tanpa Section, tampilkan apa adanya.
  if (sections.length === 0) return <>{children}</>;

  // Jaga indeks tetap sah bila jumlah seksi berubah (mis. seksi bersyarat).
  const idx = Math.min(active, sections.length - 1);

  // Indeks tiap Section di dalam daftar anak, untuk mencocokkan tab -> anak.
  const posOfSection = sections.map((s) => all.indexOf(s));

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Bagian form"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-bg-elev border border-border w-fit max-w-full"
      >
        {sections.map((s, i) => {
          const { num, title, tabLabel, icon: Icon } = s.props;
          const isActive = i === idx;
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActive(i)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-accent text-accent-on'
                  : 'text-text-mut hover:text-text'
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
              <span className="whitespace-nowrap">
                {num ? `${num}. ` : ''}
                {tabLabel || title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Dirender menurut urutan aslinya: Section non-aktif diganti null,
          anak lain (blok tutorial, modal, dsb.) tetap di posisi semula.
          Melumpuhkan semuanya ke bawah panel akan memindahkan blok yang
          memang dimaksudkan tampil di atas form. */}
      {all.map((c, i) =>
        posOfSection.includes(i) ? (i === posOfSection[idx] ? c : null) : c
      )}
    </div>
  );
}
