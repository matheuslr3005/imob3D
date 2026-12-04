import "server-only";
import type { Capture, ModelFormat, PollResult, ReconstructionProvider } from "../types";

/**
 * Adaptador do Splat3D (https://api.splat-3d.com, OpenAPI 1.12).
 *
 * Fluxo da API: POST /v1/scenes → PUT do arquivo na `upload_url` pré-assinada → POST /process
 * → GET /v1/scenes/{id} (polling) → GET /v1/scenes/{id}/download.
 *
 * Requer SPLAT3D_API_KEY (formato s3d_…, escopos read:scenes e write:scenes).
 * Atenção: /process é a chamada que COBRA créditos.
 */
const BASE = process.env.SPLAT3D_API_URL ?? "https://api.splat-3d.com";

class Splat3dError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(`Splat3D ${status} ${code}: ${message}`);
  }
}

const apiKey = () => {
  const k = process.env.SPLAT3D_API_KEY;
  if (!k) throw new Error("SPLAT3D_API_KEY não configurada");
  return k;
};

const call = async (path: string, init: RequestInit = {}, extraHeaders: Record<string, string> = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey()}`, ...extraHeaders, ...(init.headers as object) },
    cache: "no-store",
  });
  if (!res.ok) {
    let code = "unknown";
    let message = res.statusText;
    try {
      const j = await res.json();
      code = j?.error?.code ?? code;
      message = j?.error?.message ?? message;
    } catch {}
    throw new Splat3dError(res.status, code, message);
  }
  return res;
};

/**
 * Webhook só é registrado quando há URL pública https e segredo configurados.
 * (em localhost o provedor não alcança a máquina; nesse caso o painel faz polling)
 */
const webhookFields = () => {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, "");
  const secret = process.env.SPLAT3D_WEBHOOK_SECRET;
  if (!base?.startsWith("https://") || !secret) return {};
  return { webhook_url: `${base}/api/webhooks/splat3d`, webhook_secret: secret };
};

const json = (body: unknown) => ({
  method: "POST",
  body: JSON.stringify(body),
  headers: { "Content-Type": "application/json" },
});

export const splat3d: ReconstructionProvider = {
  name: "splat3d",

  async create({ title, contentType, size, capMax }) {
    const res = await call("/v1/scenes", {
      ...json({
        title,
        content_type: contentType,
        file_size: size,
        preset: process.env.SPLAT3D_PRESET ?? "standard",
        // limite de gaussianas (100 mil a 8 milhões); não altera o preço da cena
        training: { cap_max: capMax },
        ...webhookFields(),
      }),
    });
    const { data } = await res.json();
    return {
      providerSceneId: data.scene_id as string,
      // o PUT precisa repetir o mesmo content_type da criação
      upload: { kind: "direct", url: data.upload_url as string, headers: { "Content-Type": contentType } },
    };
  },

  async start(c: Capture) {
    // Idempotency-Key evita cobrança dupla se repetirmos a chamada
    await call(
      `/v1/scenes/${c.providerSceneId}/process`,
      json({}),
      { "Idempotency-Key": `imob3d-${c.id}` },
    );
  },

  async poll(c: Capture): Promise<PollResult> {
    const res = await call(`/v1/scenes/${c.providerSceneId}`);
    const { data } = await res.json();
    switch (data.status as string) {
      case "complete":
        return { status: "ready", progress: 100 };
      case "failed":
      case "cancelled":
        return { status: "failed", error: data.processing_error ?? `cena ${data.status}` };
      case "uploading": // depois do /process, ainda na fila do provedor
        return { status: "processing", stage: "queued", progress: 0 };
      default:
        return {
          status: "processing",
          stage: data.processing_stage ?? data.status,
          progress: typeof data.processing_pct === "number" ? data.processing_pct : undefined,
        };
    }
  },

  async download(c: Capture) {
    // O viewer (Spark) abre spz e ply. Pedimos spz (menor) e, se a cena não tiver, caímos para ply.
    for (const format of ["spz", "ply"] as const) {
      try {
        const res = await call(`/v1/scenes/${c.providerSceneId}/download?format=${format}`);
        return { data: new Uint8Array(await res.arrayBuffer()), format: format as ModelFormat };
      } catch (e) {
        if (!(e instanceof Splat3dError && e.status === 404) || format === "ply") throw e;
      }
    }
    throw new Error("unreachable");
  },
};
