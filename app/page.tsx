import Link from "next/link";
import { tenantList } from "@/lib/tenants";

const agencies = tenantList.filter((t) => t.kind !== "corretor");
const brokers = tenantList.filter((t) => t.kind === "corretor");

const steps = [
  ["1. Suba fotos e vídeo", "A imobiliária envia as fotos e um vídeo do imóvel pelo painel."],
  ["2. Geramos o modelo 3D", "O processamento reconstrói o espaço e cria as versões mobiliada e vazia."],
  ["3. O cliente anda pelo imóvel", "No site ou no celular: tour 3D, giroscópio e realidade aumentada em tamanho real."],
];

export default function Platform() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16">
      <p className="text-sm font-semibold tracking-widest text-accent uppercase">imob3D · demo</p>
      <h1 className="mt-3 max-w-3xl text-4xl leading-tight md:text-5xl">
        Um site para cada imobiliária. Um tour em realidade aumentada para cada imóvel.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        Cada site é personalizado com nome, logo, cores e tipografia da imobiliária. O diferencial: o
        cliente anda pelo apartamento no celular — com ou sem mobília.
      </p>

      <h2 className="mt-14 text-2xl">Sites de demonstração</h2>
      <p className="mt-1 text-muted">Mesma plataforma, três marcas diferentes.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {agencies.map((t) => (
          <Link
            key={t.id}
            href={`/${t.id}`}
            className="group overflow-hidden ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:shadow-lg"
            style={{ borderRadius: t.theme.radius, background: t.theme.surface, color: t.theme.ink }}
          >
            <div className="p-6" style={{ background: t.theme.brand, color: t.theme.brandInk }}>
              <div
                className="grid h-10 w-10 place-items-center text-lg font-bold"
                style={{ background: t.theme.accent, color: "#000", borderRadius: t.theme.radius }}
              >
                {t.logoMark}
              </div>
              <p className="mt-4 text-xl font-semibold">{t.name}</p>
              <p className="text-sm opacity-80">{t.tagline}</p>
            </div>
            <div className="flex items-center justify-between px-6 py-4 text-sm font-medium">
              <span>
                {t.theme.headingFont} / {t.theme.bodyFont}
              </span>
              <span className="transition group-hover:translate-x-1">Abrir →</span>
            </div>
          </Link>
        ))}
      </div>

      <h2 className="mt-14 text-2xl">Páginas de corretores</h2>
      <p className="mt-1 text-muted">
        A mesma plataforma para o corretor autônomo: uma landing pessoal e um painel para cadastrar e editar os próprios imóveis.
      </p>
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {brokers.map((t) => (
          <Link
            key={t.id}
            href={`/${t.id}`}
            className="group overflow-hidden ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:shadow-lg"
            style={{ borderRadius: t.theme.radius, background: t.theme.surface, color: t.theme.ink }}
          >
            <div className="p-6" style={{ background: t.theme.brand, color: t.theme.brandInk }}>
              <div
                className="grid h-10 w-10 place-items-center text-lg font-bold"
                style={{ background: t.theme.accent, color: "#000", borderRadius: t.theme.radius }}
              >
                {t.logoMark}
              </div>
              <p className="mt-4 text-xl font-semibold">{t.name}</p>
              <p className="text-sm opacity-80">{t.tagline}</p>
            </div>
            <div className="flex items-center justify-between px-6 py-4 text-sm font-medium">
              <span>
                {t.theme.headingFont} / {t.theme.bodyFont}
              </span>
              <span className="transition group-hover:translate-x-1">Abrir →</span>
            </div>
          </Link>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">
        O painel de cada um fica em <code>/&lt;nome&gt;/painel</code> (por exemplo,{" "}
        <Link href="/rafaela/painel" className="underline">
          /rafaela/painel
        </Link>
        ).
      </p>

      <h2 className="mt-14 text-2xl">Como funciona</h2>
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {steps.map(([t, d]) => (
          <div key={t} className="rounded-lg bg-surface-alt p-5 ring-1 ring-ink/10">
            <p className="font-semibold">{t}</p>
            <p className="mt-2 text-sm text-muted">{d}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
