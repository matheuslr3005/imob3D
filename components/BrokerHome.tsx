import { Suspense } from "react";
import { GridFallback, PropertyGrid } from "@/components/PropertyGrid";
import type { Tenant } from "@/lib/tenants";

const steps = [
  ["Escolha o imóvel", "Veja fotos, preço e detalhes de cada imóvel da carteira."],
  ["Ande pelo celular", "Abra o tour 3D, caminhe pelos cômodos e veja mobiliado ou vazio."],
  ["Visite só o que vale", "Gostou? Eu agendo a visita. O resto você descarta sem sair de casa."],
];

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** Landing pessoal do corretor: ele é a marca. Mesmo tour, mesmo painel de edição. */
export function BrokerHome({ tenant }: { tenant: Tenant }) {
  const b = tenant.broker!;
  const wa = `https://wa.me/${tenant.contact.whatsapp}`;

  return (
    <main>
      <section className="bg-brand text-brand-ink">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-[1.3fr_1fr] md:py-20">
          <div>
            <p className="mb-3 text-sm font-semibold tracking-widest text-accent uppercase">
              {b.role} · {tenant.contact.city}
            </p>
            <h1 className="text-4xl leading-[1.1] md:text-5xl">{tenant.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg opacity-85">{tenant.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#imoveis" className="rounded-(--radius) bg-accent px-6 py-3 font-semibold text-black">
                Ver meus imóveis
              </a>
              <a href={wa} className="rounded-(--radius) border border-current/40 px-6 py-3 font-semibold">
                Falar comigo no WhatsApp
              </a>
            </div>
          </div>

          <div className="flex flex-col items-center text-center md:items-end md:text-right">
            {b.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={b.photoUrl}
                alt={b.fullName}
                className="h-56 w-56 rounded-full object-cover ring-4 ring-accent"
              />
            ) : (
              <div
                className="grid h-56 w-56 place-items-center rounded-full bg-accent font-heading text-6xl text-black ring-4 ring-white/30"
                aria-label={b.fullName}
              >
                {initials(b.fullName)}
              </div>
            )}
            <p className="mt-4 text-2xl font-heading">{b.fullName}</p>
            <p className="text-sm opacity-80">{tenant.contact.creci}</p>
          </div>
        </div>
      </section>

      <section id="imoveis" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-14">
        <h2 className="text-3xl">Imóveis da minha carteira</h2>
        <p className="mt-2 text-muted">Todos com tour 3D, para você conhecer antes de visitar.</p>
        <Suspense fallback={<GridFallback />}>
          <PropertyGrid tenantId={tenant.id} />
        </Suspense>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-5">
        <h2 className="text-3xl">Como funciona</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {steps.map(([t, d], i) => (
            <div key={t} className="rounded-(--radius) bg-surface-alt p-5 ring-1 ring-ink/10">
              <p className="text-sm font-bold text-accent">0{i + 1}</p>
              <p className="mt-1 text-lg font-semibold">{t}</p>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sobre" className="mx-auto mt-16 grid max-w-6xl scroll-mt-20 gap-8 px-5 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-3xl">Sobre mim</h2>
          <p className="mt-4 leading-relaxed text-muted">{b.bio}</p>
        </div>
        <div className="space-y-4 rounded-(--radius) bg-surface-alt p-5 ring-1 ring-ink/10">
          <div>
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">Regiões</p>
            <p className="mt-1">{b.regions.join(" · ")}</p>
          </div>
          <div>
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">Especialidades</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {b.specialties.map((s) => (
                <li key={s} className="rounded-full bg-brand/10 px-3 py-1 text-sm">
                  {s}
                </li>
              ))}
            </ul>
          </div>
          <a
            href={wa}
            className="block rounded-(--radius) bg-brand py-3 text-center font-semibold text-brand-ink"
          >
            Chamar no WhatsApp
          </a>
        </div>
      </section>
    </main>
  );
}
