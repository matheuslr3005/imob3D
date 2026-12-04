#!/usr/bin/env node
/**
 * Importa um modelo de splat JÁ PRONTO como captura "ready" — só para desenvolvimento/teste do
 * viewer sem passar pelo provedor de reconstrução (ex.: testar com uma cena real de domínio público).
 *
 *   node scripts/import-splat.mjs <tenantId> <propertyId> <furnished|empty> <arquivo-local>
 *
 * Não aceita URL de propósito: baixe o arquivo você mesmo, confira a licença e passe o caminho.
 * Recusa rodar com NODE_ENV=production.
 */
import { randomBytes } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

if (process.env.NODE_ENV === "production") {
  console.error("recusado: importação manual não é permitida em produção");
  process.exit(1);
}
const [tenantId, propertyId, variant, src] = process.argv.slice(2);
if (!tenantId || !propertyId || !["furnished", "empty"].includes(variant) || !src) {
  console.error("uso: node scripts/import-splat.mjs <tenantId> <propertyId> <furnished|empty> <arquivo>");
  process.exit(1);
}
const ext = path.extname(src).slice(1).toLowerCase();
if (!["spz", "ply", "splat"].includes(ext)) {
  console.error("formato não suportado (use .spz, .ply ou .splat)");
  process.exit(1);
}
const size = (await stat(src)).size;
const id = randomBytes(8).toString("hex");
const root = path.join(process.cwd(), ".data");
await mkdir(path.join(root, "captures"), { recursive: true });
await mkdir(path.join(root, "files"), { recursive: true });
await copyFile(src, path.join(root, "files", `${id}.${ext}`));
const now = new Date().toISOString();
const capture = {
  id, tenantId, propertyId, variant, provider: "import", status: "ready",
  filename: path.basename(src), contentType: "application/octet-stream", size,
  model: { format: ext, file: `${id}.${ext}`, bytes: size },
  transform: { scale: 1, rotX: 180, rotY: 0, rotZ: 0, offsetX: 0, offsetY: 0, offsetZ: 0 },
  createdAt: now, updatedAt: now,
};
await writeFile(path.join(root, "captures", `${id}.json`), JSON.stringify(capture, null, 2));
console.log(`importada: ${id} (${variant}, ${(size / 1024 ** 2).toFixed(1)} MB)`);
