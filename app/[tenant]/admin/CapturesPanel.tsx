"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { QUALITY_LABEL, type Capture, type CaptureQuality } from "@/lib/pipeline/types";

type Prop = { id: string; title: string };

const STAGE_LABEL: Record<string, string> = {
  queued: "Na fila",
  extracting_frames: "Extraindo quadros do vídeo",
  estimating_poses: "Calculando posições da câmera",
  running_sfm: "Calculando posições da câmera",
  training: "Treinando o modelo 3D",
  exporting: "Exportando",
  compressing: "Comprimindo",
};

const STATUS_LABEL: Record<Capture["status"], string> = {
  awaiting_upload: "Aguardando arquivo",
  uploaded: "Arquivo enviado",
  processing: "Processando",
  ready: "Pronto",
  failed: "Falhou",
};

export default function CapturesPanel({ tenantId, properties }: { tenantId: string; properties: Prop[] }) {
  const [key, setKey] = useState("");
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const [variant, setVariant] = useState<"furnished" | "empty">("furnished");
  const [quality, setQuality] = useState<CaptureQuality>("standard");
  const [file, setFile] = useState<File | null>(null);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const keyRef = useRef(key);

  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  useEffect(() => {
    // a chave fica só neste navegador
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKey(localStorage.getItem("imob3d-admin-key") ?? "");
  }, []);

  const headers = useCallback(
    (extra: Record<string, string> = {}) => ({ "x-admin-key": keyRef.current, ...extra }),
    [],
  );

  const load = useCallback(async () => {
    const res = await fetch(`/api/captures?tenantId=${tenantId}`, { headers: headers() });
    if (res.status === 401) return setError("Chave de admin incorreta.");
    if (!res.ok) return;
    setError((e) => (e === "Chave de admin incorreta." ? null : e));
    setCaptures((await res.json()).captures);
  }, [tenantId, headers]);

  // lista inicial e polling dos que estão processando
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load, key]);

  useEffect(() => {
    const active = captures.filter((c) => c.status === "processing");
    if (!active.length) return;
    const t = setInterval(async () => {
      const updated = await Promise.all(
        active.map((c) =>
          fetch(`/api/captures/${c.id}`, { headers: headers() })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => j?.capture as Capture | undefined)
            .catch(() => undefined),
        ),
      );
      setCaptures((prev) => prev.map((c) => updated.find((u) => u?.id === c.id) ?? c));
    }, 3000);
    return () => clearInterval(t);
  }, [captures, headers]);

  const upload = (url: string, f: File, extra: Record<string, string>) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      for (const [k, v] of Object.entries(extra)) xhr.setRequestHeader(k, v);
      xhr.upload.onprogress = (e) => e.lengthComputable && setUploadPct(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`upload falhou (${xhr.status})`)));
      xhr.onerror = () => reject(new Error("upload falhou (rede ou CORS)"));
      xhr.send(f);
    });

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setUploadPct(0);
    try {
      localStorage.setItem("imob3d-admin-key", key);
      const contentType = file.type || (file.name.endsWith(".zip") ? "application/zip" : "video/mp4");
      const created = await fetch("/api/captures", {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          tenantId, propertyId, variant, quality, filename: file.name, contentType, size: file.size,
        }),
      });
      const cj = await created.json();
      if (!created.ok) throw new Error(cj.error ?? "erro ao criar captura");

      const target = cj.upload as { kind: "direct" | "local"; url: string; headers?: Record<string, string> };
      await upload(
        target.url,
        file,
        target.kind === "local" ? { "x-admin-key": key, "Content-Type": contentType } : (target.headers ?? {}),
      );

      const started = await fetch(`/api/captures/${cj.capture.id}/process`, { method: "POST", headers: headers() });
      const sj = await started.json();
      if (!started.ok) throw new Error(sj.error ?? "erro ao iniciar processamento");
      setFile(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setUploadPct(null);
    }
  };

  const titleOf = (id: string) => properties.find((p) => p.id === id)?.title ?? id;

  return (
    <div className="mt-8 space-y-10">
      <section className="space-y-4 rounded-(--radius) bg-surface-alt p-5 ring-1 ring-ink/10">
        <label className="block text-sm">
          <span className="font-semibold">Chave de admin</span>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="ADMIN_KEY (deixe vazio em desenvolvimento)"
            className="mt-1 w-full rounded-(--radius) border border-ink/20 bg-surface px-3 py-2"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-semibold">Imóvel</span>
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="mt-1 w-full rounded-(--radius) border border-ink/20 bg-surface px-3 py-2"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Esta captura mostra o imóvel…</span>
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as "furnished" | "empty")}
              className="mt-1 w-full rounded-(--radius) border border-ink/20 bg-surface px-3 py-2"
            >
              <option value="furnished">Mobiliado</option>
              <option value="empty">Vazio</option>
            </select>
          </label>
        </div>
        <label className="block text-sm">
          <span className="font-semibold">Peso do modelo</span>
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as CaptureQuality)}
            className="mt-1 w-full rounded-(--radius) border border-ink/20 bg-surface px-3 py-2"
          >
            {(Object.keys(QUALITY_LABEL) as CaptureQuality[]).map((q) => (
              <option key={q} value={q}>
                {QUALITY_LABEL[q]}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted">
            “Leve” carrega rápido em celulares simples; “Alta” é mais fiel, mas pesa mais.
          </span>
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Vídeo (.mp4/.mov, mínimo 30 s) ou fotos (.zip)</span>
          <input
            type="file"
            accept="video/*,.zip,application/zip"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm"
          />
        </label>
        <button
          onClick={submit}
          disabled={!file || busy}
          className="rounded-(--radius) bg-brand px-5 py-2.5 font-semibold text-brand-ink disabled:opacity-50"
        >
          {busy ? (uploadPct !== null && uploadPct < 100 ? `Enviando… ${uploadPct}%` : "Iniciando…") : "Enviar e gerar 3D"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </section>

      <section>
        <h2 className="text-xl">Capturas</h2>
        {captures.length === 0 && <p className="mt-3 text-sm text-muted">Nenhuma captura ainda.</p>}
        <ul className="mt-3 space-y-3">
          {captures.map((c) => (
            <li key={c.id} className="rounded-(--radius) bg-surface-alt p-4 ring-1 ring-ink/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{titleOf(c.propertyId)}</p>
                  <p className="text-xs text-muted">
                    {c.variant === "furnished" ? "Mobiliado" : "Vazio"} · {c.filename} ·{" "}
                    {(c.size / 1024 ** 2).toFixed(1)} MB · {c.provider}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    c.status === "ready"
                      ? "bg-green-600 text-white"
                      : c.status === "failed"
                        ? "bg-red-600 text-white"
                        : "bg-accent text-black"
                  }`}
                >
                  {STATUS_LABEL[c.status]}
                </span>
              </div>
              {c.status === "processing" && (
                <div className="mt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className="h-full bg-brand transition-all"
                      style={{ width: `${c.progress ?? 5}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {STAGE_LABEL[c.stage ?? ""] ?? c.stage ?? "Processando"}
                    {c.progress != null ? ` · ${c.progress}%` : ""}
                  </p>
                </div>
              )}
              {c.status === "failed" && <p className="mt-2 text-sm text-red-600">{c.error}</p>}
              {c.status === "ready" && (
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  <Link href={`/${tenantId}/imovel/${c.propertyId}/tour`} className="font-semibold text-brand underline">
                    Abrir tour fotorrealista →
                  </Link>
                  <Link href={`/${tenantId}/admin/calibrar/${c.id}`} className="font-semibold text-brand underline">
                    Calibrar escala e piso
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
