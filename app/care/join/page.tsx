"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Where staff join their care home: /care/join (the manager's invite link adds #code=XXXX, which stays in the
// browser and is never sent in a web address to the server).
export default function JoinPage() {
  const [f, setF] = useState({ code: "", name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { approved: boolean }>(null);
  useEffect(() => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
    if (code) setF((x) => ({ ...x, code: code.toUpperCase() }));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await fetch("/api/care/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setError(j.error || "Could not join. Please try again.");
    setDone(j);
  }

  const input = "w-full rounded-lg border border-line bg-white px-3 py-3";
  return (
    <main className="max-w-md mx-auto px-4 py-10">
      <h1 className="font-serif text-3xl">Join your care home</h1>
      {done ? (
        <div className="rounded-xl bg-card border border-line p-4 mt-4">
          {done.approved ? "You're already approved." : "Request sent. Your manager needs to approve you before you can use it."}
          <div className="mt-3"><Link href="/login" className="underline font-semibold">Log in</Link></div>
        </div>
      ) : (
        <form onSubmit={submit} className="rounded-xl bg-card border border-line p-4 mt-4 space-y-3 text-sm">
          <label className="block">Join code<input className={`${input} uppercase tracking-widest`} required maxLength={10} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></label>
          <label className="block">Your name<input className={input} required maxLength={80} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="block">Your email<input className={input} type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="block">Password (at least 8 characters)<input className={input} type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
          <button disabled={busy} className="rounded-lg bg-[#2F7A63] px-5 py-3 font-semibold text-white disabled:opacity-40">{busy ? "Sending…" : "Join"}</button>
          {error && <div className="text-red-700">{error}</div>}
        </form>
      )}
    </main>
  );
}
