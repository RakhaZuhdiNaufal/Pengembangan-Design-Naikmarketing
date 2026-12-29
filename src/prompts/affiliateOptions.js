// Salinan dari src/features/studio di branch frontend-user. Dipakai untuk edit foto dan teks,/n// karena untuk dua jenis itu frontend hanya mengirim isian form. Ubah di sana dulu, lalu salin ke sini./n
export const LOGO_COLOR_PALETTES = [
  { name: 'Luxury Black Gold', colors: ['black', 'gold', 'cream'], desc: 'black + gold + cream — luxury/fashion/beauty/premium' },
  { name: 'Soft Beauty Pink', colors: ['soft pink', 'white', 'rose gold'], desc: 'soft pink + white + rose gold — skincare/makeup/beauty' },
  { name: 'Organic Natural', colors: ['sage green', 'cream', 'earth brown'], desc: 'sage green + cream + earth brown — herbal/organic/healthy' },
  { name: 'Bold Viral Red', colors: ['red', 'white', 'black'], desc: 'red + white + black — ads/promo/affiliate hard selling' },
  { name: 'Tech Blue Modern', colors: ['electric blue', 'white', 'dark navy'], desc: 'electric blue + white + dark navy — AI/software/digital' },
  { name: 'Coffee Warm', colors: ['espresso brown', 'cream', 'caramel'], desc: 'espresso brown + cream + caramel — coffee/bakery/cafe' },
  { name: 'Fresh Tropical', colors: ['turquoise', 'orange', 'white'], desc: 'turquoise + orange + white — travel/drink/summer product' },
  { name: 'Elegant Neutral', colors: ['beige', 'charcoal', 'white'], desc: 'beige + charcoal + white — premium/home/fashion' },
];

export const MOCKUP_ITEMS = {
  merchandise: [
    { value: 'premium t-shirt', placement: 'center chest', size: 'medium', material: 'soft cotton fabric', scene: 'folded shirt on a clean desk with laptop and notebook' },
    { value: 'hoodie', placement: 'small logo on left chest + large icon on the back', size: 'small front, large back', material: 'premium fleece', scene: 'model wearing the hoodie in a modern coworking space' },
    { value: 'business cap', placement: 'front embroidered', size: 'small', material: 'matte fabric embroidery', scene: 'cap displayed on a minimalist product pedestal' },
    { value: 'tote bag', placement: 'center front', size: 'large', material: 'premium canvas', scene: 'tote bag beside a laptop and coffee cup' },
    { value: 'ceramic mug', placement: 'center wrap', size: 'medium', material: 'glossy ceramic', scene: 'mug on a wooden office desk with soft morning light' },
    { value: 'sticker sheet', placement: 'centered die-cut sticker', size: 'small', material: 'glossy vinyl', scene: 'sticker sheet flatlay on a clean white surface' },
    { value: 'water tumbler', placement: 'center front', size: 'medium', material: 'matte stainless steel', scene: 'tumbler on a gym bench / desk with natural light' },
    { value: 'enamel pin', placement: 'centered', size: 'small', material: 'hard enamel metal', scene: 'pin attached to a denim jacket lapel close-up' },
  ],
  standing_banner: [
    { value: 'roll-up banner 85x200 cm', placement: 'logo at top center', layout: 'logo at top, headline in center, product/dashboard mockup below, CTA button at bottom', headline: 'Headline Utama Di Sini', subheadline: 'Satu baris subheadline pendukung.', cta: 'Coba Gratis Sekarang', style: 'corporate event booth', scene: 'standing roll-up banner placed in a modern conference booth' },
    { value: 'x-banner 60x160 cm', placement: 'logo at top center', layout: 'logo at top, big headline, key benefits list, CTA at bottom', headline: 'Headline Utama Di Sini', subheadline: 'Satu baris subheadline pendukung.', cta: 'Kunjungi Booth Kami', style: 'minimalist expo booth', scene: 'x-banner standing at a bright exhibition hall entrance' },
  ],
  office_branding: [
    { value: 'glass wall logo', placement: 'centered on transparent office glass', style: 'frosted vinyl decal', scene: 'modern startup office entrance' },
    { value: 'reception wall sign', placement: 'center wall behind the reception desk', style: '3D acrylic signage with subtle backlit glow', scene: 'premium company lobby with reception desk' },
    { value: 'meeting room signage', placement: 'beside the meeting room door', style: 'brushed metal plate', scene: 'modern office corridor' },
  ],
  digital_mockup: [
    { value: 'website header', placement: 'top-left navbar', screen: 'landing page with hero section and dashboard preview', scene: 'MacBook on a clean minimal desk' },
    { value: 'mobile app splash screen', placement: 'center of the screen', screen: 'app splash screen, clean white background with subtle brand-color gradient', scene: 'smartphone held in hand, blurred background' },
    { value: 'social media profile', placement: 'profile picture + banner header', screen: 'Instagram/LinkedIn style profile page', scene: 'laptop screen showing the brand social profile' },
    { value: 'laptop sticker', placement: 'centered on laptop lid', screen: '', scene: 'MacBook lid in a cafe, soft bokeh background' },
  ],
  stationery: [
    { value: 'business card', placement: 'front center', design: 'clean white card with subtle brand-color accent line', scene: 'premium business card pair on a textured desk' },
    { value: 'letterhead', placement: 'top-left', design: 'minimal corporate document layout', scene: 'printed letterhead paper beside a laptop and pen' },
    { value: 'employee ID card', placement: 'top center', design: 'modern company ID card layout', scene: 'ID card on a lanyard, soft studio background' },
    { value: 'envelope', placement: 'top-left + back flap seal', design: 'minimal corporate envelope', scene: 'envelope flatlay on a marble surface' },
  ],
};

export const RVB_FRAMEWORKS = [
  { value: 'before_after_review',          label: 'Before–After',           goal: 'Tunjukkan transformasi terlihat dari kondisi masalah ke hasil lebih baik.', best: 'skincare, beauty, hair care, fitness, cleaning, home' },
  { value: 'problem_solution_review',      label: 'Problem–Solution',       goal: 'Mulai dari pain point customer, posisikan produk sebagai solusi simpel.', best: 'semua kategori' },
  { value: 'expectation_vs_reality',       label: 'Ekspektasi vs Realita',  goal: 'Bangun rasa penasaran: ekspektasi rendah vs realita yang ternyata bagus.', best: 'fashion, skincare, gadget, viral, affordable premium' },
  { value: 'pros_cons_review',             label: 'Pros & Cons',            goal: 'Buat banner terasa jujur & terpercaya lewat review seimbang (3 pros, 2 cons ringan).', best: 'gadget, fashion, skincare, home appliance, digital' },
  { value: 'rating_breakdown_review',      label: 'Rating Breakdown',       goal: 'Tunjukkan kualitas lewat skor per kategori (quality, price, design, dll).', best: 'marketplace, Shopee, TikTok Shop, beauty, gadget' },
  { value: 'feature_breakdown_review',     label: 'Feature Breakdown',      goal: 'Jelaskan kenapa produk berguna lewat highlight fitur (max 5, callout).', best: 'gadget, skincare, bag, home appliance, digital' },
  { value: 'first_impression_review',      label: 'First Impression',       goal: 'Tunjukkan reaksi & kesan pertama yang relatable (unboxing/packaging).', best: 'new product, viral, packaging, F&B' },
  { value: 'premium_vs_cheap_comparison',  label: 'Premium vs Cheap',       goal: 'Tunjukkan produk terlihat/terasa mahal tapi harga reasonable.', best: 'fashion, bag, watch, beauty, home decor' },
  { value: 'social_proof_review',          label: 'Social Proof',           goal: 'Bangun trust & FOMO lewat review count, sold count, testimonial.', best: 'viral, marketplace, TikTok Shop, Shopee' },
  { value: 'creator_quote_review',         label: 'Creator Quote',          goal: 'Buat banner terasa seperti rekomendasi personal dari creator.', best: 'semua kategori' },
];

export const RVB_COLOR_PALETTES = [
  { name: 'Luxury Black Gold',            colors: ['black', 'gold', 'cream'] },
  { name: 'Clean White Beige',            colors: ['white', 'beige', 'soft grey'] },
  { name: 'Soft Pastel',                  colors: ['pastel pink', 'baby blue', 'cream'] },
  { name: 'Premium Neutral',              colors: ['greige', 'charcoal', 'white'] },
  { name: 'Bright Ecommerce',             colors: ['red', 'yellow', 'white'] },
  { name: 'Rose Gold Elegant',            colors: ['rose gold', 'blush pink', 'white'] },
  { name: 'Fresh Green Natural',          colors: ['sage green', 'cream', 'white'] },
  { name: 'Ocean Blue Modern',            colors: ['ocean blue', 'white', 'navy'] },
  { name: 'Earthy Warm',                  colors: ['terracotta', 'cream', 'brown'] },
  { name: 'Bold Red White',               colors: ['red', 'white', 'black'] },
  { name: 'Monochrome',                   colors: ['black', 'white', 'grey'] },
  { name: 'Vibrant Gradient',             colors: ['purple', 'pink', 'orange'] },
  { name: 'Brand Color Matching Product', colors: [] },
];

export const RVB_IMAGE_RATIOS = [
  { value: '4:5',    label: '4:5 — portrait Instagram Feed' },
  { value: '1:1',    label: '1:1 — square marketplace' },
  { value: '9:16',   label: '9:16 — story / reels / TikTok ads' },
  { value: '16:9',   label: '16:9 — website banner / landscape' },
  { value: '3:4',    label: '3:4 — portrait' },
  { value: '2:3',    label: '2:3 — Pinterest / poster' },
  { value: '1.91:1', label: '1.91:1 — Meta feed ads' },
  { value: '4:3',    label: '4:3 — classic' },
];
