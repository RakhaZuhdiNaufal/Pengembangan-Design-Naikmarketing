import {
  Image,
  Youtube,
  Megaphone,
  PencilLine,
  ScanFace,
  UtensilsCrossed,
  Sparkles,
  GalleryHorizontalEnd,
  Shirt,
  Star,
  Film,
  Grid3x3,
} from "lucide-react";

// Satu daftar untuk sidebar, dashboard, galeri, dan riwayat.
export const MODES = [
  { id: "banner", icon: Image, label: "Design Feeds", desc: "Feed produk dari detail brand" },
  { id: "carousel", icon: GalleryHorizontalEnd, label: "Carousel Feeds", desc: "Rangkaian slide beralur cerita" },
  { id: "gridfeed", icon: Grid3x3, label: "9 Feed Konsisten", desc: "Sembilan feed, satu campaign" },
  { id: "thumbnail", icon: Youtube, label: "Youtube", desc: "Thumbnail video pengundang klik" },
  { id: "typography", icon: Megaphone, label: "Ads", desc: "Iklan tipografi premium" },
  { id: "copywriting", icon: PencilLine, label: "Copy Writing", desc: "Naskah iklan & caption" },
  { id: "facecard", icon: ScanFace, label: "Face Card", desc: "Analisa wajah editorial" },
  { id: "menufb", icon: UtensilsCrossed, label: "Menu F&B", desc: "Poster menu makanan & minuman" },
];

export const AFFILIATE_MODES = [
  { id: "logoaffiliate", icon: Sparkles, label: "Logo", desc: "Logo brand + brand mockup" },
  { id: "tryonaffiliate", icon: Shirt, label: "Try-On Produk", desc: "Try-on / wear-test image" },
  { id: "reviewaffiliate", icon: Star, label: "Review Produk", desc: "Banner review high-converting" },
  { id: "storyboardaffiliate", icon: Film, label: "Storyboard Affiliate", desc: "Storyboard board scene-by-scene" },
];

export const ALL_MODES = [...MODES, ...AFFILIATE_MODES];
export const LABEL_OF = { ...Object.fromEntries(ALL_MODES.map((m) => [m.id, m.label])), generate: "Generate Gambar" };
export const ICON_OF = Object.fromEntries(ALL_MODES.map((m) => [m.id, m.icon]));
