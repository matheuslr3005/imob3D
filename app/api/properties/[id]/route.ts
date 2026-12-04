import { checkAdmin } from "@/lib/pipeline/auth";
import { parsePropertyInput } from "@/lib/property-input";
import { withStorage } from "@/lib/db";
import { ID_RE, deleteProperty, updateProperty } from "@/lib/property-store";
import { getTenant } from "@/lib/tenants";

const tenantOf = (req: Request) => new URL(req.url).searchParams.get("tenantId") ?? "";

export async function PATCH(req: Request, ctx: RouteContext<"/api/properties/[id]">) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const tenantId = tenantOf(req);
  if (!getTenant(tenantId) || !ID_RE.test(id)) return Response.json({ error: "não encontrado" }, { status: 404 });
  const parsed = parsePropertyInput(await req.json().catch(() => null), false);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  return withStorage(async () => {
    const p = await updateProperty(tenantId, id, parsed.value);
    return p ? Response.json({ property: p }) : Response.json({ error: "não encontrado" }, { status: 404 });
  });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/properties/[id]">) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const tenantId = tenantOf(req);
  if (!getTenant(tenantId) || !ID_RE.test(id)) return Response.json({ error: "não encontrado" }, { status: 404 });
  return withStorage(async () =>
    (await deleteProperty(tenantId, id))
      ? new Response(null, { status: 204 })
      : Response.json({ error: "não encontrado" }, { status: 404 }),
  );
}
