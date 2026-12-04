import Link from "next/link";
import { notFound } from "next/navigation";
import { Photo } from "@/components/PhotoPlaceholder";
import { formatPrice, propertiesFor } from "@/lib/properties";
import { getTenant } from "@/lib/tenants";

export async function generateMetadata({ params }: PageProps<"/[tenant]">) {
  const t = getTenant((await params).tenant);
  return t ? { title: `${t.name} — ${t.tagline}` } : {};
}

export default async function TenantHome({ params }: PageProps<"/[tenant]">) {
  const { tenant: id } = await params;
  const tenant = getTenant(id);
  if (!tenant) notFound();
  const list = propertiesFor(id);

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

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Link
              key={p.id}
              href={`/${id}/imovel/${p.id}`}
              className="group overflow-hidden rounded-(--radius) bg-surface-alt shadow-sm ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="relative">
                <Photo photo={p.photos[0]} className="aspect-[4/3] w-full" />
                <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white uppercase">
                  {p.mode}
                </span>
                <span className="absolute top-3 right-3 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-black">
                  ◎ Tour 3D
                </span>
              </div>
              <div className="p-4">
                <p className="text-xs text-muted">
                  {p.neighborhood} · {p.city}
                </p>
                <h3 className="mt-1 text-lg leading-snug">{p.title}</h3>
                <p className="mt-3 text-xl font-bold text-brand">{formatPrice(p)}</p>
                <p className="mt-2 text-sm text-muted">
                  {p.area} m² · {p.bedrooms} quartos · {p.bathrooms} banh. · {p.parking} vaga
                  {p.parking === 1 ? "" : "s"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
