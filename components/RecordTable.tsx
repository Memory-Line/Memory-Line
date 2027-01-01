"use client";

import { Fragment, useState } from "react";
import { Pencil } from "lucide-react";
import EditRecord, { type EditableRecord } from "@/components/EditRecord";

export type Row = EditableRecord & { when: string; participation: string; staff: string; archived: boolean; mine: boolean };

const TOOK_PART: Record<string, string> = { joined: "Joined in", watched: "Watched", declined: "Declined" };
const cell = "px-2 py-1.5 border-b border-line align-top text-left";

// One line per recorded activity. The pencil opens the entry underneath its line.
export default function RecordTable({ rows, manager, one, onArchive, onDelete }: {
  rows: Row[]; manager: boolean; one?: boolean; onArchive?: (r: Row) => void; onDelete?: (r: Row) => void;
}) {
  const [editing, setEditing] = useState("");
  const heads = ["Date", "Time", ...(one ? [] : ["Resident", "Room"]), "Activity", "Logged by", "Notes"];
  if (rows.length === 0) return <div className="rounded-xl bg-card border border-line p-3 text-sm text-clay">Nothing to show.</div>;
  return (
    <div className="overflow-x-auto rounded-xl border-2 border-[#111] bg-white">
      <table className="w-full border-collapse text-xs sm:text-sm">
        <thead>
          <tr className="bg-[#D6EBE3]">
            {heads.map((h) => <th key={h} scope="col" className="px-2 py-2 border-b-2 border-[#111] text-left font-semibold">{h}</th>)}
            <th scope="col" className="border-b-2 border-[#111]"><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const gap = r.when.lastIndexOf(" ");
            return (
              <Fragment key={r.id}>
                <tr className="even:bg-[#F7F3EA]">
                  <td className={`${cell} whitespace-nowrap`}>{r.when.slice(0, gap)}</td>
                  <td className={cell}>{r.when.slice(gap + 1)}</td>
                  {!one && <td className={cell}>{r.resident}</td>}
                  {!one && <td className={cell}>{r.room}</td>}
                  <td className={cell}>{r.activityName}{TOOK_PART[r.participation] ? ` (${TOOK_PART[r.participation]})` : ""}</td>
                  <td className={cell}>{r.staff}</td>
                  <td className={`${cell} min-w-[8rem] [overflow-wrap:anywhere]`}>{r.note}</td>
                  <td className={cell}>
                    {(manager || r.mine) && (
                      <button type="button" aria-label={`Edit ${r.activityName} for ${r.resident}`} aria-expanded={editing === r.id} onClick={() => setEditing(editing === r.id ? "" : r.id)} className="p-1">
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </td>
                </tr>
                {editing === r.id && (
                  <tr>
                    <td colSpan={heads.length + 1} className="border-b border-line p-2">
                      <EditRecord record={r} manager={manager} onClose={() => setEditing("")} />
                      {manager && onArchive && onDelete && (
                        <div className="flex gap-4 mt-2 text-xs">
                          <button type="button" className="underline" onClick={() => onArchive(r)}>{r.archived ? "Restore" : "Archive"}</button>
                          <button type="button" className="underline text-red-700" onClick={() => onDelete(r)}>Delete</button>
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
