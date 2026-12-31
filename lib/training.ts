// Face-to-face training: when it runs out, and the colour it shows.
export const WARN_MONTHS = 2;
export type Status = "green" | "amber" | "red" | "none";

const addMonths = (d: Date, n: number) => {
  const x = new Date(d);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate()));
  return x;
};

export function trainingStatus(attendedAt: Date | null, renewMonths: number, now = new Date()): { status: Status; expires: Date | null } {
  if (!attendedAt) return { status: "none", expires: null };
  const expires = addMonths(attendedAt, renewMonths);
  if (expires <= now) return { status: "red", expires };
  return { status: addMonths(expires, -WARN_MONTHS) <= now ? "amber" : "green", expires };
}

// "23/12/2026 ..." (as shown on screen) is on or between two yyyy-mm-dd dates. A blank date is no limit.
export function inDates(shown: string, from: string, to: string) {
  const day = shown.slice(0, 10).split("/").reverse().join("-");
  return (!from || day >= from) && (!to || day <= to);
}
