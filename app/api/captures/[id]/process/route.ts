import { providerByName } from "@/lib/pipeline";
import { checkAdmin } from "@/lib/pipeline/auth";
import { getCapture, saveCapture } from "@/lib/pipeline/store";

/**
 * Dispara o processamento depois que o arquivo foi enviado.
 * É aqui que o provedor cobra, por isso só aceita capturas ainda não iniciadas.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/captures/[id]/process">) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const c = await getCapture(id);
  if (!c) return Response.json({ error: "não encontrada" }, { status: 404 });

  if (c.status === "processing" || c.status === "ready") return Response.json({ capture: c }); // idempotente
  const provider = providerByName(c.provider);
  // com upload local, só processa se o arquivo realmente chegou
  if (provider.name === "mock" && c.status !== "uploaded")
    return Response.json({ error: "arquivo ainda não enviado" }, { status: 409 });
  if (c.status === "failed") return Response.json({ error: "captura falhou; crie outra" }, { status: 409 });

  try {
    await provider.start(c);
  } catch (e) {
    console.error("[pipeline] start falhou", e);
    const msg = String((e as Error).message);
    const status = msg.includes("insufficient_credits") ? 402 : msg.includes("source_missing") ? 409 : 502;
    return Response.json({ error: "o provedor não aceitou iniciar o processamento", detail: msg }, { status });
  }
  return Response.json({ capture: await saveCapture({ ...c, status: "processing", stage: "queued", progress: 0 }) });
}
