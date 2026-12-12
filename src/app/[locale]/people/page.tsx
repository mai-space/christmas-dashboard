import { notFound } from "next/navigation";
import { PeopleManager } from "@/components/PeopleManager";
import { listPeopleWithStats } from "@/lib/db";
import { getMessages, isLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function PeoplePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <PeopleManager
      initialPeople={listPeopleWithStats()}
      messages={getMessages(locale)}
      locale={locale}
    />
  );
}
