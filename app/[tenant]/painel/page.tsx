import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTenant } from "@/lib/tenants";
import PainelClient from "./PainelClient";

export const metadata = { title: "Painel de imóveis", robots: { index: false, follow: false } };

export default function PainelPage(props: PageProps<"/[tenant]/painel">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Carregando…</p>}>
      <Body {...props} />
    </Suspense>
  );
}

async function Body({ params }: PageProps<"/[tenant]/painel">) {
  const { tenant: id } = await params;
  const tenant = getTenant(id);
  if (!tenant) notFound();
  return <PainelClient tenantId={id} tenantName={tenant.name} isBroker={tenant.kind === "corretor"} />;
}
