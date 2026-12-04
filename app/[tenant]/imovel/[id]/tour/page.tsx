import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TourFallback, TourLoader } from "@/components/tour/TourLoader";
import { getProperty, properties } from "@/lib/properties";

export const generateStaticParams = () =>
  properties.map((p) => ({ tenant: p.tenantId, id: p.id }));

export const metadata = { title: "Tour 3D" };

/** Tela cheia: é este o link/QR code que o cliente abre no celular. */
export default function TourPage(props: PageProps<"/[tenant]/imovel/[id]/tour">) {
  return (
    <Suspense fallback={<TourFallback className="fixed inset-0 z-50" />}>
      <TourBody {...props} />
    </Suspense>
  );
}

async function TourBody({ params }: PageProps<"/[tenant]/imovel/[id]/tour">) {
  const { tenant, id } = await params;
  const p = getProperty(tenant, id);
  if (!p) notFound();
  return (
    <TourLoader
      tenantId={tenant}
      propertyId={id}
      variant="full"
      style={p.tour}
      title={p.title}
      backHref={`/${tenant}/imovel/${id}`}
    />
  );
}
