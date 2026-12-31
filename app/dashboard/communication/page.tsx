import Box from "@/components/Box";
import { categoryLabel } from "@/lib/data";
import { getCategories } from "@/lib/categories";
import { customIcon, CATEGORY_ICONS as ICONS } from "@/lib/categoryIcons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Communication | Activity Central" };

export default async function CommunicationPage() {
  const categories = (await getCategories()).filter((c) => c.slug === "communication-cards" || c.slug === "bsl-tools");
  return (
    <div>
      <h1 className="font-serif text-2xl sm:text-3xl mb-3">Communication</h1>
      <div className="grid grid-cols-2 gap-3">
        {categories.map((c) => (
          <Box key={c.slug} href={`/dashboard/${c.slug}`} label={categoryLabel(c.key)} icon={ICONS[c.key] ?? customIcon(c.icon)} color={c.color} tint={c.tint} />
        ))}
      </div>
    </div>
  );
}
