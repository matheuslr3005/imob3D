import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTenant } from "@/lib/tenants";
import CalibrateClient from "./CalibrateClient";

export const metadata = { title: "Calibrar modelo 3D", robots: { index: false, follow: false } };

export default function CalibratePage({ params }: PageProps<"/[tenant]/admin/calibrar/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Carregando…</p>}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: { params: PageProps<"/[tenant]/admin/calibrar/[id]">["params"] }) {
  const { tenant: tenantId, id } = await params;
  if (!getTenant(tenantId)) notFound();
  return <CalibrateClient tenantId={tenantId} captureId={id} backHref={`/${tenantId}/admin`} />;
}
