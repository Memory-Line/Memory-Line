import Link from "next/link";
import { applyRetention, residentList } from "@/lib/care";
import { careGate } from "@/lib/careGate";
import { recentlyDone } from "@/lib/careDone";
import { AddResident } from "./AddResident";
import ResidentLog from "./ResidentLog";

export const dynamic = "force-dynamic";
export const metadata = { title: "Residents | Activity Central" };

const TINTS = ["#D6EBE3", "#E5DEEF", "#EFDCCB", "#D7E4EF", "#F1E4C4"];

export default async function ResidentsPage() {
  const { care, instead } = await careGate();
  if (!care) return instead;
  await applyRetention(care.home);
  const [residents, done] = await Promise.all([residentList(care.home.id), recentlyDone(care.home.id, care.home.ownerId)]);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-2xl sm:text-3xl">Residents</h1>
        <Link href="/dashboard/care?tab=log" className="text-sm underline">Everyone&apos;s log</Link>
      </div>
      <ResidentLog residents={residents} done={done} />
      {care.role === "manager" && <AddResident />}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
        {residents.map((r, i) => (
          <Link key={r.id} href={`/dashboard/residents/${r.id}`} className="ac-tile rounded-xl border-2 border-[#111] p-4 text-center text-[#111]" style={{ background: TINTS[i % TINTS.length] }}>
            <div className="font-serif text-lg [overflow-wrap:anywhere]">{r.name}</div>
            <div className="text-sm">Room {r.room}</div>
          </Link>
        ))}
      </div>
      {residents.length === 0 && <p className="text-sm text-clay mt-3">No residents yet.</p>}
    </div>
  );
}
