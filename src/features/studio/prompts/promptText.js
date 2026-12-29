// Menyusun prompt teks biasa. Baris dan bagian yang kosong tidak ikut ditulis.

const clean = (v) => String(v ?? '').trim();

// "- Label: nilai", atau kosong kalau nilainya tidak diisi.
export function field(label, value) {
  const v = Array.isArray(value) ? value.map(clean).filter(Boolean).join(', ') : clean(value);
  return v && `- ${label}: ${v}`;
}

// Teks yang harus tertulis persis di gambar.
export function exact(label, value) {
  const v = clean(value);
  return v && `- ${label}: "${v}"`;
}

export function section(title, lines) {
  const body = lines.filter(Boolean);
  return body.length ? `${title}:\n${body.join('\n')}` : '';
}

export function joinSections(parts) {
  return parts.filter(Boolean).join('\n\n');
}

// "4:5 (Portrait Feed)" -> "4:5"
export function ratioOf(ratio, fallback) {
  return clean(ratio).match(/^\d+:\d+/)?.[0] || clean(ratio) || fallback;
}

const TEXT_RULES = [
  '- Spell every quoted text exactly as written, each one once. Do not translate, paraphrase or shorten it.',
  '- Do not add any other text, price, claim or logo. Do not print the labels or color codes from this brief.',
];

// Tanpa isian teks, gambar diminta bersih dari tulisan.
export function exactTextSection(lines) {
  const body = lines.filter(Boolean);
  return section('TEXT IN THE IMAGE', body.length ? [...body, ...TEXT_RULES] : ['- No text in the image.']);
}
