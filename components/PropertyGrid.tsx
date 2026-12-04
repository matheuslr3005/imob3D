import Link from "next/link";
import { connection } from "next/server";
import { Photo } from "@/components/PhotoPlaceholder";
import { formatPrice, plural } from "@/lib/properties";
import { listPublished } from "@/lib/property-store";

/**
 * Lista de imóveis publicados. Dinâmica (connection) de propósito: o que o corretor edita
 * no painel precisa aparecer na hora, sem refazer o build.
 */
export async function PropertyGrid({ tenantId }: { tenantId: string }) {
  await connection();
  const list = await listPublished(tenantId);

  if (list.length === 0) {
    return <p className="mt-8 text-muted">Nenhum imóvel publicado no momento.</p>;
  }

  return (
    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((p) => (
        <Link
          key={p.id}
          href={`/${tenantId}/imovel/${p.id}`}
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
              {p.area} m² · {plural(p.bedrooms, "quarto")} · {p.bathrooms} banh. · {plural(p.parking, "vaga")}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

export const GridFallback = () => (
  <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
    {[0, 1, 2].map((i) => (
      <div key={i} className="aspect-[4/5] animate-pulse rounded-(--radius) bg-ink/5" />
    ))}
  </div>
);
