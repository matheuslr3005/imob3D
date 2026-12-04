import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Capture, CaptureVariant } from "./types";

/**
 * Armazenamento em disco, só para desenvolvimento / servidor único.
 *
 * ATENÇÃO: o disco da Vercel é efêmero e somente leitura. Em produção, trocar este módulo por
 * banco de dados (metadados) + Vercel Blob / S3 (arquivos). A interface pública é pequena de propósito.
 */
const ROOT = path.join(process.cwd(), ".data");
const CAPTURES = path.join(ROOT, "captures");
const FILES = path.join(ROOT, "files");

const ID_RE = /^[a-f0-9]{16}$/;
export const isCaptureId = (s: string) => ID_RE.test(s);

const ensure = async () => {
  await mkdir(CAPTURES, { recursive: true });
  await mkdir(FILES, { recursive: true });
};

export const newCaptureId = () => randomBytes(8).toString("hex");

export const filePath = (name: string) => {
  // nomes são sempre gerados por nós (<id>.<ext>); nunca aceitar caminho vindo do cliente
  if (!/^[a-f0-9]{16}\.[a-z0-9]{2,5}$/.test(name)) throw new Error("nome de arquivo inválido");
  return path.join(FILES, name);
};

export const getCapture = async (id: string): Promise<Capture | null> => {
  if (!isCaptureId(id)) return null;
  try {
    return JSON.parse(await readFile(path.join(CAPTURES, `${id}.json`), "utf8")) as Capture;
  } catch {
    return null;
  }
};

export const saveCapture = async (c: Capture): Promise<Capture> => {
  await ensure();
  const next = { ...c, updatedAt: new Date().toISOString() };
  const target = path.join(CAPTURES, `${c.id}.json`);
  const tmp = `${target}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(tmp, JSON.stringify(next, null, 2));
  await rename(tmp, target); // escrita atômica
  return next;
};

export const listCaptures = async (filter?: { tenantId?: string; propertyId?: string }) => {
  await ensure();
  const out: Capture[] = [];
  for (const f of await readdir(CAPTURES)) {
    if (!f.endsWith(".json")) continue;
    const c = await getCapture(f.slice(0, -5));
    if (!c) continue;
    if (filter?.tenantId && c.tenantId !== filter.tenantId) continue;
    if (filter?.propertyId && c.propertyId !== filter.propertyId) continue;
    out.push(c);
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

export const findByProviderScene = async (providerSceneId: string) =>
  (await listCaptures()).find((c) => c.providerSceneId === providerSceneId) ?? null;

/** Captura pronta mais recente de cada versão do imóvel (usada pelo tour público). */
export const readyModels = async (tenantId: string, propertyId: string) => {
  const list = await listCaptures({ tenantId, propertyId });
  const pick = (v: CaptureVariant) => list.find((c) => c.variant === v && c.status === "ready" && c.model);
  return { furnished: pick("furnished"), empty: pick("empty") };
};

export const fileSize = async (name: string) => {
  try {
    return (await stat(filePath(name))).size;
  } catch {
    return 0;
  }
};

export const writeModelFile = async (name: string, data: Uint8Array) => {
  await ensure();
  await writeFile(filePath(name), data);
};

export const FILES_DIR = FILES;
