"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const input = "w-full rounded-lg border border-line bg-white px-3 py-3 text-base";

async function send(body: unknown) {
  const r = await fetch("/api/care/residents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) window.alert((await r.json().catch(() => ({}))).error || "That didn't work. Please try again.");
  return r.ok;
}

export function AddResident() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", room: "" });
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} className="rounded-lg bg-[#2F7A63] px-4 py-3 font-semibold text-white">+ Add resident</button>
      {open && (
        <form className="mt-3 rounded-xl bg-white border-2 border-[#111] p-4 space-y-3 max-w-md" onSubmit={async (e) => { e.preventDefault(); if (await send(f)) { setF({ name: "", room: "" }); router.refresh(); } }}>
          <label className="block text-sm">Resident&apos;s name<input className={input} required maxLength={80} autoComplete="off" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="block text-sm">Room number<input className={input} required maxLength={20} autoComplete="off" value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} /></label>
          <button className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white">Save</button>
        </form>
      )}
    </div>
  );
}

export function RemoveResident({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button type="button" className="text-sm underline text-red-700" onClick={async () => {
      if (window.confirm("Take this resident off the list? Their log entries are kept.") && (await send({ removeId: id }))) router.push("/dashboard/residents");
    }}>Take off the resident list</button>
  );
}
