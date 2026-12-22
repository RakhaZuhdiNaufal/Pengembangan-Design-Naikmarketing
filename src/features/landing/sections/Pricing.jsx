import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { getPlans } from "../../../api/public.js";
import { QueryView } from "../../../components/feedback.jsx";
import { number, PERIOD_LABEL, rupiah } from "../../../lib/format.js";
import GlowOrb from "../primitives/GlowOrb.jsx";

const QUALITY = { low: "rendah", medium: "sedang", high: "tinggi" };

const featuresOf = (plan) => [
  `${number(plan.image_quota)} gambar per ${PERIOD_LABEL[plan.billing_period]}`,
  `${number(plan.token_quota)} token AI`,
  `Maksimal ${number(plan.daily_image_limit)} gambar per hari`,
  `Kualitas ${plan.allowed_qualities.map((q) => QUALITY[q] ?? q).join(", ")}`,
  `${plan.services.length} layanan desain`,
  `Hasil tersimpan ${number(plan.gallery_retention_days)} hari`,
];

function PlanCard({ plan }) {
  const featured = !!plan.badge;
  const muted = featured ? "text-white/75" : "text-text-mut";
  return (
    <div
      className={`flex flex-col rounded-2xl p-6 h-full ${
        featured
          ? "bg-accent text-white shadow-[0_30px_80px_-24px_rgba(var(--accent-rgb),0.6)]"
          : "bg-bg-panel border border-border text-text"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold">{plan.name}</h3>
        {featured && <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/15">{plan.badge}</span>}
      </div>
      <div className="mt-5">
        {plan.strike_price > 0 && <div className={`text-sm line-through ${muted}`}>{rupiah(plan.strike_price)}</div>}
        <div className="text-3xl font-black leading-none">{rupiah(plan.price)}</div>
        <div className={`mt-2 text-sm ${muted}`}>per {PERIOD_LABEL[plan.billing_period]}</div>
      </div>
      <p className={`mt-4 text-sm ${muted}`}>{plan.description}</p>
      <ul className="mt-5 mb-8 space-y-2.5">
        {featuresOf(plan).map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm">
            <Check className={`w-4 h-4 mt-0.5 shrink-0 ${featured ? "" : "text-accent"}`} strokeWidth={2.5} /> {f}
          </li>
        ))}
      </ul>
      <Link
        to={plan.price ? `/app/billing/checkout/${plan.slug}` : "/register"}
        className={`mt-auto flex justify-center rounded-full px-6 py-3 text-sm font-bold ${
          featured ? "bg-white text-[var(--accent)] hover:bg-white/90" : "bg-accent text-white hover:opacity-90"
        }`}
      >
        {plan.price ? `Pilih ${plan.name}` : "Mulai gratis"}
      </Link>
    </div>
  );
}

export default function Pricing() {
  const plans = useQuery({ queryKey: ["plans"], queryFn: getPlans });
  return (
    <section id="harga" className="relative py-24 overflow-hidden">
      <GlowOrb size={580} color="rgba(var(--accent-rgb),0.18)" className="left-1/2 -translate-x-1/2 top-10" />
      <div className="relative mx-auto px-4 sm:px-6 max-w-6xl">
        <div className="text-center mb-12">
          <h2 className="h-section">
            Pilih plan, <span className="text-grad-red">langsung mulai</span>
          </h2>
          <p className="mt-4 text-text-mut">Mulai gratis, upgrade saat kebutuhanmu bertambah.</p>
        </div>
        <QueryView query={plans}>
          {(list) => (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4 items-stretch">
              {list.map((plan) => <PlanCard key={plan.slug} plan={plan} />)}
            </div>
          )}
        </QueryView>
      </div>
    </section>
  );
}
