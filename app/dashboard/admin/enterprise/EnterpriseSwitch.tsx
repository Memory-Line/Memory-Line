"use client";

import { useState } from "react";

export default function EnterpriseSwitch({ on }: { on: boolean }) {
  const [busy, setBusy] = useState(false);
  async function flip() {
    setBusy(true);
    const r = await fetch("/api/admin/enterprise", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: !on }) }).catch(() => null);
    if (r?.ok) return window.location.assign("/dashboard");
    window.alert((await r?.json().catch(() => null))?.error ?? "That didn't save. Please try again.");
    setBusy(false);
  }
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#111] bg-white p-4 text-left">
      <div>
        <div className="font-semibold">Enterprise version is {on ? "on" : "off"} for your account</div>
        <div className="text-sm">New dashboard, residents, activity records and training matrix. Only you see it.</div>
      </div>
      <button type="button" onClick={flip} disabled={busy} className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white disabled:opacity-40">
        {on ? "Switch off" : "Switch on"}
      </button>
    </div>
  );
}
