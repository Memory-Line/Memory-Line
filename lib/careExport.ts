import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

// A cell starting with = + - @ would be run as a formula by a spreadsheet, so it is quoted as text.
export function toCsv(rows: string[][]) {
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

// A plain landscape table. `widths` are the column widths in points (they should add up to about 780).
export async function toPdf(title: string, head: string[], rows: string[][], widths: number[]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 842, H = 595, M = 30, SIZE = 9;
  // The built-in PDF font only has western characters; anything else becomes "?".
  const safe = (s: string) => Array.from(s.replace(/\s+/g, " ")).map((c) => { try { font.widthOfTextAtSize(c, SIZE); return c; } catch { return "?"; } }).join("");
  const wrap = (s: string, w: number) => {
    const lines: string[] = [""];
    for (const word of safe(s).split(" ")) {
      let next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (font.widthOfTextAtSize(next, SIZE) <= w) { lines[lines.length - 1] = next; continue; }
      if (lines[lines.length - 1]) lines.push("");
      next = "";
      for (const c of word) {
        if (font.widthOfTextAtSize(next + c, SIZE) > w) { lines[lines.length - 1] = next; lines.push(""); next = ""; }
        next += c;
      }
      lines[lines.length - 1] = next;
    }
    return lines;
  };
  let page = doc.addPage([W, H]);
  let y = H - M;
  const draw = (cells: string[], f = font) => {
    const wrapped = cells.map((c, i) => wrap(c, widths[i] - 6));
    const height = Math.max(...wrapped.map((l) => l.length)) * 11 + 6;
    if (y - height < M) { page = doc.addPage([W, H]); y = H - M; if (f === font) draw(head, bold); }
    let x = M;
    wrapped.forEach((lines, i) => {
      lines.forEach((t, n) => page.drawText(t, { x, y: y - 10 - n * 11, size: SIZE, font: f }));
      x += widths[i];
    });
    y -= height;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
  };
  page.drawText(safe(title), { x: M, y: y - 14, size: 14, font: bold });
  y -= 30;
  draw(head, bold);
  rows.forEach((r) => draw(r));
  return doc.save();
}
