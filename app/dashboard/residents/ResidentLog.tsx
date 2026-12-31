"use client";

import { useRouter } from "next/navigation";
import { LogButtons, type Done, type Resident } from "@/components/LogActivity";

export default function ResidentLog(props: { residents: Resident[]; done: Done[]; residentId?: string }) {
  const router = useRouter();
  return <LogButtons {...props} onSaved={() => router.refresh()} />;
}
