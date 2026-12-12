import { notFound } from "next/navigation";
import { TokensManager } from "@/components/TokensManager";
import { listAuthTokens } from "@/lib/db";
import { getMessages, isLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function TokensPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const publicBaseUrl = process.env.PUBLIC_BASE_URL?.trim() || "http://localhost:3000";

  return (
    <TokensManager
      initialTokens={listAuthTokens()}
      messages={getMessages(locale)}
      publicBaseUrl={publicBaseUrl}
    />
  );
}
