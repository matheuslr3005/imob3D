import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

/**
 * Banco de dados (Postgres). Qualquer Postgres serve: Neon, Prisma Postgres, Supabase…
 * Lê a string de conexão da integração da Vercel; use a versão "pooled" em produção.
 *
 * Sem banco configurado: em desenvolvimento os stores usam arquivos em .data/; em produção,
 * leituras mostram só os dados de demonstração e escritas recusam (StorageNotConfigured).
 */
export class StorageNotConfigured extends Error {
  constructor(what = "banco de dados", hint = "defina DATABASE_URL (Postgres)") {
    super(`${what} não configurado: ${hint}`);
  }
}

const connectionString = () =>
  process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

export const hasDb = () => !!connectionString();

/** Em produção sem banco, o disco da hospedagem é efêmero: melhor recusar que perder dados. */
export const diskAllowed = () => process.env.NODE_ENV !== "production";

let pool: Pool | null = null;
export const getPool = () => {
  if (pool) return pool;
  const url = connectionString();
  if (!url) throw new StorageNotConfigured();
  // poucas conexões por instância: funções serverless se multiplicam
  pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  pool.on("error", (e) => console.error("[db] erro em conexão ociosa", e.message));
  attachDatabasePool(pool); // fecha conexões ociosas antes de a instância Vercel suspender; sem efeito fora dela
  return pool;
};

// Esquema criado na primeira conexão (idempotente). Poucas tabelas, sem ferramenta de migração por ora.
const SCHEMA = `
create table if not exists properties (
  tenant_id  text        not null,
  id         text        not null,
  published  boolean     not null default true,
  data       jsonb       not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id)
);
create index if not exists properties_tenant_created on properties (tenant_id, created_at desc);

create table if not exists tenant_seeded (
  tenant_id text primary key
);

create table if not exists captures (
  id                text        primary key,
  tenant_id         text        not null,
  property_id       text        not null,
  variant           text        not null,
  status            text        not null,
  provider_scene_id text,
  data              jsonb       not null,
  created_at        timestamptz not null,
  updated_at        timestamptz not null
);
create index if not exists captures_tenant_property on captures (tenant_id, property_id, created_at desc);
create index if not exists captures_provider_scene on captures (provider_scene_id) where provider_scene_id is not null;
`;

let ready: Promise<void> | null = null;
/** Garante o esquema uma vez por processo. O lock evita corrida entre instâncias subindo juntas. */
export const ensureSchema = () => {
  ready ??= (async () => {
    const client = await getPool().connect();
    try {
      await client.query("select pg_advisory_lock(727001)");
      await client.query(SCHEMA);
    } finally {
      await client.query("select pg_advisory_unlock(727001)").catch(() => undefined);
      client.release();
    }
  })().catch((e) => {
    ready = null; // tenta de novo na próxima chamada
    throw e;
  });
  return ready;
};

/** Atalho: esquema pronto + pool. */
export const db = async () => {
  await ensureSchema();
  return getPool();
};

/** Resposta padrão quando o armazenamento não está configurado (503); null para outros erros. */
export const storageDownResponse = (e: unknown): Response | null =>
  e instanceof StorageNotConfigured ? Response.json({ error: e.message }, { status: 503 }) : null;

/** Executa um handler de API convertendo falhas de armazenamento em respostas claras. */
export const withStorage = async (fn: () => Promise<Response>): Promise<Response> => {
  try {
    return await fn();
  } catch (e) {
    const down = storageDownResponse(e);
    if (down) return down;
    console.error("[api] erro inesperado", e);
    return Response.json({ error: "erro interno" }, { status: 500 });
  }
};

/** Lança StorageNotConfigured se não houver onde gravar (produção sem banco). */
export const assertWritable = (what?: string) => {
  if (!hasDb() && !diskAllowed()) throw new StorageNotConfigured(what);
};
