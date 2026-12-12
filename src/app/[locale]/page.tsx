import { notFound } from "next/navigation";
import { KanbanBoard } from "@/components/KanbanBoard";
import { listPackages, listPeopleWithStats } from "@/lib/db";
import { getMessages, isLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function BoardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const messages = getMessages(locale);
  const packages = listPackages();
  const people = listPeopleWithStats();

  return (
    <KanbanBoard
      initialPackages={packages}
      people={people}
      messages={messages}
      locale={locale}
    />
  );
}
