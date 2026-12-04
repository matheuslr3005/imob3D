import Link from "next/link";
import { tenantList } from "@/lib/tenants";

export const metadata = { title: "Operador — clientes", robots: { index: false, follow: false } };

/** Entrada do operador: todos os clientes (imobiliárias e corretores) e o caminho para editar cada um. */
export default function OperatorHome() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <p className="text-sm font-semibold tracking-widest text-accent uppercase">imob3D · operador</p>
      <h1 className="mt-1 text-3xl">Clientes</h1>
      <p className="mt-2 text-muted">
        Cada cliente tem o próprio domínio. As alterações dos imóveis e do 3D são feitas aqui, por você.
        As telas abaixo pedem a chave de admin e não existem nos domínios dos clientes.
      </p>

      <ul className="mt-8 space-y-3">
        {tenantList.map((t) => (
          <li key={t.id} className="rounded-lg bg-surface-alt p-5 ring-1 ring-ink/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-lg font-semibold">{t.name}</p>
                <p className="text-sm text-muted">
                  {t.kind === "corretor" ? "Corretor" : "Imobiliária"} · {t.contact.city}
                </p>
              </div>
              <p className="text-sm">
                {t.domains?.length ? (
                  <span className="rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white">
                    {t.domains.join(", ")}
                  </span>
                ) : (
                  <span className="rounded-full bg-ink/10 px-3 py-1 text-xs font-bold">sem domínio próprio</span>
                )}
              </p>
            </div>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
              <Link href={`/${t.id}/painel`} className="text-brand underline">
                Editar imóveis
              </Link>
              <Link href={`/${t.id}/admin`} className="text-brand underline">
                Capturas 3D
              </Link>
              <Link href={`/${t.id}`} className="underline">
                Ver site
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
