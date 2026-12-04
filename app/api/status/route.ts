import { diskAllowed, hasDb, withStorage, db } from "@/lib/db";
import { checkAdmin } from "@/lib/pipeline/auth";
import { hasBlob } from "@/lib/pipeline/store";

/**
 * Diagnóstico do armazenamento para o operador. Não expõe segredos: só diz o que está ligado
 * e se o banco realmente responde (faz um `select 1`, não confia só na variável de ambiente).
 */
export async function GET(req: Request) {
  const denied = checkAdmin(req);
  if (denied) return denied;
  return withStorage(async () => {
    const database: "postgres" | "arquivos" | "somente-demonstracao" = hasDb()
      ? "postgres"
      : diskAllowed()
        ? "arquivos"
        : "somente-demonstracao";
    let databaseOk = database !== "somente-demonstracao";
    if (database === "postgres") {
      try {
        await (await db()).query("select 1");
      } catch (e) {
        console.error("[status] banco não respondeu", e);
        databaseOk = false;
      }
    }
    // modelos 3D: Blob; sem ele só há disco em desenvolvimento
    const models = hasBlob() ? "blob" : diskAllowed() ? "arquivos" : "indisponivel";
    return Response.json({ database, databaseOk, models, production: !diskAllowed() });
  });
}
