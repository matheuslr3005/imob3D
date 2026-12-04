import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Guarda das rotas administrativas. Elas gastam créditos do provedor de reconstrução,
 * então NUNCA ficam abertas em produção.
 *
 * - Defina ADMIN_KEY e envie no header `x-admin-key`.
 * - Sem ADMIN_KEY: liberado só em desenvolvimento local.
 * (Solução provisória: o passo seguinte é login real por imobiliária.)
 */
export const checkAdmin = (req: Request): Response | null => {
  const expected = process.env.ADMIN_KEY;
  if (!expected) {
    if (process.env.NODE_ENV !== "production") return null;
    return Response.json({ error: "ADMIN_KEY não configurada" }, { status: 503 });
  }
  const got = req.headers.get("x-admin-key") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  return null;
};
