import { redirect } from "next/navigation";
import { ClipboardList, Footprints, FileText, Contact, UserCircle } from "lucide-react";
import Box from "@/components/Box";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/viewer";
import { careContext } from "@/lib/care";
import CareHomeDetails from "./CareHomeDetails";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin | Activity Central" };

// The account holder's own admin page. Care home staff never see it.
export default async function MyAdminPage() {
  const session = await getSession();
  const userId = session!.user.id;
  const [user, care, activityCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { accountType: true } }),
    careContext(),
    prisma.template.count({ where: { occasion: null } }),
  ]);
  if (user?.accountType === "staff") redirect("/dashboard");
  const freeAccess = session!.user.subscriptionStatus === "free";
  const renewsAt = session!.user.subscriptionRenewsAt
    ? new Date(session!.user.subscriptionRenewsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })
    : null;

  return (
    <div>
      <h1 className="font-serif text-2xl sm:text-3xl">Admin</h1>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl px-5 py-3 mt-3 bg-card border border-line">
        <div>
          <p className="text-sm font-bold text-sageDeep">{freeAccess ? "✓ Free access" : "✓ Subscription Active"}</p>
          <p className="text-xs text-inkSoft mt-0.5">
            {freeAccess ? "Given by Activity Central" : renewsAt ? `Renews ${renewsAt}` : "Active"} — all {activityCount.toLocaleString("en-GB")} activities available
          </p>
        </div>
        {/* Free accounts have no Stripe subscription to manage. */}
        {!freeAccess && (
          <form action="/api/stripe/portal" method="POST">
            <button className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-cardTint hover:bg-line transition-colors">Manage subscription</button>
          </form>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
        <Box href="/dashboard/care?tab=staff" label="Staff" icon={Contact} color="#3E7CAA" tint="#D7E4EF" />
        <Box href="/dashboard/files" label="Shared files" icon={FileText} color="#6B7D99" tint="#E1E5EC" />
        {care?.role === "manager" && <Box href="/dashboard/care" label="Records, settings and history" icon={ClipboardList} color="#A6822C" tint="#F1E4C4" />}
        {care?.role === "manager" && <Box href="/dashboard/my-admin/footprints" label="Footprints" icon={Footprints} color="#2F7A63" tint="#D6EBE3" />}
        <Box href="/dashboard/account" label="My account" icon={UserCircle} color="#B05F6C" tint="#F1DEDE" />
      </div>
      {care?.role === "manager" ? (
        <CareHomeDetails name={care.home.name} managerName={care.name} />
      ) : (
        <p className="mt-4 text-sm">No care home yet. <a className="underline" href="/dashboard/care">Set one up</a>.</p>
      )}
    </div>
  );
}
