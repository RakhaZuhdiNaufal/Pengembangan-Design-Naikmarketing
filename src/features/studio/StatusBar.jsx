import { CATEGORIES } from './data/categories.js';
import { CONFIG } from '../../config.js';

const VERSION = 'v2.1';

const MODE_LABEL = {
  banner:      'Design Feeds',
  carousel:    'Carousel Feeds',
  gridfeed:    '9 Feed Konsisten',
  thumbnail:   'Youtube Thumbnail',
  typography:  'Ads Typography',
  copywriting: 'Copy Writing',
  facecard:    'Face Card Analysis',
  menufb:      'Menu F&B',
  logoaffiliate:       'Logo Affiliate',
  tryonaffiliate:      'Try-On Produk',
  reviewaffiliate:     'Review Produk',
  storyboardaffiliate: 'Storyboard Affiliate',
};

export default function StatusBar({ mode }) {
  return (
    <footer className="h-9 px-4 border-t border-border bg-bg-panel/70 backdrop-blur-md flex items-center justify-between text-xs text-text-dim">
      <div className="flex items-center gap-3">
        <span>{MODE_LABEL[mode]}</span>
        <span className="text-text-dim hidden sm:inline">·</span>
        <span className="hidden sm:inline">{CATEGORIES.length} template</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden md:inline">{CONFIG.brandName}</span>
        <span>{VERSION}</span>
      </div>
    </footer>
  );
}
