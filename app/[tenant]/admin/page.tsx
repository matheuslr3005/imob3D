import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { listAll } from "@/lib/property-store";
import { getTenant } from "@/lib/tenants";
import CapturesPanel from "./CapturesPanel";

export const metadata = { title: "Capturas 3D", robots: { index: false, follow: false } };

export default function AdminPage(props: PageProps<"/[tenant]/admin">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Carregando…</p>}>
      <Body {...props} />
    </Suspense>
  );
}

async function Body({ params }: PageProps<"/[tenant]/admin">) {
  const { tenant: id } = await params;
  await connection(); // a lista de imóveis é editável no painel
  const tenant = getTenant(id);
  if (!tenant) notFound();
  const props = (await listAll(id)).map((p) => ({ id: p.id, title: p.title }));
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="text-3xl">Capturas 3D</h1>
      <p className="mt-2 text-muted">
        Envie um vídeo de 30 a 60 s caminhando pelo imóvel (ou um .zip de fotos). Geramos o modelo 3D
        para o tour. Para ter “Mobiliado” e “Vazio”, envie uma captura de cada.
      </p>
      <CapturesPanel tenantId={id} properties={props} />
    </main>
  );
}
