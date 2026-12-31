import { redirect } from "next/navigation";
import { requireEnterprise } from "@/lib/enterprise";
import { CareSetup } from "@/app/dashboard/care/CareManager";
import { canSetUpCareHome, careContext, careReady } from "@/lib/care";

// What the care pages share: the person's home, or what to show instead.
export async function careGate() {
  // Checked here as well as in the layout: a page renders alongside its layout, so it must not fetch first.
  await requireEnterprise();
  const care = await careContext();
  if (!care && !(await canSetUpCareHome())) redirect("/dashboard");
  if (!careReady()) return { care: null, instead: <div className="rounded-xl bg-card border border-line p-4">The activity log is not set up yet: the encryption key (CARE_DATA_KEY) is missing.</div> };
  if (!care) return { care: null, instead: <CareSetup /> };
  return { care, instead: null };
}
