// Prompt yang dikirim ke AI sama dengan yang disalin pengguna.
import { buildBanner } from "./buildBanner.js";
import { generateCarouselPrompts } from "./buildCarousel.js";
import { buildGridFeed } from "./buildGridFeed.js";
import { buildLogoAffiliate } from "./buildLogoAffiliate.js";
import { buildMenuFB } from "./buildMenuFB.js";
import { buildStoryboardAffiliate } from "./buildStoryboardAffiliate.js";
import { buildThumbnail } from "./buildThumbnail.js";
import { buildTypography } from "./buildTypography.js";

const BUILDERS = {
  generate: (s) => s.prompt,
  banner: buildBanner,
  gridfeed: buildGridFeed,
  thumbnail: buildThumbnail,
  typography: (s) => buildTypography(s).json,
  menufb: buildMenuFB,
  logoaffiliate: buildLogoAffiliate,
  storyboardaffiliate: buildStoryboardAffiliate,
};

// Satu prompt per gambar. Carousel: gambar ke-n memakai prompt slide ke-n.
export function promptsFor(service, input, n) {
  if (service === "carousel") {
    const slides = generateCarouselPrompts(input);
    return Array.from({ length: n }, (_, i) => slides[i % slides.length].prompt);
  }
  const prompt = BUILDERS[service](input);
  return Array(n).fill(typeof prompt === "string" ? prompt : JSON.stringify(prompt));
}
