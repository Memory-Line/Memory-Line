import Link from "next/link";
import Box from "@/components/Box";
import TemplateList from "@/components/TemplateList";
import { prisma } from "@/lib/prisma";
import { categoryLabel } from "@/lib/data";
import { getCategories } from "@/lib/categories";
import { customIcon, CATEGORY_ICONS as ICONS } from "@/lib/categoryIcons";
import { PLAYABLE_CATEGORIES } from "@/lib/play";
import { completedIds, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activities | Activity Central" };

// These two have their own page, Communication.
const ELSEWHERE = new Set(["communication-cards", "bsl-tools"]);

export default async function ActivitiesPage({ searchParams }: { searchParams?: { tab?: string } }) {
  const viewer = await getViewer();
  const favourites = searchParams?.tab === "favourites";
  const [categories, starred] = await Promise.all([
    getCategories(),
    favourites && viewer.userId
      ? prisma.template.findMany({ where: { favourites: { some: { userId: viewer.userId } } } })
      : [],
  ]);
  const tab = (on: boolean) => `rounded-full border-2 border-[#111] px-4 py-2 text-sm font-semibold ${on ? "bg-[#111] text-white" : "bg-white"}`;

  return (
    <div>
      <h1 className="font-serif text-2xl sm:text-3xl">Activities</h1>
      <div className="flex gap-2 my-3">
        <Link href="/dashboard/activities" className={tab(!favourites)}>All activities</Link>
        <Link href="/dashboard/activities?tab=favourites" className={tab(favourites)}>&#9734; Favourites</Link>
      </div>
      {!favourites ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {categories.filter((c) => !ELSEWHERE.has(c.slug)).map((c) => (
            <Box key={c.slug} href={`/dashboard/${c.slug}`} label={categoryLabel(c.key)} icon={ICONS[c.key] ?? customIcon(c.icon)} color={c.color} tint={c.tint} />
          ))}
        </div>
      ) : starred.length === 0 ? (
        <p className="text-sm text-clay">No favourites yet. Press the star on any activity to save it here.</p>
      ) : (
        <TemplateList
          templates={starred}
          completedIds={viewer.has("completion-tracking") ? await completedIds(viewer.userId, starred.map((t) => t.id)) : undefined}
          playableIds={starred.filter((t) => PLAYABLE_CATEGORIES.has(t.category)).map((t) => t.id)}
          isPremium={viewer.isPremium}
          tiles
          favouritesOnly
        />
      )}
    </div>
  );
}
