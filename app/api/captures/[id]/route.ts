import { refresh } from "@/lib/pipeline";
import { checkAdmin } from "@/lib/pipeline/auth";
import { getCapture, saveCapture } from "@/lib/pipeline/store";
import type { ModelTransform } from "@/lib/pipeline/types";

/** Status da captura. Se estiver processando, consulta o provedor (polling feito pelo painel). */
export async function GET(req: Request, ctx: RouteContext<"/api/captures/[id]">) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const c = await getCapture(id);
  if (!c) return Response.json({ error: "não encontrada" }, { status: 404 });
  try {
    return Response.json({ capture: await refresh(c) });
  } catch (e) {
    console.error("[pipeline] refresh falhou", e);
    // erro transitório do provedor: devolve o último estado conhecido
    return Response.json({ capture: c, warning: "falha ao consultar o provedor; tentando de novo" });
  }
}

const TRANSFORM_KEYS: (keyof ModelTransform)[] = [
  "scale", "rotX", "rotY", "rotZ", "offsetX", "offsetY", "offsetZ",
];

/** Calibração do modelo no tour (escala, rotação, altura do piso). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/captures/[id]">) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const c = await getCapture(id);
  if (!c) return Response.json({ error: "não encontrada" }, { status: 404 });
  const b = await req.json().catch(() => null);
  const t = { ...c.transform };
  for (const k of TRANSFORM_KEYS) {
    const v = b?.transform?.[k];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 10_000)
      return Response.json({ error: `valor inválido em ${k}` }, { status: 400 });
    t[k] = v;
  }
  if (t.scale <= 0) return Response.json({ error: "scale deve ser > 0" }, { status: 400 });
  return Response.json({ capture: await saveCapture({ ...c, transform: t }) });
}
