import {
  COMPOSITION_BY_COUNT, PLACEMENT_BY_POSITION,
  LIGHTING_DESC, AESTHETIC_BY_STYLE,
} from '../data/bannerOptions.js';
import { exact, exactTextSection, field, joinSections, ratioOf, section } from './promptText.js';

// Builder prompt banner
export function buildBanner(s = {}) {
  const count = Number(s.imageCount) || 1;
  const style = s.style || 'Minimal Clean';
  const lighting = s.lighting || 'Soft Lighting';
  const features = Array.isArray(s.features) ? s.features.filter(Boolean) : [];

  return joinSections([
    `Create one finished, photorealistic promotional banner${s.brand ? ` for the brand "${s.brand}"` : ''}. Aspect ratio ${ratioOf(s.ratio, '16:9')}.`,

    exactTextSection([
      exact('Brand name, small', s.brand),
      exact('Headline, the largest text', s.headline),
      exact('Subheadline, below the headline', s.tagline),
      ...features.map((f) => exact('Feature, short label with a simple icon', f)),
      exact('Button', s.cta),
    ]),

    section('PRODUCT', [
      field('What it is (context only, do not print)', s.description),
      !s.description && s.headline && '- The product must be the kind of product the headline describes.',
      field('Composition', COMPOSITION_BY_COUNT[count] || COMPOSITION_BY_COUNT[1]),
      field('Placement', PLACEMENT_BY_POSITION[s.position] || PLACEMENT_BY_POSITION.center),
      count > 1
        ? `- Show exactly ${count} separate products. If product photos are attached, use every one of them and do not merge them.`
        : '- Show exactly one product. If a product photo is attached, use it as the product.',
      '- Keep the shape, color and label of any attached product unchanged.',
      '- Shadows and reflections on the product must match the scene lighting.',
    ]),

    section('STYLE', [
      field('Look', `${style}. ${AESTHETIC_BY_STYLE[style] || 'Modern, clean, premium product presentation'}`),
      field('Lighting', LIGHTING_DESC[lighting] || lighting),
      field('Main color', s.primaryColor || '#2dd4bf'),
      field('Background color', s.secondaryColor || '#ffffff'),
    ]),

    section('LAYOUT', [
      '- Reading order: product, headline, then the remaining text.',
      '- Text sits on a clean area with strong contrast, inside safe margins, never over the product.',
      '- The background stays simple and does not compete with the product.',
      !s.cta && '- No button.',
    ]),

    section('AVOID', [
      '- Misspelled or warped text, distorted product, blur, cluttered background, watermark.',
    ]),
  ]);
}

export const INITIAL_BANNER = {
  brand: '', headline: '', tagline: '', description: '', cta: '',
  features: [],
  imageCount: 1, position: 'center',
  style: 'Minimal Clean', lighting: 'Soft Lighting',
  primaryColor: '#2dd4bf', secondaryColor: '#ffffff',
  ratio: '4:5 (Portrait Feed)',
};
