import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_S = 5 * 60; // recusa eventos mais antigos que 5 min (anti-replay)

/**
 * Verifica o header `X-Splat-Signature: t=<unix>,v1=<hex>`.
 * v1 = HMAC-SHA256(secret, `${t}.${corpoBrutoExatamenteComoRecebido}`).
 */
export const verifySplatSignature = (
  rawBody: string,
  header: string | null,
  secret: string,
  now = Date.now(),
): boolean => {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(t) || typeof v1 !== "string" || !/^[a-f0-9]{64}$/i.test(v1)) return false;
  if (Math.abs(now / 1000 - t) > TOLERANCE_S) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest();
  const got = Buffer.from(v1, "hex");
  return got.length === expected.length && timingSafeEqual(got, expected);
};
