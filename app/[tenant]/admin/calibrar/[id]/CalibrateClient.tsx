"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import TourViewer from "@/components/tour/TourViewer";
import type { Capture, ModelTransform } from "@/lib/pipeline/types";

const NEUTRAL_STYLE = { floor: "#c9c2b8", wall: "#efece6", accent: "#888888" };

type Field = { key: keyof ModelTransform; label: string; min: number; max: number; step: number; unit: string };

const FIELDS: Field[] = [
  { key: "rotX", label: "Girar em X (inclinar)", min: -180, max: 180, step: 1, unit: "°" },
  { key: "rotY", label: "Girar em Y (direção)", min: -180, max: 180, step: 1, unit: "°" },
  { key: "rotZ", label: "Girar em Z (rolar)", min: -180, max: 180, step: 1, unit: "°" },
  { key: "scale", label: "Escala", min: 0.05, max: 5, step: 0.01, unit: "×" },
  { key: "offsetX", label: "Deslocar X", min: -20, max: 20, step: 0.05, unit: "m" },
  { key: "offsetY", label: "Altura do piso (Y)", min: -10, max: 10, step: 0.05, unit: "m" },
  { key: "offsetZ", label: "Deslocar Z", min: -20, max: 20, step: 0.05, unit: "m" },
];

const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

export default function CalibrateClient({
  tenantId,
  captureId,
  backHref,
}: {
  tenantId: string;
  captureId: string;
  backHref: string;
}) {
  const [key, setKey] = useState<string | null>(null);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [t, setT] = useState<ModelTransform | null>(null);
  const [saved, setSaved] = useState<ModelTransform | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // a chave de admin fica só neste navegador
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKey(localStorage.getItem("imob3d-admin-key") ?? "");
  }, []);

  useEffect(() => {
    if (key === null) return;
    let alive = true;
    fetch(`/api/captures/${captureId}`, { headers: { "x-admin-key": key } })
      .then(async (r) => {
        if (r.status === 401) throw new Error("Chave de admin incorreta. Abra o painel de capturas e informe a chave.");
        if (!r.ok) throw new Error("Captura não encontrada.");
        return (await r.json()).capture as Capture;
      })
      .then((c) => {
        if (!alive) return;
        setCapture(c);
        setT(c.transform);
        setSaved(c.transform);
      })
      .catch((e: Error) => alive && setMsg({ kind: "err", text: e.message }));
    return () => {
      alive = false;
    };
  }, [key, captureId]);

  const models = useMemo(
    () =>
      capture?.status === "ready" && capture.model && t
        ? { [capture.variant]: { url: `/api/captures/${capture.id}/model`, format: capture.model.format, transform: t } }
        : undefined,
    [capture, t],
  );

  const dirty = !!t && !!saved && JSON.stringify(t) !== JSON.stringify(saved);
  const set = (k: keyof ModelTransform, v: number) => {
    if (!Number.isFinite(v)) return;
    setT((cur) => (cur ? { ...cur, [k]: v } : cur));
    setMsg(null);
  };

  const save = async () => {
    if (!t || key === null) return;
    setSaving(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/captures/${captureId}`, {
        method: "PATCH",
        headers: { "x-admin-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ transform: t }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "erro ao salvar");
      setSaved((j.capture as Capture).transform);
      setMsg({ kind: "ok", text: "Calibração salva. O tour público já usa estes valores." });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const btn = "rounded-(--radius) border border-ink/20 bg-surface px-3 py-1.5 text-sm font-semibold";

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Link href={backHref} className="text-sm text-muted underline">
        ← Capturas
      </Link>
      <h1 className="mt-2 text-3xl">Calibrar modelo 3D</h1>
      <p className="mt-2 max-w-3xl text-muted">
        Ajuste até o piso ficar sobre a grade amarela (quadrados de 1 m) e a haste vermelha medir
        1,8 m (altura de uma pessoa). Mova-se com WASD / arrastando para conferir os cômodos.
      </p>

      {msg && !capture && <p className="mt-6 text-sm text-red-600">{msg.text}</p>}
      {capture && capture.status !== "ready" && (
        <p className="mt-6 text-sm text-muted">Esta captura ainda não está pronta para calibrar.</p>
      )}

      {models && t && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="relative h-[60vh] min-h-96 overflow-hidden rounded-(--radius) bg-black ring-1 ring-ink/10">
            <TourViewer
              style={NEUTRAL_STYLE}
              title="Calibração"
              backHref={backHref}
              variant="embed"
              models={models}
              calibration
            />
          </div>

          <aside className="space-y-4 rounded-(--radius) bg-surface-alt p-4 ring-1 ring-ink/10">
            {FIELDS.map((f) => (
              <div key={f.key} className="text-sm">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`n-${f.key}`} className="font-semibold">
                    {f.label}
                  </label>
                  <span className="flex items-center gap-1">
                    <input
                      id={`n-${f.key}`}
                      type="number"
                      step={f.step}
                      value={Number(t[f.key].toFixed(3))}
                      onChange={(e) => set(f.key, e.target.valueAsNumber)}
                      className="w-20 rounded border border-ink/20 bg-surface px-2 py-0.5 text-right"
                    />
                    <span className="w-4 text-muted">{f.unit}</span>
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={f.label}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={Math.min(f.max, Math.max(f.min, t[f.key]))}
                  onChange={(e) => set(f.key, e.target.valueAsNumber)}
                  className="mt-1 w-full"
                />
              </div>
            ))}

            <div className="flex flex-wrap gap-2 border-t border-ink/10 pt-4">
              <button className={btn} onClick={() => set("rotX", wrap(t.rotX + 180))}>
                Virar de cabeça p/ baixo
              </button>
              <button className={btn} onClick={() => set("rotY", wrap(t.rotY - 90))}>
                ↺ 90°
              </button>
              <button className={btn} onClick={() => set("rotY", wrap(t.rotY + 90))}>
                ↻ 90°
              </button>
              <button className={btn} onClick={() => saved && setT(saved)} disabled={!dirty}>
                Desfazer
              </button>
            </div>

            <button
              onClick={save}
              disabled={!dirty || saving}
              className="w-full rounded-(--radius) bg-brand px-5 py-2.5 font-semibold text-brand-ink disabled:opacity-50"
            >
              {saving ? "Salvando…" : dirty ? "Salvar calibração" : "Sem alterações"}
            </button>
            {msg && (
              <p className={`text-sm ${msg.kind === "ok" ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>
            )}
            <p className="text-xs text-muted">Tenant: {tenantId}</p>
          </aside>
        </div>
      )}
    </main>
  );
}
