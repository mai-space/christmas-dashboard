import { notFound } from "next/navigation";
import { AppChrome } from "@/components/AppChrome";
import { getMessages, isLocale } from "@/lib/i18n";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const messages = getMessages(locale);

  return (
    <AppChrome locale={locale} messages={messages}>
      {children}
    </AppChrome>
  );
}
