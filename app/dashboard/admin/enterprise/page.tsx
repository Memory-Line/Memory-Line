import EnterpriseSwitch from "./EnterpriseSwitch";
import { isEnterprise } from "@/lib/enterprise";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enterprise prices | Activity Central", robots: { index: false, follow: false } };

// Preview of the Enterprise prices for demos, in the same style as the public /pricing page.
// Under /dashboard/admin, so only the site owner can open it. The buttons take no payment.
const PLANS = [
  { name: "Small", price: 45, residents: "up to 20 residents" },
  { name: "Medium", price: 65, residents: "21 to 40 residents", featured: true },
  { name: "Large", price: 90, residents: "41 to 60 residents" },
];
const INCLUDED = ["Resident activity logs", "Group activity logging", "Staff logins", "Training matrix"];

export default async function EnterprisePrices() {
  return (
    <div className="max-w-4xl mx-auto text-center">
      <EnterpriseSwitch on={await isEnterprise()} />
      <h1 className="font-serif text-2xl mb-2">Choose your plan</h1>
      <p className="text-inkSoft mb-8">Priced by the number of residents. Cancel anytime.</p>
      <div className="grid gap-6 md:grid-cols-3 text-left">
        {PLANS.map((p) => (
          <div key={p.name} className={`flex flex-col rounded-2xl bg-card p-6 ${p.featured ? "border-[3px] border-clay" : "border-2 border-line"}`}>
            <p className="font-serif text-lg text-sageDeep mb-1">Enterprise {p.name}</p>
            <p className="font-serif text-5xl text-ink mb-1">
              £{p.price}<span className="text-lg text-inkSoft">/month</span>
            </p>
            <p className="text-xs text-inkSoft mb-6">{p.residents}, billed monthly, cancel anytime</p>
            <p className="text-xs font-bold tracking-wide uppercase text-inkSoft mb-2">What&apos;s included</p>
            <ul className="mb-8 space-y-2 text-sm">
              {INCLUDED.map((f) => (
                <li key={f} className="flex gap-2"><span className="text-inkSoft" aria-hidden="true">✓</span>{f}</li>
              ))}
            </ul>
            <button type="button" className={`mt-auto w-full rounded-xl py-3 font-semibold ${p.featured ? "bg-clay text-white" : "bg-cardTint text-ink"}`}>
              Choose {p.name}
            </button>
          </div>
        ))}
      </div>
      <p className="text-sm text-inkSoft mt-6">More than 60 residents? Price on request.</p>
    </div>
  );
}
