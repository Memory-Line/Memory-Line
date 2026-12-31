import { requireEnterprise } from "@/lib/enterprise";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireEnterprise();
  return <>{children}</>;
}
