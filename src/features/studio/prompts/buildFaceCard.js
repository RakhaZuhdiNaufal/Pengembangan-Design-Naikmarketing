import { SUB_TYPES, AESTHETIC_DEFAULT_BY_SUBTYPE } from '../data/faceCardOptions.js';
import { field, joinSections, section } from './promptText.js';

// Prompt Face Card
export function buildFaceCard(s = {}) {
  const sub = SUB_TYPES.find((t) => t.value === s.subType) || SUB_TYPES[0];

  return joinSections([
    `Create one finished "${sub.title}" infographic poster in premium magazine style, using the attached portrait photo as the main subject. Aspect ratio ${s.aspectRatio || '4:5 Portrait'}.`,

    section('IDENTITY (most important)', [
      '- The person must stay the same person as in the attached photo.',
      '- Do not change facial features, face shape, eye shape or skin tone. Light retouching only, with natural skin texture.',
      '- Keep the same identity in every panel where the person appears.',
    ]),

    section('CONTENT', [`- Title, spelled exactly: "${sub.title}"`, ...contentLines(sub.value, s)]),

    section('STYLE', [
      field('Aesthetic', s.aesthetic || 'Editorial Magazine'),
      field('Background', s.background || 'Beige Ivory'),
      field('Typography', s.typography || 'Serif + Sans Hybrid'),
      field('Color mood', s.colorMood || 'Warm Tones'),
      field('Lighting', s.lighting || 'Soft Diffused'),
      field('Layout density', s.layoutDensity || 'Balanced Grid'),
      field('Decorative accent', s.decorativeAccent || 'Rounded Cards'),
    ]),

    section('SUBJECT HINTS (the photo is always the source of truth)', [
      hint('Gender', s.genderHint),
      hint('Age range', s.ageRange),
      hint('Cultural context', s.ethnicityHint),
      hint('Hijab style', s.hijabStyle),
      hint('Expression', s.expression),
      hint('Vibe', s.vibeKeywords),
    ]),

    section('LAYOUT', [
      '- Clean grid with consistent spacing and the same lighting in every panel.',
      '- Labels are short, correctly spelled and readable. No paragraphs.',
    ]),

    section('AVOID', [
      '- A different or distorted face, misspelled text, clutter, blur, watermark, invented logos.',
    ]),
  ]);
}

const hint = (label, value) => value !== 'None' && field(label, value);

// Baris panel yang bisa dimatikan di form
const panel = (shown, text) => shown !== false && `- ${text}`;

// Isi per subtype
function contentLines(subType, s) {
  switch (subType) {
    case 'face-feature':
      return [
        '- Portrait in the center, info cards around it.',
        field('Features to label, one card each', s.featuresToLabel || ['Face Shape', 'Eyes', 'Eyebrows', 'Nose', 'Cheeks', 'Lips']),
        `- Each card has a short title and exactly ${s.bulletCount || 3} short bullet points about what is visible in the photo.`,
        s.showArrows !== false
          ? '- A thin line or arrow connects each card to its feature.'
          : '- No arrows or connecting lines.',
        field('Icon style', s.iconStyle || 'Line Drawing'),
        field('Card style', s.cardStyle || 'Rounded'),
      ];

    case 'spectacles':
      return [
        '- A face shape analysis panel.',
        panel(s.showKeyFeatures, 'A key facial features panel.'),
        field('Frame styles to choose from', s.frameStyles || ['Round', 'Oval', 'Square', 'Cat-Eye', 'Aviator', 'Rectangle']),
        `- Exactly ${s.recommendCount || 5} recommended frames, each shown on the same face with its name.`,
        `- Exactly ${s.avoidCount || 2} frames to avoid, each marked with a small X.`,
        panel(s.showColorSwatches, 'Color swatches for suitable frame colors.'),
        panel(s.showQuickTips, 'A short quick tips panel.'),
      ];

    case 'style':
      return [
        field('Style categories', s.styleCategories || ['Old Money', 'Quiet Luxury', 'Classic Elegant', 'Minimalist', 'Feminine Chic', 'Business Chic']),
        `- Highlight exactly ${s.highlightCount || 4} best styles as full-body looks.`,
        field('Vibe keywords', s.vibeKeywordsStyle || 'Confident · Elegant · Feminine'),
        field('Overall identity', s.overallIdentity || 'Soft Glam + Elegant + Confident Feminine Energy'),
        panel(s.includeColorPalette, 'A color palette panel.'),
        panel(s.includeSilhouettes, 'A silhouettes guide.'),
        panel(s.includeYouInStyles, 'A grid of the same person wearing the styles.'),
        panel(s.includeAccessories, 'An accessories panel.'),
        panel(s.includeCapsule, 'A capsule wardrobe panel.'),
      ];

    case 'color':
      return [
        field('Undertone result', s.undertoneResult || 'Warm Neutral'),
        field('Season type', s.seasonType || 'Autumn Soft'),
        `- Exactly ${s.bestColorsCount || 24} best color swatches and exactly ${s.avoidColorsCount || 6} colors to avoid.`,
        field('Jewelry', s.jewelryRecs || ['Gold', 'Rose Gold', 'Pearl']),
        panel(s.includeNeutrals, 'A neutral colors panel.'),
        panel(s.includePrints, 'A panel of flattering prints.'),
        panel(s.includeMakeupGuide, 'A makeup palette guide.'),
        panel(s.includeHairColors, 'A hair colors panel.'),
        panel(s.includeYouInColors, 'A grid of the same person wearing the best colors.'),
        panel(s.includeCapsule, 'A capsule wardrobe panel.'),
      ];

    case 'makeup':
      return [
        field('Skin tone', s.skinTone || 'Medium'),
        field('Undertone', s.makeupUndertone || 'Warm Neutral'),
        field('Contrast level', s.contrastLevel || 'Medium'),
        `- Exactly ${s.eyeshadowCount || 5} eyeshadow looks.`,
        field('Eyeliner styles', s.eyelinerStyles || ['Tightline', 'Soft Wing', 'Smoky', 'Glam Wing', 'Smudged']),
        field('Mascara styles', s.mascaraStyles || ['Lengthening', 'Volumizing', 'Curl & Lift', 'Doll-Eye']),
        `- Exactly ${s.lipColorsCount || 6} lip colors.`,
        panel(s.includeCheekContour, 'A cheek and contour guide.'),
        panel(s.includeFinalLooks, 'Three final looks: Natural Glow, Soft Glam, Evening Glam.'),
        panel(s.includeProducts, 'A recommended product types panel, without brand names.'),
        panel(s.includeTools, 'A makeup tools panel.'),
        panel(s.includeTips, 'A short tips panel.'),
      ];

    default:
      return [];
  }
}

// INITIAL STATE
export const INITIAL_FACECARD = {
  // Section A
  subType: 'face-feature',

  // B: Style direction
  aesthetic:         AESTHETIC_DEFAULT_BY_SUBTYPE['face-feature'].aesthetic,
  background:        AESTHETIC_DEFAULT_BY_SUBTYPE['face-feature'].background,
  typography:        AESTHETIC_DEFAULT_BY_SUBTYPE['face-feature'].typography,
  colorMood:         AESTHETIC_DEFAULT_BY_SUBTYPE['face-feature'].colorMood,
  lighting:          AESTHETIC_DEFAULT_BY_SUBTYPE['face-feature'].lighting,
  layoutDensity:     'Balanced Grid',
  aspectRatio:       '4:5 Portrait',
  decorativeAccent:  'Rounded Cards',

  // D: Subject hints
  genderHint:    'None',
  ageRange:      'None',
  ethnicityHint: 'None',
  hijabStyle:    'None',
  expression:    'None',
  vibeKeywords:  '',

  // Sub-type specific defaults
  // Face Features
  featuresToLabel: ['Face Shape', 'Eyes', 'Eyebrows', 'Nose', 'Cheeks', 'Lips'],
  showArrows:      true,
  iconStyle:       'Line Drawing',
  bulletCount:     3,
  cardStyle:       'Rounded',

  // Spectacles
  showKeyFeatures:  true,
  frameStyles:      ['Round', 'Oval', 'Square', 'Cat-Eye', 'Aviator', 'Rectangle'],
  recommendCount:   5,
  avoidCount:       2,
  showColorSwatches:true,
  showQuickTips:    true,

  // Style Analysis
  styleCategories:    ['Old Money', 'Quiet Luxury', 'Classic Elegant', 'Minimalist', 'Feminine Chic', 'Business Chic'],
  highlightCount:     4,
  vibeKeywordsStyle:  'Confident · Elegant · Feminine',
  includeColorPalette:true,
  includeSilhouettes: true,
  includeYouInStyles: true,
  includeAccessories: true,
  includeCapsule:     true,
  overallIdentity:    'Soft Glam + Elegant + Confident Feminine Energy',

  // Color Analysis
  undertoneResult:   'Warm Neutral',
  seasonType:        'Autumn Soft',
  bestColorsCount:   24,
  avoidColorsCount:  6,
  includeNeutrals:   true,
  includePrints:     true,
  includeMakeupGuide:true,
  includeHairColors: true,
  jewelryRecs:       ['Gold', 'Rose Gold', 'Pearl'],
  includeYouInColors:true,

  // Makeup
  skinTone:         'Medium',
  makeupUndertone:  'Warm Neutral',
  contrastLevel:    'Medium',
  eyeshadowCount:   5,
  eyelinerStyles:   ['Tightline', 'Soft Wing', 'Smoky', 'Glam Wing', 'Smudged'],
  mascaraStyles:    ['Lengthening', 'Volumizing', 'Curl & Lift', 'Doll-Eye'],
  lipColorsCount:   6,
  includeCheekContour: true,
  includeFinalLooks:   true,
  includeProducts:     true,
  includeTools:        true,
  includeTips:         true,
};
