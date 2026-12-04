import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Logo } from "@/components/Logo";
import { getTenant, tenantList } from "@/lib/tenants";

export const generateStaticParams = () => tenantList.map((t) => ({ tenant: t.id }));

export default async function TenantLayout({ children, params }: LayoutProps<"/[tenant]">) {
  const { tenant: id } = await params;
  const tenant = getTenant(id);
  if (!tenant) notFound();
  const t = tenant.theme;

  const fontFamilies = [...new Set([t.headingFont, t.bodyFont])]
    .map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700`)
    .join("&");

  // Cada imobiliária injeta suas variáveis de marca: cores, tipografia, cantos.
  const vars = {
    "--brand": t.brand,
    "--brand-ink": t.brandInk,
    "--accent": t.accent,
    "--surface": t.surface,
    "--surface-alt": t.surfaceAlt,
    "--ink": t.ink,
    "--muted": t.muted,
    "--radius": t.radius,
    "--heading-font": `"${t.headingFont}", serif`,
    "--body-font": `"${t.bodyFont}", system-ui, sans-serif`,
    "--heading-weight": t.headingWeight,
  } as CSSProperties;

  return (
    <div style={vars} className="min-h-screen bg-surface text-ink font-body">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link
        rel="stylesheet"
        href={`https://fonts.googleapis.com/css2?${fontFamilies}&display=swap`}
        precedence="default"
      />

      <header className="sticky top-0 z-20 border-b border-ink/10 bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link href={`/${tenant.id}`}>
            <Logo tenant={tenant} />
          </Link>
          <nav className="flex items-center gap-5 text-sm">
            <Link href={`/${tenant.id}#imoveis`} className="hover:text-brand">
              Imóveis
            </Link>
            {tenant.kind === "corretor" && (
              <Link href={`/${tenant.id}#sobre`} className="hover:text-brand">
                Sobre
              </Link>
            )}
            <a
              href={`https://wa.me/${tenant.contact.whatsapp}`}
              className="rounded-(--radius) bg-brand px-4 py-2 font-semibold text-brand-ink"
            >
              WhatsApp
            </a>
          </nav>
        </div>
      </header>

      {children}

      <footer className="mt-20 border-t border-ink/10 bg-surface-alt">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm text-muted sm:flex-row sm:justify-between">
          <div>
            <Logo tenant={tenant} size={30} />
            <p className="mt-3">{tenant.tagline}</p>
          </div>
          <div className="space-y-1">
            <p>{tenant.contact.city}</p>
            <p>{tenant.contact.phone}</p>
            <p>{tenant.contact.email}</p>
            <p>{tenant.contact.creci}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
