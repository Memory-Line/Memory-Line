import FilesManager from "@/components/FilesManager";
import { redirect } from "next/navigation";
import { canShareFiles } from "@/lib/sharedFilesAccess";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shared files | Activity Central" };

export default async function SharedFilesPage() {
  if (!(await canShareFiles())) redirect("/dashboard");
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif text-2xl sm:text-3xl">Shared files</h1>
      <p className="text-clay text-sm mt-0.5">
        Upload a menu, newsletter or photos and get a link or QR code to put on your own website. Split a link into
        sections you name yourself, such as Menu, Calendar and Complaints form, and visitors tap the one they want. Each
        section can hold up to 40 files of up to 25MB each, and you can add, rename or delete sections and files whenever you like.
      </p>
      <FilesManager />
    </div>
  );
}
