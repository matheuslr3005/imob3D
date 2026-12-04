import type { Tenant } from "@/lib/tenants";

/** Logo da imobiliária: usa a imagem enviada ou, se não houver, um monograma + nome. */
export function Logo({ tenant, size = 36 }: { tenant: Tenant; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {tenant.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={tenant.logoUrl} alt={tenant.name} style={{ height: size }} />
      ) : (
        <span
          className="grid place-items-center rounded-(--radius) bg-brand font-heading text-brand-ink"
          style={{ width: size, height: size, fontSize: size * 0.42 }}
        >
          {tenant.logoMark}
        </span>
      )}
      <span className="font-heading text-lg leading-none tracking-tight">{tenant.name}</span>
    </span>
  );
}
