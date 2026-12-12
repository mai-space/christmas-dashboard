"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Locale } from "@/lib/types";
import type { Messages } from "@/lib/i18n";

export function AppChrome({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/${locale}`;

  function switchLocale(next: Locale) {
    const rest = pathname.replace(/^\/(en|de)/, "") || "";
    router.push(`/${next}${rest}`);
  }

  const links = [
    { href: base, label: messages.navBoard },
    { href: `${base}/recipients`, label: messages.navPeople },
    { href: `${base}/tokens`, label: messages.navTokens },
  ];

  return (
    <div className="app-shell">
      <div className="garland" aria-hidden="true" />
      <header className="topbar">
        <div className="brand-block">
          <div className="santa-badge" aria-hidden="true">
            🎅
          </div>
          <div className="brand-text">
            <div className="brand">
              {messages.brandLead} <span>{messages.brandAccent}</span>
            </div>
            <div className="tagline">{messages.tagline}</div>
          </div>
        </div>
        <nav className="nav-links">
          {links.map((link) => {
            const active =
              link.href === base
                ? pathname === base
                : pathname.startsWith(link.href) ||
                  (link.href.endsWith("/recipients") && pathname.includes("/people"));
            return (
              <Link key={link.href} href={link.href} className={active ? "active" : undefined}>
                {link.label}
              </Link>
            );
          })}
          <div className="lang-switch" aria-label={messages.language}>
            <button
              type="button"
              onClick={() => switchLocale("en")}
              className={locale === "en" ? "active" : undefined}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => switchLocale("de")}
              className={locale === "de" ? "active" : undefined}
            >
              DE
            </button>
          </div>
        </nav>
      </header>

      <div className="hero-strip">
        <div className="hero-strip-copy">
          <strong>{messages.heroTitle}</strong>
          <span>{messages.heroSubtitle}</span>
        </div>
        <div className="hero-motifs" aria-hidden="true">
          <span>🎄</span>
          <span>🛷</span>
          <span>🎁</span>
          <span>❄️</span>
        </div>
      </div>

      <main className="page">{children}</main>
      <div className="footer-motif" aria-hidden="true">
        🎄 · 🦌 · 🎅 · 🎁 · 🛷 · ❄️ · 🎄
      </div>
    </div>
  );
}
