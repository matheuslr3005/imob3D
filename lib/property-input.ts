import type { Property } from "./properties";

/** Validação das entradas do painel. Só os campos listados aqui são editáveis (id e tenant, nunca). */
export type PropertyInput = Partial<
  Pick<
    Property,
    | "title"
    | "neighborhood"
    | "city"
    | "mode"
    | "price"
    | "condo"
    | "area"
    | "bedrooms"
    | "bathrooms"
    | "parking"
    | "description"
    | "features"
    | "published"
  >
>;

type Result = { ok: true; value: PropertyInput } | { ok: false; error: string };

const text = (v: unknown, min: number, max: number) =>
  typeof v === "string" && v.trim().length >= min && v.trim().length <= max ? v.trim() : null;

const num = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;

const int = (v: unknown, min: number, max: number) => {
  const n = num(v, min, max);
  return n !== null && Number.isInteger(n) ? n : null;
};

const REQUIRED_ON_CREATE = ["title", "neighborhood", "city", "mode", "price", "area", "bedrooms"] as const;

export const parsePropertyInput = (b: unknown, creating: boolean): Result => {
  if (typeof b !== "object" || b === null || Array.isArray(b)) return { ok: false, error: "corpo inválido" };
  const raw = b as Record<string, unknown>;
  const out: PropertyInput = {};
  const bad = (field: string): Result => ({ ok: false, error: `valor inválido em ${field}` });

  if ("title" in raw) {
    const v = text(raw.title, 3, 120);
    if (v === null) return bad("título (3 a 120 caracteres)");
    out.title = v;
  }
  if ("neighborhood" in raw) {
    const v = text(raw.neighborhood, 2, 60);
    if (v === null) return bad("bairro");
    out.neighborhood = v;
  }
  if ("city" in raw) {
    const v = text(raw.city, 2, 60);
    if (v === null) return bad("cidade");
    out.city = v;
  }
  if ("mode" in raw) {
    if (raw.mode !== "venda" && raw.mode !== "aluguel") return bad("modalidade");
    out.mode = raw.mode;
  }
  if ("price" in raw) {
    const v = num(raw.price, 1, 1e10);
    if (v === null) return bad("preço");
    out.price = v;
  }
  if ("condo" in raw) {
    if (raw.condo === null) out.condo = undefined;
    else {
      const v = num(raw.condo, 0, 1e7);
      if (v === null) return bad("condomínio");
      out.condo = v;
    }
  }
  if ("area" in raw) {
    const v = num(raw.area, 1, 100_000);
    if (v === null) return bad("área");
    out.area = v;
  }
  for (const k of ["bedrooms", "bathrooms", "parking"] as const) {
    if (k in raw) {
      const v = int(raw[k], 0, 50);
      if (v === null) return bad(k);
      out[k] = v;
    }
  }
  if ("description" in raw) {
    if (typeof raw.description !== "string" || raw.description.length > 2000) return bad("descrição");
    out.description = raw.description.trim();
  }
  if ("features" in raw) {
    const f = raw.features;
    if (!Array.isArray(f) || f.length > 12) return bad("características (até 12)");
    const list: string[] = [];
    for (const item of f) {
      const v = text(item, 1, 40);
      if (v === null) return bad("características (até 40 caracteres cada)");
      list.push(v);
    }
    out.features = list;
  }
  if ("published" in raw) {
    if (typeof raw.published !== "boolean") return bad("publicado");
    out.published = raw.published;
  }

  if (creating) {
    const missing = REQUIRED_ON_CREATE.filter((k) => out[k] === undefined);
    if (missing.length) return { ok: false, error: `campos obrigatórios: ${missing.join(", ")}` };
  }
  return { ok: true, value: out };
};
