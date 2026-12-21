"use client";

import { useEffect, useState } from "react";

// The private staff link in full, with buttons to copy it or open the page to review it.
export default function StaffLink({ path }: { path: string }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(window.location.origin + path), [path]);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Copy this link:", url); }
  }
  return (
    <div>
      <div className="break-all mt-1 select-all">{url}</div>
      <div className="flex gap-2 mt-2">
        <button onClick={copy} className="rounded-lg bg-[#c9e6dd] px-3 py-2 text-sm font-semibold">{copied ? "Copied ✓" : "Copy link"}</button>
        <a href={path} target="_blank" rel="noreferrer" className="rounded-lg bg-[#f1d2be] px-3 py-2 text-sm font-semibold">Open page</a>
      </div>
    </div>
  );
}
