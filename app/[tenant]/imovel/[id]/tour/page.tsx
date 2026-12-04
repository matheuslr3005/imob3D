import { notFound } from "next/navigation";
import TourViewer from "@/components/tour/TourViewer";
import { getProperty, properties } from "@/lib/properties";

export const generateStaticParams = () =>
  properties.map((p) => ({ tenant: p.tenantId, id: p.id }));

export const metadata = { title: "Tour 3D" };

/** Tela cheia: é este o link/QR code que o cliente abre no celular. */
export default async function TourPage({ params }: PageProps<"/[tenant]/imovel/[id]/tour">) {
  const { tenant, id } = await params;
  const p = getProperty(tenant, id);
  if (!p) notFound();
  return (
    <TourViewer variant="full" style={p.tour} title={p.title} backHref={`/${tenant}/imovel/${id}`} />
  );
}
