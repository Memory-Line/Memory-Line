"use client";

import { useState } from "react";

const input = "w-full rounded-lg border border-line bg-white px-3 py-3 text-base";

export default function CareHomeDetails({ name, managerName }: { name: string; managerName: string }) {
  const [home, setHome] = useState(name);
  const [me, setMe] = useState(managerName);
  const [confirmName, setConfirmName] = useState("");
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function send(method: "PATCH" | "DELETE", body: unknown) {
    setBusy(true); setMsg("");
    const r = await fetch("/api/care/home", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (r?.ok) return true;
    setMsg((await r?.json().catch(() => null))?.error ?? "That didn't save. Please try again.");
    return false;
  }

  return (
    <div className="mt-4 rounded-xl border-2 border-[#111] bg-white p-4 max-w-[560px]">
      <h2 className="font-serif text-xl mb-2">Care home details</h2>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send("PATCH", { name: home, managerName: me })) window.location.reload();
        }}
      >
        <label className="block text-sm">Care home name<input className={input} required maxLength={100} value={home} onChange={(e) => setHome(e.target.value)} /></label>
        <label className="block text-sm">Manager&apos;s name<input className={input} required maxLength={80} value={me} onChange={(e) => setMe(e.target.value)} /></label>
        <button disabled={busy} className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white disabled:opacity-40">Save changes</button>
      </form>

      <div className="border-t border-line mt-4 pt-3">
        {!removing ? (
          <button type="button" onClick={() => setRemoving(true)} className="text-sm underline text-red-700">Remove care home</button>
        ) : (
          <div className="space-y-2 text-sm">
            <p><b>This cannot be undone.</b> It permanently removes the care home with its residents, activity records, training records, sign-offs and staff list.</p>
            <label className="block">To confirm, type <b>{name}</b><input className={input} value={confirmName} onChange={(e) => setConfirmName(e.target.value)} /></label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={busy || confirmName.trim() !== name} onClick={async () => { if (await send("DELETE", { confirmName })) window.location.assign("/dashboard"); }} className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-40">Remove for good</button>
              <button type="button" onClick={() => { setRemoving(false); setConfirmName(""); }} className="underline">Keep it</button>
            </div>
          </div>
        )}
      </div>
      {msg && <p role="alert" className="text-sm text-red-700 mt-2">{msg}</p>}
    </div>
  );
}
