import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertWritable, db, diskAllowed, hasDb } from "./db";
import type { PropertyInput } from "./property-input";
import { propertiesFor, type Property } from "./properties";
import { getTenant } from "./tenants";

/**
 * Imóveis editáveis pelo painel, um arquivo por imobiliária/corretor.
 * Sem arquivo ainda, vale o seed de demonstração (lib/properties.ts); a primeira edição o grava.
 *
 * Com DATABASE_URL: Postgres (tabela `properties`). Sem ele: arquivos em .data/ (só desenvolvimento).
 * Em produção sem banco, leituras mostram o seed e escritas recusam: o disco da hospedagem é efêmero.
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

// ───────────────────────── Postgres

const seeded = new Set<string>();

/** Primeiro acesso de um cliente com banco vazio: grava os imóveis de demonstração (uma vez, atômico). */
const ensureSeeded = async (tenantId: string) => {
  if (seeded.has(tenantId)) return;
  if (!getTenant(tenantId)) throw new Error("imobiliária desconhecida");
  const pool = await db();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const first = await client.query(
      "insert into tenant_seeded (tenant_id) values ($1) on conflict do nothing returning tenant_id",
      [tenantId],
    );
    if (first.rowCount) {
      const seed = propertiesFor(tenantId);
      for (const [i, p] of seed.entries()) {
        // a ordem do seed é preservada: o primeiro fica com o created_at mais recente
        await client.query(
          `insert into properties (tenant_id, id, published, data, created_at, updated_at)
           values ($1, $2, $3, $4, now() - ($5 || ' seconds')::interval, now())
           on conflict do nothing`,
          [tenantId, p.id, p.published !== false, JSON.stringify(p), String(i)],
        );
      }
    }
    await client.query("commit");
    seeded.add(tenantId);
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
};

const pgList = async (tenantId: string): Promise<Property[]> => {
  await ensureSeeded(tenantId);
  const pool = await db();
  const r = await pool.query("select data from properties where tenant_id = $1 order by created_at desc, id", [
    tenantId,
  ]);
  return r.rows.map((row) => row.data as Property);
};

const pgCreate = async (p: Property) => {
  await ensureSeeded(p.tenantId); // senão o seed apareceria depois por cima do imóvel novo
  const pool = await db();
  await pool.query(
    "insert into properties (tenant_id, id, published, data) values ($1, $2, $3, $4)",
    [p.tenantId, p.id, p.published !== false, JSON.stringify(p)],
  );
  return p;
};

const pgUpdate = async (tenantId: string, id: string, input: PropertyInput) => {
  await ensureSeeded(tenantId);
  const pool = await db();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const cur = await client.query("select data from properties where tenant_id = $1 and id = $2 for update", [
      tenantId,
      id,
    ]);
    if (!cur.rowCount) {
      await client.query("rollback");
      return null;
    }
    // mesclar em JS: um campo removido (condomínio) some, o que um merge de jsonb não faria
    const next: Property = { ...(cur.rows[0].data as Property), ...input, updatedAt: new Date().toISOString() };
    await client.query(
      "update properties set data = $3, published = $4, updated_at = now() where tenant_id = $1 and id = $2",
      [tenantId, id, JSON.stringify(next), next.published !== false],
    );
    await client.query("commit");
    return next;
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
};

const pgDelete = async (tenantId: string, id: string) => {
  await ensureSeeded(tenantId);
  const pool = await db();
  const r = await pool.query("delete from properties where tenant_id = $1 and id = $2", [tenantId, id]);
  return (r.rowCount ?? 0) > 0;
};

// ───────────────────────── Interface pública (escolhe o backend)

export const listAll = async (tenantId: string): Promise<Property[]> => {
  if (hasDb()) return pgList(tenantId);
  if (!diskAllowed()) {
    if (!getTenant(tenantId)) throw new Error("imobiliária desconhecida");
    return propertiesFor(tenantId); // sem banco em produção: só demonstração, somente leitura
  }
  return readAll(tenantId);
};

export const listPublished = async (tenantId: string) =>
  (await listAll(tenantId)).filter((p) => p.published !== false);

/** Um imóvel do cliente, publicado ou rascunho (para o operador). */
export const getOne = async (tenantId: string, id: string) =>
  (await listAll(tenantId)).find((p) => p.id === id);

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

const buildProperty = (tenantId: string, id: string, input: PropertyInput): Property => {
  const hue = hueFrom(id);
  return {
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
};

const newId = (title: string | undefined) =>
  `${slug(title ?? "imovel") || "imovel"}-${randomBytes(2).toString("hex")}`;

export const createProperty = async (tenantId: string, input: PropertyInput): Promise<Property> => {
  assertWritable();
  if (hasDb()) {
    // id colide? o índice único recusa; tenta outro (probabilidade ínfima com 4 hex + título)
    for (let i = 0; i < 5; i++) {
      try {
        return await pgCreate(buildProperty(tenantId, newId(input.title), input));
      } catch (e) {
        if ((e as { code?: string }).code !== "23505") throw e;
      }
    }
    throw new Error("não foi possível gerar um id único");
  }
  return withLock(tenantId, async () => {
    const list = await readAll(tenantId);
    let id = newId(input.title);
    while (list.some((p) => p.id === id)) id = newId(input.title);
    const p = buildProperty(tenantId, id, input);
    await writeAll(tenantId, [p, ...list]);
    return p;
  });
};

const diskUpdate = (tenantId: string, id: string, input: PropertyInput) =>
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

export const updateProperty = async (tenantId: string, id: string, input: PropertyInput) => {
  assertWritable();
  return hasDb() ? pgUpdate(tenantId, id, input) : diskUpdate(tenantId, id, input);
};

const diskDelete = (tenantId: string, id: string) =>
  withLock(tenantId, async () => {
    const list = await readAll(tenantId);
    if (!list.some((p) => p.id === id)) return false;
    await writeAll(
      tenantId,
      list.filter((p) => p.id !== id),
    );
    return true;
  });

export const deleteProperty = async (tenantId: string, id: string) => {
  assertWritable();
  return hasDb() ? pgDelete(tenantId, id) : diskDelete(tenantId, id);
};
