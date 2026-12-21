"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Removes one sign-off after asking first. It cannot be undone.
export default function RemoveRow({ id, initials }: { id: string; initials: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`Remove the sign-off for ${initials}? This cannot be undone.`)) return;
    setBusy(true);
    await fetch(`/api/admin/staff-training/${id}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }
  return <button onClick={remove} disabled={busy} className="text-xs text-red-700 underline disabled:opacity-40">Remove</button>;
}
