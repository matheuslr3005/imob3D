import { assertWritable, storageDownResponse, withStorage } from "@/lib/db";
import { activeProvider } from "@/lib/pipeline";
import { checkAdmin } from "@/lib/pipeline/auth";
import { listCaptures, newCaptureId, saveCapture } from "@/lib/pipeline/store";
import {
  QUALITY_CAP,
  defaultTransform,
  type Capture,
  type CaptureQuality,
  type CaptureVariant,
} from "@/lib/pipeline/types";
import { getOne } from "@/lib/property-store";

const MAX_BYTES = 5 * 1024 ** 3; // limite do provedor
const OK_TYPES = /^(video\/[\w.+-]+|application\/zip|application\/x-zip-compressed)$/;

export async function GET(req: Request) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const u = new URL(req.url);
  return withStorage(async () => {
    const list = await listCaptures({
      tenantId: u.searchParams.get("tenantId") ?? undefined,
      propertyId: u.searchParams.get("propertyId") ?? undefined,
    });
    return Response.json({ captures: list });
  });
}

export async function POST(req: Request) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  return withStorage(() => createCapture(req));
}

async function createCapture(req: Request): Promise<Response> {

  const b = await req.json().catch(() => null);
  const tenantId = typeof b?.tenantId === "string" ? b.tenantId : "";
  const propertyId = typeof b?.propertyId === "string" ? b.propertyId : "";
  const variant: CaptureVariant | null =
    b?.variant === "furnished" || b?.variant === "empty" ? b.variant : null;
  const quality: CaptureQuality =
    b?.quality === undefined ? "standard" : (b.quality as CaptureQuality);
  const contentType = typeof b?.contentType === "string" ? b.contentType : "";
  const size = Number(b?.size);
  const filename = typeof b?.filename === "string" ? b.filename.slice(0, 200) : "";

  const property = await getOne(tenantId, propertyId);
  if (!property) return Response.json({ error: "imóvel não encontrado" }, { status: 404 });
  if (!variant) return Response.json({ error: "variant deve ser furnished ou empty" }, { status: 400 });
  if (typeof quality !== "string" || !Object.hasOwn(QUALITY_CAP, quality))
    return Response.json({ error: "quality deve ser light, standard ou high" }, { status: 400 });
  if (!OK_TYPES.test(contentType))
    return Response.json({ error: "envie um vídeo (mp4/mov) ou um .zip de fotos" }, { status: 400 });
  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES)
    return Response.json({ error: "tamanho inválido (máx. 5 GB)" }, { status: 400 });

  let provider;
  try {
    provider = activeProvider();
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 503 });
  }

  // antes de gastar o provedor: sem onde gravar a captura, recusar (lança StorageNotConfigured → 503)
  assertWritable("Armazenamento de capturas");

  const id = newCaptureId();
  try {
    const { providerSceneId, upload } = await provider.create({
      captureId: id,
      title: `${property.title} (${variant === "furnished" ? "mobiliado" : "vazio"})`,
      contentType,
      size,
      capMax: QUALITY_CAP[quality],
    });
    const capture: Capture = {
      id,
      tenantId,
      propertyId,
      variant,
      quality,
      provider: provider.name,
      providerSceneId,
      status: "awaiting_upload",
      filename,
      contentType,
      size,
      transform: { ...defaultTransform },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveCapture(capture);
    return Response.json({ capture, upload }, { status: 201 });
  } catch (e) {
    if (storageDownResponse(e)) throw e;
    console.error("[pipeline] create falhou", e);
    return Response.json({ error: "o provedor recusou a criação da captura" }, { status: 502 });
  }
}
