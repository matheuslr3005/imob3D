import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { filePath, getCapture } from "@/lib/pipeline/store";

/**
 * Modelo 3D pronto. Público de propósito: o tour do cliente final carrega daqui.
 * Só serve capturas "ready"; o id é aleatório (64 bits) e não há rota pública de listagem.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/captures/[id]/model">) {
  const { id } = await ctx.params;
  const c = await getCapture(id);
  if (!c || c.status !== "ready" || !c.model) return new Response("não encontrado", { status: 404 });
  const stream = Readable.toWeb(createReadStream(filePath(c.model.file))) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(c.model.bytes),
      "Cache-Control": "public, max-age=31536000, immutable", // o conteúdo de um id nunca muda
      "X-Splat-Format": c.model.format,
    },
  });
}
