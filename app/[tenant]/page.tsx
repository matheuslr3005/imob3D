import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrokerHome } from "@/components/BrokerHome";
import { Photo } from "@/components/PhotoPlaceholder";
import { GridFallback, PropertyGrid } from "@/components/PropertyGrid";
import { getTenant } from "@/lib/tenants";

export async function generateMetadata({ params }: PageProps<"/[tenant]">) {
  const t = getTenant((await params).tenant);
  return t ? { title: `${t.name} — ${t.tagline}` } : {};
}

export default async function TenantHome({ params }: PageProps<"/[tenant]">) {
  const { tenant: id } = await params;
  const tenant = getTenant(id);
  if (!tenant) notFound();
  if (tenant.kind === "corretor") return <BrokerHome tenant={tenant} />;

  return (
    <main>
      <section className="bg-brand text-brand-ink">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <p className="mb-3 text-sm font-semibold tracking-widest text-accent uppercase">
              Tour 3D · Realidade aumentada
            </p>
            <h1 className="text-4xl leading-[1.1] md:text-5xl">{tenant.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg opacity-85">{tenant.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#imoveis"
                className="rounded-(--radius) bg-accent px-6 py-3 font-semibold text-black"
              >
                Ver imóveis
              </a>
              <a
                href={`https://wa.me/${tenant.contact.whatsapp}`}
                className="rounded-(--radius) border border-current/40 px-6 py-3 font-semibold"
              >
                Falar com corretor
              </a>
            </div>
          </div>
          <div className="relative hidden aspect-[4/3] md:block">
            <Photo
              photo={{ label: "Tour 3D", hue: 210 }}
              className="h-full w-full rounded-(--radius) shadow-2xl"
            />
            <span className="absolute top-4 right-4 rounded-full bg-accent px-3 py-1 text-xs font-bold text-black">
              ◎ AR
            </span>
          </div>
        </div>
      </section>

      <section id="imoveis" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-14">
        <h2 className="text-3xl">Imóveis em destaque</h2>
        <p className="mt-2 text-muted">Todos com tour 3D — mobiliado ou vazio.</p>

        <Suspense fallback={<GridFallback />}>
          <PropertyGrid tenantId={id} />
        </Suspense>
      </section>
    </main>
  );
}
