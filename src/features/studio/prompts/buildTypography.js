import { CAMPAIGN_STYLE_BY_ENERGY } from '../data/typographyOptions.js';
import { exact, exactTextSection, field, joinSections, ratioOf, section } from './promptText.js';

const DARK_BACKGROUNDS = ['Futuristic Grid', 'Neon Depth', 'Luxury Matte', 'Dark Cinematic'];

const SUBJECT_LAYOUT = {
  1: 'one main subject, clearly separated from the headline',
  2: 'two subjects compared side by side, with the headline above them',
  3: 'one main subject and two supporting ones',
  4: 'four subjects in a 2x2 grid, with the headline above it',
  5: 'one main subject and four supporting ones in a dynamic collage',
};

const POSITION = {
  center: 'lower center, headline above',
  right: 'right side, headline on the left',
  left: 'left side, headline on the right',
  isometric: 'floating at an isometric angle',
  dynamic: 'spread along a diagonal flow',
};

// Kapital dan pembagian baris yang jelas membuat ejaan judul lebih sering benar.
function headlineField(hook) {
  const words = String(hook ?? '').trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const rows = Math.min(3, Math.ceil(words.length / 2));
  const size = Math.ceil(words.length / rows);
  const lines = Array.from({ length: rows }, (_, i) => words.slice(i * size, (i + 1) * size).join(' ')).filter(Boolean);
  return `- Headline, the largest element, in capital letters on ${lines.length} line${lines.length > 1 ? 's' : ''}: ${lines.map((l) => `"${l}"`).join(' then ')}`;
}

// Builder prompt typography: teks utuh + potongan per bagian untuk tab
export function buildTypography(s = {}) {
  const energy = s.energy || 'Premium';
  const background = s.background || 'Solid Premium';
  const dark = DARK_BACKGROUNDS.includes(background);
  const count = Number(s.imageCount) || 1;
  const noHuman = s.character === 'No Human';
  // Mode typography murni
  const typeOnly = count === 1 && (noHuman || !s.character);
  const autoPose = !s.pose || /^auto/i.test(s.pose);
  const autoCharacter = !s.character || s.character === 'Auto Character';

  const sections = [
    {
      key: 'brief', label: 'Ringkasan',
      text: `Create one finished typography ad where the headline is the hero. Aspect ratio ${ratioOf(s.ratio, '1:1')}.\n`
        + `Campaign style: ${CAMPAIGN_STYLE_BY_ENERGY[energy] || 'Cinematic Social Ads Campaign'}.`,
    },
    {
      key: 'text', label: 'Teks',
      text: exactTextSection([
        headlineField(s.hook),
        exact('Subheadline, clearly smaller', s.subheadline),
        exact('Button or small text', s.cta),
      ]),
    },
    {
      key: 'typography', label: 'Tipografi',
      text: section('TYPOGRAPHY', [
        field('Typeface character', s.weight || 'Modern Sans'),
        '- The headline is solid and evenly spaced, one typeface, and takes up about half of the canvas.',
        '- The headline has its own clear area. The subject never touches, covers or stands behind the letters.',
      ]),
    },
    {
      key: 'subject', label: 'Subjek',
      text: section('SUBJECT', typeOnly
        ? ['- Typography only. No people and no products.']
        : [
          field('Person', noHuman ? 'none' : autoCharacter ? 'one person who fits the message' : s.character),
          !noHuman && field('Pose', autoPose ? 'natural and expressive, not pointing' : s.pose),
          field('Arrangement', SUBJECT_LAYOUT[count] || SUBJECT_LAYOUT[1]),
          field('Position', POSITION[s.position] || POSITION.center),
          '- If photos are attached, use them as the subjects and keep faces and products unchanged.',
        ]),
    },
    {
      key: 'style', label: 'Gaya',
      text: section('STYLE', [
        field('Design direction', s.dna || 'Apple Minimal'),
        field('Energy', energy),
        field('Visual intensity', s.intensity || 'Balanced'),
        field('Layout', s.layout || 'Cinematic Layout'),
        field('Background', background),
        field('Main color', s.primaryColor || '#2dd4bf'),
        field('Second color', s.secondaryColor || '#ffffff'),
        dark
          ? '- Dark scene with controlled highlights. Light text on the dark background.'
          : '- Text color must contrast strongly with the background behind it.',
      ]),
    },
    {
      key: 'avoid', label: 'Hindari',
      text: section('AVOID', [
        '- Misspelled or warped letters, all text in one size, clutter, blur, watermark, generic template look.',
      ]),
    },
  ];

  return { text: joinSections(sections.map((x) => x.text)), sections };
}

export const INITIAL_TYPOGRAPHY = {
  hook: '', subheadline: '', cta: '',
  dna: 'Apple Minimal', energy: 'Premium',
  character: 'Auto Character', pose: 'Auto (AI pilih)', layout: 'Cinematic Layout',
  intensity: 'Balanced', weight: 'Modern Sans', background: 'Solid Premium',
  primaryColor: '#2dd4bf', secondaryColor: '#ffffff',
  ratio: '4:5 (Feed)',
  imageCount: 1, position: 'center',
};
