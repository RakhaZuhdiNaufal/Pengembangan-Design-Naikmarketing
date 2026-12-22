// Pengganti penyusun prompt di server: memakai prompt yang sama dengan yang disalin pengguna.
import { buildBanner } from "../../features/studio/prompts/buildBanner.js";
import { generateCarouselPrompts } from "../../features/studio/prompts/buildCarousel.js";
import { buildGridFeed } from "../../features/studio/prompts/buildGridFeed.js";
import { buildLogoAffiliate } from "../../features/studio/prompts/buildLogoAffiliate.js";
import { buildMenuFB } from "../../features/studio/prompts/buildMenuFB.js";
import { buildStoryboardAffiliate } from "../../features/studio/prompts/buildStoryboardAffiliate.js";
import { buildThumbnail } from "../../features/studio/prompts/buildThumbnail.js";
import { buildTypography } from "../../features/studio/prompts/buildTypography.js";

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
