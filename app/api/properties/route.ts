import { checkAdmin } from "@/lib/pipeline/auth";
import { parsePropertyInput } from "@/lib/property-input";
import { withStorage } from "@/lib/db";
import { createProperty, listAll } from "@/lib/property-store";
import { getTenant } from "@/lib/tenants";

/** Lista TODOS os imóveis (inclusive rascunhos) para o painel. */
export async function GET(req: Request) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const tenantId = new URL(req.url).searchParams.get("tenantId") ?? "";
  if (!getTenant(tenantId)) return Response.json({ error: "imobiliária não encontrada" }, { status: 404 });
  return withStorage(async () => Response.json({ properties: await listAll(tenantId) }));
}

export async function POST(req: Request) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const tenantId = typeof b?.tenantId === "string" ? b.tenantId : "";
  if (!getTenant(tenantId)) return Response.json({ error: "imobiliária não encontrada" }, { status: 404 });
  const parsed = parsePropertyInput(b?.property, true);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  return withStorage(async () =>
    Response.json({ property: await createProperty(tenantId, parsed.value) }, { status: 201 }),
  );
}
