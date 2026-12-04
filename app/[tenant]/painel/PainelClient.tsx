"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Photo } from "@/components/PhotoPlaceholder";
import { formatPrice, plural, type Property } from "@/lib/properties";
import type { Capture } from "@/lib/pipeline/types";

type Form = {
  title: string;
  neighborhood: string;
  city: string;
  mode: "venda" | "aluguel";
  price: string;
  condo: string;
  area: string;
  bedrooms: string;
  bathrooms: string;
  parking: string;
  description: string;
  features: string;
  published: boolean;
};

const emptyForm = (city = ""): Form => ({
  title: "",
  neighborhood: "",
  city,
  mode: "venda",
  price: "",
  condo: "",
  area: "",
  bedrooms: "2",
  bathrooms: "1",
  parking: "0",
  description: "",
  features: "",
  published: true,
});

const toForm = (p: Property): Form => ({
  title: p.title,
  neighborhood: p.neighborhood,
  city: p.city,
  mode: p.mode,
  price: String(p.price),
  condo: p.condo === undefined ? "" : String(p.condo),
  area: String(p.area),
  bedrooms: String(p.bedrooms),
  bathrooms: String(p.bathrooms),
  parking: String(p.parking),
  description: p.description,
  features: p.features.join(", "),
  published: p.published !== false,
});

const toPayload = (f: Form) => ({
  title: f.title,
  neighborhood: f.neighborhood,
  city: f.city,
  mode: f.mode,
  price: Number(f.price),
  condo: f.condo.trim() === "" ? null : Number(f.condo),
  area: Number(f.area),
  bedrooms: Number(f.bedrooms),
  bathrooms: Number(f.bathrooms),
  parking: Number(f.parking),
  description: f.description,
  features: f.features
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  published: f.published,
});

const input = "mt-1 w-full rounded-(--radius) border border-ink/20 bg-surface px-3 py-2 text-sm";

function PropertyForm({
  initial,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  initial: Form;
  submitLabel: string;
  busy: boolean;
  onSubmit: (f: Form) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState(initial);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const field = (label: string, k: keyof Form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm">
      <span className="font-semibold">{label}</span>
      <input
        className={input}
        value={f[k] as string}
        onChange={(e) => set(k, e.target.value as never)}
        {...props}
      />
    </label>
  );

  return (
    <form
      className="mt-4 space-y-4 border-t border-ink/10 pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(f);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{field("Título do anúncio", "title", { required: true, maxLength: 120 })}</div>
        {field("Bairro", "neighborhood", { required: true })}
        {field("Cidade", "city", { required: true })}
        <label className="block text-sm">
          <span className="font-semibold">Modalidade</span>
          <select className={input} value={f.mode} onChange={(e) => set("mode", e.target.value as Form["mode"])}>
            <option value="venda">Venda</option>
            <option value="aluguel">Aluguel</option>
          </select>
        </label>
        {field(f.mode === "aluguel" ? "Aluguel por mês (R$)" : "Preço (R$)", "price", {
          type: "number",
          min: 1,
          step: "any",
          required: true,
          inputMode: "decimal",
        })}
        {field("Condomínio (R$)", "condo", { type: "number", min: 0, step: "any", inputMode: "decimal" })}
        {field("Área (m²)", "area", { type: "number", min: 1, step: "any", required: true })}
        {field("Quartos", "bedrooms", { type: "number", min: 0, max: 50, step: 1, required: true })}
        {field("Banheiros", "bathrooms", { type: "number", min: 0, max: 50, step: 1 })}
        {field("Vagas", "parking", { type: "number", min: 0, max: 50, step: 1 })}
      </div>
      <label className="block text-sm">
        <span className="font-semibold">Descrição</span>
        <textarea
          className={input}
          rows={3}
          maxLength={2000}
          value={f.description}
          onChange={(e) => set("description", e.target.value)}
        />
      </label>
      {field("Características (separadas por vírgula)", "features", { placeholder: "Varanda, Suíte, Pet friendly" })}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} />
        <span>Publicado no site</span>
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-(--radius) bg-brand px-5 py-2 text-sm font-semibold text-brand-ink disabled:opacity-50"
        >
          {busy ? "Salvando…" : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-(--radius) border border-ink/20 px-4 py-2 text-sm font-semibold"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function PainelClient({
  tenantId,
  tenantName,
  domain,
}: {
  tenantId: string;
  tenantName: string;
  domain?: string;
}) {
  const [key, setKey] = useState<string | null>(null);
  const [list, setList] = useState<Property[] | null>(null);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null); // id | "new"
  const [origin, setOrigin] = useState("");
  const [status, setStatus] = useState<{ database: string; databaseOk: boolean; models: string } | null>(null);

  useEffect(() => {
    // a chave de admin e o endereço do site só existem no navegador
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKey(localStorage.getItem("imob3d-admin-key") ?? "");
    setOrigin(window.location.origin);
  }, []);

  const headers = useCallback(
    (extra: Record<string, string> = {}) => ({ "x-admin-key": key ?? "", ...extra }),
    [key],
  );

  const load = useCallback(async () => {
    const [pr, cr] = await Promise.all([
      fetch(`/api/properties?tenantId=${tenantId}`, { headers: headers() }),
      fetch(`/api/captures?tenantId=${tenantId}`, { headers: headers() }),
    ]);
    if (pr.status === 401) return setError("Chave de admin incorreta.");
    if (!pr.ok) return setError("Não foi possível carregar os imóveis.");
    setError(null);
    setList((await pr.json()).properties);
    if (cr.ok) setCaptures((await cr.json()).captures);
    const sr = await fetch("/api/status", { headers: headers() });
    if (sr.ok) setStatus(await sr.json());
  }, [tenantId, headers]);

  useEffect(() => {
    if (key === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [key, load]);

  const call = async (url: string, init: RequestInit, ok: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const r = await fetch(url, { ...init, headers: headers({ "Content-Type": "application/json" }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "erro ao salvar");
      setNotice(ok);
      setEditing(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const create = (f: Form) =>
    call("/api/properties", { method: "POST", body: JSON.stringify({ tenantId, property: toPayload(f) }) }, "Imóvel criado.");
  const update = (id: string, body: object, ok = "Alterações salvas.") =>
    call(`/api/properties/${id}?tenantId=${tenantId}`, { method: "PATCH", body: JSON.stringify(body) }, ok);
  const remove = (p: Property) => {
    if (!confirm(`Excluir "${p.title}"? Isto não pode ser desfeito.`)) return;
    return call(`/api/properties/${p.id}?tenantId=${tenantId}`, { method: "DELETE" }, "Imóvel excluído.");
  };

  const tourOf = (id: string) => {
    const ready = captures.filter((c) => c.propertyId === id && c.status === "ready");
    return {
      furnished: ready.some((c) => c.variant === "furnished"),
      empty: ready.some((c) => c.variant === "empty"),
    };
  };

  // o cliente divulga o domínio próprio; sem domínio ainda, vale o endereço da plataforma
  const publicUrl = domain ? `https://${domain}` : `${origin}/${tenantId}`;
  const published = list?.filter((p) => p.published !== false).length ?? 0;

  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <p className="text-sm font-semibold tracking-widest text-accent uppercase">Painel do operador</p>
      <h1 className="mt-1 text-3xl">Imóveis de {tenantName}</h1>
      <p className="mt-2 text-muted">
        Cadastre, edite o preço e publique. O que você salva aparece na hora no site do cliente.
        <Link href="/admin" className="ml-1 underline">
          Todos os clientes
        </Link>
      </p>

      {status && (
        <p className="mt-3 text-xs text-muted" data-testid="storage-status">
          Banco: {status.database === "postgres" ? (status.databaseOk ? "Postgres conectado ✓" : "Postgres NÃO responde ✗") : status.database === "arquivos" ? "arquivos locais (só desenvolvimento)" : "não configurado ✗ (só demonstração; edições não salvam)"}
          {" · "}Modelos 3D: {status.models === "blob" ? "Blob ✓" : status.models === "arquivos" ? "disco local (só desenvolvimento)" : "não configurado ✗"}
        </p>
      )}

      <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-(--radius) bg-surface-alt p-4 ring-1 ring-ink/10">
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Site do cliente {!domain && <span className="font-normal text-muted">(sem domínio próprio ainda)</span>}</p>
          <Link href={domain ? publicUrl : `/${tenantId}`} className="break-all text-brand underline">
            {publicUrl}
          </Link>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigator.clipboard?.writeText(publicUrl).then(() => setNotice("Link copiado."))}
            className="rounded-(--radius) border border-ink/20 px-3 py-2 text-sm font-semibold"
          >
            Copiar link
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Veja os imóveis com tour 3D: ${publicUrl}`)}`}
            className="rounded-(--radius) bg-brand px-3 py-2 text-sm font-semibold text-brand-ink"
          >
            Enviar no WhatsApp
          </a>
        </div>
      </section>

      <label className="mt-4 block text-sm">
        <span className="font-semibold">Chave de admin</span>
        <input
          type="password"
          value={key ?? ""}
          onChange={(e) => setKey(e.target.value)}
          onBlur={() => key !== null && localStorage.setItem("imob3d-admin-key", key)}
          placeholder="ADMIN_KEY (deixe vazio em desenvolvimento)"
          className={input}
        />
        <span className="mt-1 block text-xs text-muted">
          Acesso só do operador. A chave fica salva apenas neste navegador.
        </span>
      </label>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {notice && <p className="mt-4 text-sm text-green-700">{notice}</p>}

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-xl">
          Imóveis{list ? ` (${published} publicados de ${list.length})` : ""}
        </h2>
        <button
          onClick={() => setEditing(editing === "new" ? null : "new")}
          className="rounded-(--radius) bg-brand px-4 py-2 text-sm font-semibold text-brand-ink"
        >
          + Novo imóvel
        </button>
      </div>

      {editing === "new" && (
        <div className="mt-4 rounded-(--radius) bg-surface-alt p-5 ring-1 ring-ink/10">
          <h3 className="text-lg">Novo imóvel</h3>
          <PropertyForm
            initial={emptyForm()}
            submitLabel="Criar imóvel"
            busy={busy}
            onSubmit={create}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {list === null && !error && <p className="mt-6 text-sm text-muted">Carregando…</p>}
      {list?.length === 0 && <p className="mt-6 text-sm text-muted">Nenhum imóvel ainda. Crie o primeiro.</p>}

      <ul className="mt-4 space-y-3">
        {list?.map((p) => {
          const tour = tourOf(p.id);
          const draft = p.published === false;
          return (
            <li key={p.id} className="rounded-(--radius) bg-surface-alt p-4 ring-1 ring-ink/10">
              <div className="flex gap-4">
                <Photo photo={p.photos[0]} className="hidden h-20 w-28 shrink-0 rounded-(--radius) sm:block" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.title}</p>
                      <p className="text-xs text-muted">
                        {p.neighborhood} · {p.area} m² · {plural(p.bedrooms, "quarto")}
                      </p>
                    </div>
                    <p className="text-lg font-bold text-brand">{formatPrice(p)}</p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                    <span className={`rounded-full px-2.5 py-1 ${draft ? "bg-ink/10" : "bg-green-600 text-white"}`}>
                      {draft ? "Rascunho" : "Publicado"}
                    </span>
                    <span className="rounded-full bg-ink/10 px-2.5 py-1 uppercase">{p.mode}</span>
                    <span className={`rounded-full px-2.5 py-1 ${tour.furnished ? "bg-accent text-black" : "bg-ink/5 text-muted"}`}>
                      3D mobiliado {tour.furnished ? "✓" : "—"}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 ${tour.empty ? "bg-accent text-black" : "bg-ink/5 text-muted"}`}>
                      3D vazio {tour.empty ? "✓" : "—"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <button onClick={() => setEditing(editing === p.id ? null : p.id)} className="text-brand underline">
                  {editing === p.id ? "Fechar edição" : "Editar"}
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    update(p.id, { published: draft }, draft ? "Imóvel publicado." : "Imóvel despublicado.")
                  }
                  className="underline disabled:opacity-50"
                >
                  {draft ? "Publicar" : "Despublicar"}
                </button>
                {!draft && (
                  <Link href={`/${tenantId}/imovel/${p.id}`} className="underline">
                    Ver no site
                  </Link>
                )}
                <Link href={`/${tenantId}/admin`} className="underline">
                  Enviar vídeo para o 3D
                </Link>
                <button disabled={busy} onClick={() => remove(p)} className="text-red-600 underline disabled:opacity-50">
                  Excluir
                </button>
              </div>

              {editing === p.id && (
                <PropertyForm
                  initial={toForm(p)}
                  submitLabel="Salvar alterações"
                  busy={busy}
                  onSubmit={(f) => update(p.id, toPayload(f))}
                  onCancel={() => setEditing(null)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
