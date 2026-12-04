import { connection } from "next/server";
import type { ComponentProps } from "react";
import { readyModels } from "@/lib/pipeline/store";
import type { TourModel } from "@/lib/pipeline/types";
import TourViewer from "./TourViewer";

type Props = Omit<ComponentProps<typeof TourViewer>, "models"> & {
  tenantId: string;
  propertyId: string;
};

/**
 * Busca as capturas prontas do imóvel e entrega ao viewer. Dinâmico (connection) de propósito:
 * uma captura que termina agora precisa aparecer no tour sem refazer o build.
 */
export async function TourLoader({ tenantId, propertyId, ...viewer }: Props) {
  await connection();
  const { furnished, empty } = await readyModels(tenantId, propertyId);
  const toModel = (c: typeof furnished): TourModel | undefined =>
    c?.model
      ? { url: `/api/captures/${c.id}/model`, format: c.model.format, transform: c.transform }
      : undefined;
  return <TourViewer {...viewer} models={{ furnished: toModel(furnished), empty: toModel(empty) }} />;
}

export const TourFallback = ({ className = "" }: { className?: string }) => (
  <div className={`grid place-items-center bg-[#d6e6f2] text-sm text-black/60 ${className}`}>
    Carregando tour…
  </div>
);
