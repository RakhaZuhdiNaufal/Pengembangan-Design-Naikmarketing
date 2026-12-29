import { ratioToWH, DEFAULT_RATIO, DEFAULT_LAYOUT, LAYOUT_DESC, MOOD_DESC } from '../data/menuFBOptions.js';
import { buildThemePrompt } from './menuFBThemeTemplates.js';
import { field, joinSections, section } from './promptText.js';

// Prompt Menu F&B: prompt tema, lalu pilihan form yang mengalahkan tema
export function buildMenuFB(s = {}) {
  const [w, h] = ratioToWH(s.ratio || DEFAULT_RATIO);
  const layout = s.layoutStyle || DEFAULT_LAYOUT;
  const pageCount = Math.max(1, Math.min(6, +s.pageCount || 1));
  const designTheme = s.designTheme || 'Parisian Luxury — feminine elegant';
  const itemCount = (s.categories || [])
    .filter((c) => c?.name)
    .reduce((n, c) => n + (c.items || []).filter((it) => it?.name).length, 0);

  const themePrompt = buildThemePrompt(designTheme, s) ||
    `Create a premium menu poster for ${s.brand || 'YourBrand'} in ${w}:${h} format.`;

  return joinSections([
    themePrompt,

    section('FINAL SETTINGS (these override anything above that conflicts)', [
      field('Aspect ratio', `${w}:${h}`),
      field('Pages', pageCount > 1
        ? `${pageCount} separate images with the same visual identity, menu items split evenly across them`
        : '1'),
      field('Business type', s.businessType),
      field('Layout', LAYOUT_DESC[layout] || layout),
      field('Main color', s.primaryColor || '#7c1d2e'),
      field('Second color', s.secondaryColor || '#fdf2e9'),
      field('Typography', s.typography),
      field('Mood', MOOD_DESC[s.mood] || s.mood),
      s.showPhotos ? field('Photo style', s.photoStyle) : '- No food photos. Use typography and simple ornaments only.',
    ]),

    section('MENU ACCURACY', [
      itemCount > 0 && `- The menu has exactly ${itemCount} item${itemCount > 1 ? 's' : ''}. Show each one once, spelled exactly as written.`,
      s.showPrices === false
        ? '- Do not show any price.'
        : '- Copy every price exactly and keep it on the same row as its item.',
      '- Do not invent menu items, prices or contact details.',
    ]),
  ]);
}

export const INITIAL_MENU_FB = {
  brand: '',
  tagline: '',
  description: '',
  businessType: 'Patisserie / Bakery',
  layoutStyle: 'single-list',
  pageCount: 1,
  designTheme: 'Parisian Luxury — feminine elegant',
  palettePreset: 'wine-cherry-cream',
  primaryColor: '#7c1d2e',
  secondaryColor: '#fdf2e9',
  typography: 'Elegant Serif (Playfair / Cormorant)',
  mood: 'Elegant & Refined',
  photoStyle: 'Flat-lay overhead — top-down editorial',
  ratio: '4:5 (IG Feed Portrait — 1080×1350)',
  cta: '',
  contactInfo: '',
  showPrices: true,
  showPhotos: true,
  categories: [
    { name: '', items: [{ name: '', desc: '', price: '' }] },
  ],
};
