import ClassicDashboard from "./ClassicDashboard";
import EnterpriseDashboard from "./EnterpriseDashboard";
import { isEnterprise } from "@/lib/enterprise";

export const dynamic = "force-dynamic";

export default async function DashboardPage(props: { searchParams?: { billing?: string } }) {
  return (await isEnterprise()) ? <EnterpriseDashboard {...props} /> : <ClassicDashboard {...props} />;
}
