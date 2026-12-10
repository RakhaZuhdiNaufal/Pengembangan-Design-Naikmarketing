// Lookup gambar referensi

// Seed aman
const seed = (s) => encodeURIComponent(String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40));

// Placeholder Picsum
const refImg = (s, size = 400) => `https://picsum.photos/seed/${seed(s)}/${size}/${size}`;

// Referensi per field
export const FIELD_REFERENCES = {
  // UGC (nonaktif)
  ugc_style: {
    title: 'UGC Style — Format Konten',
    subtitle: 'Tipe konten UGC yang akan dibuat creator.',
    aspect: '4/5',
    getImageSrc: (v) => refImg(`ugc-${v}`),
  },
  camera_style: {
    title: 'Camera Style — Setup Kamera',
    subtitle: 'Cara kamera ditempatkan & angle saat shoot.',
    aspect: '4/5',
    getImageSrc: (v) => refImg(`cam-${v}`),
  },
  product_demo: {
    title: 'Product Demo — Cara Show Product',
    subtitle: 'Bagaimana produk ditampilkan dalam video.',
    aspect: '4/5',
    getImageSrc: (v) => refImg(`demo-${v}`),
  },
};
