import Link from "next/link";
import { notFound } from "next/navigation";
import { Photo } from "@/components/PhotoPlaceholder";
import { Suspense } from "react";
import { TourFallback, TourLoader } from "@/components/tour/TourLoader";
import { connection } from "next/server";
import { formatPrice, getProperty, properties } from "@/lib/properties";
import { getPublished } from "@/lib/property-store";
import { getTenant } from "@/lib/tenants";

export const generateStaticParams = () =>
  properties.map((p) => ({ tenant: p.tenantId, id: p.id }));

export async function generateMetadata({ params }: PageProps<"/[tenant]/imovel/[id]">) {
  const { tenant, id } = await params;
  // título só para o seed; imóveis criados no painel usam o título padrão do site
  const p = getProperty(tenant, id);
  return p ? { title: `${p.title} — ${getTenant(tenant)?.name}` } : { title: getTenant(tenant)?.name };
}

export default function PropertyPage(props: PageProps<"/[tenant]/imovel/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[60vh] max-w-6xl animate-pulse px-5 py-8" />}>
      <PropertyBody {...props} />
    </Suspense>
  );
}

async function PropertyBody({ params }: PageProps<"/[tenant]/imovel/[id]">) {
  const { tenant: tid, id } = await params;
  await connection(); // imóveis editáveis: sempre o que está salvo agora
  const tenant = getTenant(tid);
  const p = tenant ? await getPublished(tid, id) : undefined;
  if (!tenant || !p) notFound();

  const msg = encodeURIComponent(`Olá! Tenho interesse no imóvel "${p.title}" (${p.neighborhood}).`);

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Link href={`/${tid}`} className="text-sm text-muted hover:text-brand">
        ← Todos os imóveis
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {p.neighborhood} · {p.city}
          </p>
          <h1 className="mt-1 text-3xl md:text-4xl">{p.title}</h1>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-brand">{formatPrice(p)}</p>
          {p.condo && <p className="text-sm text-muted">Condomínio R$ {p.condo.toLocaleString("pt-BR")}</p>}
        </div>
      </div>

      {/* Tour 3D / AR — o diferencial */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl">Tour 3D e realidade aumentada</h2>
          <Link
            href={`/${tid}/imovel/${id}/tour`}
            className="rounded-(--radius) bg-brand px-4 py-2 text-sm font-semibold text-brand-ink"
          >
            Abrir em tela cheia / no celular
          </Link>
        </div>
        <Suspense fallback={<TourFallback className="h-[70vh] min-h-[420px] rounded-(--radius)" />}>
          <TourLoader
            tenantId={tid}
            propertyId={id}
            variant="embed"
            style={p.tour}
            title={p.title}
            backHref={`/${tid}/imovel/${id}`}
            fullHref={`/${tid}/imovel/${id}/tour`}
          />
        </Suspense>
        <p className="mt-2 text-xs text-muted">
          Alterne entre <strong>Mobiliado</strong> e <strong>Vazio</strong>. No Android, toque em “Entrar em AR”
          para andar pelo imóvel em tamanho real.
        </p>
      </section>

      <div className="mt-10 grid gap-10 md:grid-cols-[1fr_320px]">
        <div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Área", `${p.area} m²`],
              ["Quartos", p.bedrooms],
              ["Banheiros", p.bathrooms],
              ["Vagas", p.parking],
            ].map(([k, v]) => (
              <div key={k} className="rounded-(--radius) bg-surface-alt p-4 text-center ring-1 ring-ink/10">
                <p className="text-2xl font-bold">{v}</p>
                <p className="text-xs text-muted">{k}</p>
              </div>
            ))}
          </div>

          <h2 className="mt-8 text-xl">Sobre o imóvel</h2>
          <p className="mt-2 leading-relaxed text-muted">{p.description}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {p.features.map((f) => (
              <li key={f} className="rounded-full bg-brand/10 px-3 py-1 text-sm">
                {f}
              </li>
            ))}
          </ul>

          <h2 className="mt-8 text-xl">Fotos</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {p.photos.map((ph) => (
              <Photo key={ph.label} photo={ph} className="aspect-[4/3] w-full rounded-(--radius)" />
            ))}
          </div>
        </div>

        <aside className="h-fit rounded-(--radius) bg-surface-alt p-5 ring-1 ring-ink/10 md:sticky md:top-24">
          <h3 className="text-lg">Gostou? Agende uma visita</h3>
          <p className="mt-1 text-sm text-muted">{tenant.kind === "corretor" ? `Fale direto com ${tenant.name}.` : `Fale agora com um corretor da ${tenant.name}.`}</p>
          <a
            href={`https://wa.me/${tenant.contact.whatsapp}?text=${msg}`}
            className="mt-4 block rounded-(--radius) bg-brand py-3 text-center font-semibold text-brand-ink"
          >
            Chamar no WhatsApp
          </a>
          <p className="mt-3 text-center text-xs text-muted">{tenant.contact.phone}</p>
        </aside>
      </div>
    </main>
  );
}
