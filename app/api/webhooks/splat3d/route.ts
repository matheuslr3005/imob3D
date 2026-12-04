import { after } from "next/server";
import { refresh } from "@/lib/pipeline";
import { findByProviderScene } from "@/lib/pipeline/store";
import { verifySplatSignature } from "@/lib/pipeline/webhook";

/**
 * Recebe scene.completed / scene.failed do Splat3D.
 *
 * O evento é só um GATILHO: não confiamos no conteúdo, e sim no estado que o provedor informa em
 * GET /v1/scenes/{id} (a própria documentação recomenda isso). Por isso, `refresh` consulta o
 * provedor e baixa o modelo. Respondemos 2xx logo e baixamos depois, para o provedor não repetir.
 */
export async function POST(req: Request) {
  const secret = process.env.SPLAT3D_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "webhook não configurado" }, { status: 503 });

  const raw = await req.text(); // corpo bruto: a assinatura vale sobre os bytes recebidos
  if (!verifySplatSignature(raw, req.headers.get("x-splat-signature"), secret)) {
    return Response.json({ error: "assinatura inválida" }, { status: 401 });
  }

  let sceneId: unknown;
  try {
    sceneId = JSON.parse(raw)?.scene_id;
  } catch {
    return Response.json({ error: "json inválido" }, { status: 400 });
  }
  if (typeof sceneId !== "string") return Response.json({ error: "scene_id ausente" }, { status: 400 });

  const capture = await findByProviderScene(sceneId);
  if (!capture) return Response.json({ ok: true, ignored: "cena desconhecida" }); // 2xx evita retentativas inúteis

  after(async () => {
    try {
      await refresh(capture);
    } catch (e) {
      console.error("[webhook] refresh falhou", e);
    }
  });
  return Response.json({ ok: true });
}
