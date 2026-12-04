import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PropertyInput } from "./property-input";
import { propertiesFor, type Property } from "./properties";
import { getTenant } from "./tenants";

/**
 * Imóveis editáveis pelo painel, um arquivo por imobiliária/corretor.
 * Sem arquivo ainda, vale o seed de demonstração (lib/properties.ts); a primeira edição o grava.
 *
 * ATENÇÃO: igual ao armazenamento de capturas, é disco local (só desenvolvimento). Na Vercel o disco
 * é efêmero; em produção, trocar por banco de dados. A interface pública é pequena de propósito.
 */
const DIR = path.join(process.cwd(), ".data", "properties");
export const ID_RE = /^[a-z0-9][a-z0-9-]{1,59}$/;

const fileFor = (tenantId: string) => {
  // só ids de tenant conhecidos viram nome de arquivo
  if (!getTenant(tenantId)) throw new Error("imobiliária desconhecida");
  return path.join(DIR, `${tenantId}.json`);
};

const readAll = async (tenantId: string): Promise<Property[]> => {
  try {
    return JSON.parse(await readFile(fileFor(tenantId), "utf8")) as Property[];
  } catch (e) {
    if ((e as Error).message === "imobiliária desconhecida") throw e;
    return propertiesFor(tenantId);
  }
};

const writeAll = async (tenantId: string, list: Property[]) => {
  await mkdir(DIR, { recursive: true });
  const target = fileFor(tenantId);
  const tmp = `${target}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(tmp, JSON.stringify(list, null, 2));
  await rename(tmp, target); // escrita atômica
};

// leitura-modificação-escrita sem corrida entre requisições do mesmo tenant
const locks = new Map<string, Promise<unknown>>();
const withLock = <T>(tenantId: string, fn: () => Promise<T>): Promise<T> => {
  const run = (locks.get(tenantId) ?? Promise.resolve()).then(fn, fn);
  locks.set(
    tenantId,
    run.catch(() => undefined),
  );
  return run;
};

export const listAll = (tenantId: string) => readAll(tenantId);

export const listPublished = async (tenantId: string) =>
  (await readAll(tenantId)).filter((p) => p.published !== false);

export const getPublished = async (tenantId: string, id: string) =>
  (await listPublished(tenantId)).find((p) => p.id === id);

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const hueFrom = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export const createProperty = (tenantId: string, input: PropertyInput) =>
  withLock(tenantId, async () => {
    const list = await readAll(tenantId);
    let id = "";
    do {
      id = `${slug(input.title ?? "imovel") || "imovel"}-${randomBytes(2).toString("hex")}`;
    } while (list.some((p) => p.id === id));
    const hue = hueFrom(id);
    const p: Property = {
      id,
      tenantId,
      title: input.title!,
      neighborhood: input.neighborhood!,
      city: input.city!,
      mode: input.mode!,
      price: input.price!,
      condo: input.condo,
      area: input.area!,
      bedrooms: input.bedrooms!,
      bathrooms: input.bathrooms ?? 1,
      parking: input.parking ?? 0,
      description: input.description ?? "",
      features: input.features ?? [],
      // fotos reais ainda não têm upload no protótipo: placeholders coloridos
      photos: [
        { label: "Sala", hue },
        { label: "Quarto", hue: (hue + 40) % 360 },
        { label: "Cozinha", hue: (hue + 80) % 360 },
      ],
      tour: { floor: "#b9a07d", wall: "#f1ece4", accent: getTenant(tenantId)?.theme.brand ?? "#14213d" },
      published: input.published ?? true,
      updatedAt: new Date().toISOString(),
    };
    await writeAll(tenantId, [p, ...list]);
    return p;
  });

export const updateProperty = (tenantId: string, id: string, input: PropertyInput) =>
  withLock(tenantId, async () => {
    const list = await readAll(tenantId);
    const i = list.findIndex((p) => p.id === id);
    if (i < 0) return null;
    const next: Property = { ...list[i], ...input, updatedAt: new Date().toISOString() };
    // condomínio pode ser removido: undefined some do JSON
    list[i] = next;
    await writeAll(tenantId, list);
    return next;
  });

export const deleteProperty = (tenantId: string, id: string) =>
  withLock(tenantId, async () => {
    const list = await readAll(tenantId);
    if (!list.some((p) => p.id === id)) return false;
    await writeAll(
      tenantId,
      list.filter((p) => p.id !== id),
    );
    return true;
  });
