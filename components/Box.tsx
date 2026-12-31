import Link from "next/link";

// The site's coloured box with a round icon, black writing and a black border.
export default function Box({ href, label, color, tint, icon: Icon, big, className = "" }: {
  href: string; label: string; color: string; tint: string; icon: any; big?: boolean; className?: string;
}) {
  return (
    <Link
      href={href}
      className={`ac-tile flex rounded-xl border-2 border-[#111] p-3 text-[#111] ${big ? "min-h-[150px] flex-col justify-between items-start" : "min-h-[76px] items-center gap-2"} ${className}`}
      style={{ background: tint }}
    >
      <span className={`flex shrink-0 items-center justify-center rounded-full ${big ? "h-14 w-14" : "h-9 w-9"}`} style={{ background: color }}>
        <Icon size={big ? 28 : 19} color="#fff" aria-hidden="true" />
      </span>
      <span className={`min-w-0 [overflow-wrap:anywhere] ${big ? "font-serif text-2xl" : "text-sm font-semibold"}`}>{label}</span>
    </Link>
  );
}
