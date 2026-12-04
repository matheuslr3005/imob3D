import "server-only";
import { randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { assertWritable, StorageNotConfigured, db, diskAllowed, hasDb } from "../db";
import type { Capture, CaptureVariant } from "./types";

/**
 * Metadados das capturas: Postgres quando há DATABASE_URL; senão arquivos em .data/ (só desenvolvimento).
 * Arquivos dos modelos (.ply/.spz): Vercel Blob (privado) quando configurado; senão disco, só em desenvolvimento.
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

const diskGet = async (id: string): Promise<Capture | null> => {
  try {
    return JSON.parse(await readFile(path.join(CAPTURES, `${id}.json`), "utf8")) as Capture;
  } catch {
    return null;
  }
};

const diskSave = async (next: Capture): Promise<Capture> => {
  await ensure();
  const c = next;
  const target = path.join(CAPTURES, `${c.id}.json`);
  const tmp = `${target}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(tmp, JSON.stringify(next, null, 2));
  await rename(tmp, target); // escrita atômica
  return next;
};

type Filter = { tenantId?: string; propertyId?: string };

const diskList = async (filter?: Filter) => {
  await ensure();
  const out: Capture[] = [];
  for (const f of await readdir(CAPTURES)) {
    if (!f.endsWith(".json")) continue;
    const c = await diskGet(f.slice(0, -5));
    if (!c) continue;
    if (filter?.tenantId && c.tenantId !== filter.tenantId) continue;
    if (filter?.propertyId && c.propertyId !== filter.propertyId) continue;
    out.push(c);
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

// ───────────────────────── Postgres

const pgGet = async (id: string): Promise<Capture | null> => {
  const r = await (await db()).query("select data from captures where id = $1", [id]);
  return r.rowCount ? (r.rows[0].data as Capture) : null;
};

const pgSave = async (c: Capture): Promise<Capture> => {
  await (await db()).query(
    `insert into captures (id, tenant_id, property_id, variant, status, provider_scene_id, data, created_at, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (id) do update set status = excluded.status, provider_scene_id = excluded.provider_scene_id,
       data = excluded.data, updated_at = excluded.updated_at`,
    [c.id, c.tenantId, c.propertyId, c.variant, c.status, c.providerSceneId ?? null, JSON.stringify(c), c.createdAt, c.updatedAt],
  );
  return c;
};

const pgList = async (filter?: Filter): Promise<Capture[]> => {
  const where: string[] = [];
  const args: string[] = [];
  if (filter?.tenantId) where.push(`tenant_id = $${args.push(filter.tenantId)}`);
  if (filter?.propertyId) where.push(`property_id = $${args.push(filter.propertyId)}`);
  const r = await (await db()).query(
    `select data from captures ${where.length ? `where ${where.join(" and ")}` : ""} order by created_at desc`,
    args,
  );
  return r.rows.map((row) => row.data as Capture);
};

// ───────────────────────── Interface pública (escolhe o backend)

export const getCapture = async (id: string): Promise<Capture | null> => {
  if (!isCaptureId(id)) return null;
  if (hasDb()) return pgGet(id);
  return diskAllowed() ? diskGet(id) : null;
};

export const saveCapture = async (c: Capture): Promise<Capture> => {
  assertWritable("Armazenamento de capturas");
  const next = { ...c, updatedAt: new Date().toISOString() };
  return hasDb() ? pgSave(next) : diskSave(next);
};

export const listCaptures = async (filter?: Filter): Promise<Capture[]> => {
  if (hasDb()) return pgList(filter);
  return diskAllowed() ? diskList(filter) : [];
};

export const findByProviderScene = async (providerSceneId: string) => {
  if (hasDb()) {
    const r = await (await db()).query("select data from captures where provider_scene_id = $1 limit 1", [
      providerSceneId,
    ]);
    return r.rowCount ? (r.rows[0].data as Capture) : null;
  }
  return (await listCaptures()).find((c) => c.providerSceneId === providerSceneId) ?? null;
};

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

/** Blob configurado? Na Vercel, conectar um Blob store ao projeto define BLOB_STORE_ID (OIDC) ou o token. */
export const hasBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

const blobPath = (name: string) => {
  filePath(name); // só valida o formato do nome (<id>.<ext>); nunca confiar em nome vindo de fora
  return `models/${name}`;
};

const FILES_MISSING = () =>
  new StorageNotConfigured("Armazenamento de modelos 3D", "conecte um Vercel Blob store ao projeto (BLOB_STORE_ID)");

const MULTIPART_ABOVE = 50 * 1024 ** 2;

export const writeModelFile = async (name: string, data: Uint8Array) => {
  if (hasBlob()) {
    await put(blobPath(name), Buffer.from(data), {
      access: "private",
      contentType: "application/octet-stream",
      addRandomSuffix: false,
      allowOverwrite: true, // o nome vem do id da captura: regravar o mesmo modelo é seguro
      multipart: data.byteLength > MULTIPART_ABOVE,
    });
    return;
  }
  if (!diskAllowed()) throw FILES_MISSING();
  await ensure();
  await writeFile(filePath(name), data);
};

/** Abre o arquivo do modelo para entrega (stream). null se não existir. */
export const openModelFile = async (name: string): Promise<{ stream: ReadableStream; size: number } | null> => {
  if (hasBlob()) {
    const r = await get(blobPath(name), { access: "private" });
    if (!r || r.statusCode !== 200) return null;
    return { stream: r.stream, size: r.blob.size };
  }
  if (!diskAllowed()) return null;
  try {
    const size = (await stat(filePath(name))).size;
    return { stream: Readable.toWeb(createReadStream(filePath(name))) as ReadableStream, size };
  } catch {
    return null;
  }
};

export const FILES_DIR = FILES;
