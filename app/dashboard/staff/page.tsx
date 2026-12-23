import { redirect } from "next/navigation";
import { careGate } from "@/lib/careGate";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const { care, instead } = await careGate();
  if (!care) return instead;
  redirect(care.role === "manager" ? "/dashboard/care?tab=staff" : "/dashboard");
}
