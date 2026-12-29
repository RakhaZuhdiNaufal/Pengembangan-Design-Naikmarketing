import { badRequest } from "../lib/errors.js";
import { buildCopywriting } from "./buildCopywriting.js";
import { buildLogoMockup, INITIAL_LOGO_AFFILIATE } from "./buildLogoAffiliate.js";
import { buildReviewAffiliate } from "./buildReviewAffiliate.js";
import { buildTryOnAffiliate } from "./buildTryOnAffiliate.js";

const BUILDERS = {
  copywriting: buildCopywriting,
  logoaffiliate: (input) => buildLogoMockup({ ...INITIAL_LOGO_AFFILIATE, ...input }),
  reviewaffiliate: buildReviewAffiliate,
  tryonaffiliate: buildTryOnAffiliate,
};

// Prompt dari isian form, untuk permintaan yang tidak membawa prompt sendiri.
export function promptFromInput(service, input) {
  try {
    return BUILDERS[service](input);
  } catch {
    throw badRequest("Isian form tidak valid. Muat ulang halaman lalu coba lagi.");
  }
}
