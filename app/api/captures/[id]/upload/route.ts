import { createWriteStream } from "node:fs";
import { unlink } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { checkAdmin } from "@/lib/pipeline/auth";
import { FILES_DIR, getCapture, saveCapture } from "@/lib/pipeline/store";
import path from "node:path";

const LOCAL_MAX = 300 * 1024 ** 2; // 300 MB: upload local é só para desenvolvimento

/**
 * Upload local (provedor mock). Com o provedor real o navegador envia direto à URL pré-assinada,
 * porque um vídeo de apartamento não cabe no limite de corpo das funções serverless.
 */
export async function PUT(req: Request, ctx: RouteContext<"/api/captures/[id]/upload">) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const c = await getCapture(id);
  if (!c) return Response.json({ error: "não encontrada" }, { status: 404 });
  if (c.provider !== "mock" || c.status !== "awaiting_upload")
    return Response.json({ error: "upload local não se aplica a esta captura" }, { status: 409 });
  if (!req.body) return Response.json({ error: "corpo vazio" }, { status: 400 });

  const dest = path.join(FILES_DIR, `${c.id}.src`);
  let received = 0;
  const body = Readable.fromWeb(req.body as import("node:stream/web").ReadableStream);
  body.on("data", (chunk: Buffer) => {
    received += chunk.length;
    if (received > LOCAL_MAX) body.destroy(new Error("arquivo grande demais para upload local"));
  });
  try {
    await pipeline(body, createWriteStream(dest));
  } catch (e) {
    await unlink(dest).catch(() => {});
    return Response.json({ error: (e as Error).message }, { status: 413 });
  }
  return Response.json({ capture: await saveCapture({ ...c, status: "uploaded", size: received }) });
}
