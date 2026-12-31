import { redirect } from "next/navigation";
import { isEnterpriseStaff } from "@/lib/enterprise";

export default async function Layout({ children }: { children: React.ReactNode }) {
  if (await isEnterpriseStaff()) redirect("/dashboard");
  return <>{children}</>;
}
