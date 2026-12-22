// Layanan studio. Slug-nya sama dengan data/services.js di frontend.
const service = (slug, name, capabilities) => ({
  id: slug, slug, name, capabilities, is_active: true,
  allowed_sizes: ["1024x1024", "1024x1536", "1536x1024"],
  allowed_qualities: ["low", "medium", "high"],
});

export const SERVICES = [
  service("generate", "Generate Gambar", ["image"]),
  service("banner", "Design Feeds", ["image"]),
  service("carousel", "Carousel Feeds", ["image"]),
  service("gridfeed", "9 Feed Konsisten", ["image"]),
  service("thumbnail", "Youtube Thumbnail", ["image"]),
  service("typography", "Ads Typography", ["image"]),
  service("copywriting", "Copy Writing", ["text"]),
  service("facecard", "Face Card Analysis", []),
  service("menufb", "Menu F&B", ["image"]),
  service("logoaffiliate", "Logo", ["image", "image_edit"]),
  service("tryonaffiliate", "Try-On Produk Affiliate", ["image_edit"]),
  service("reviewaffiliate", "Review Produk Affiliate", ["image_edit"]),
  service("storyboardaffiliate", "Storyboard Affiliate", ["image"]),
];
