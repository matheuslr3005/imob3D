import "server-only";
import { mock } from "./providers/mock";
import { splat3d } from "./providers/splat3d";
import { filePath, saveCapture, writeModelFile } from "./store";
import type { Capture, ReconstructionProvider } from "./types";

/**
 * Provedor ativo: PIPELINE_PROVIDER=splat3d | mock.
 * Padrão: splat3d se houver SPLAT3D_API_KEY, senão mock (só fora de produção).
 */
export const activeProvider = (): ReconstructionProvider => {
  const wanted = process.env.PIPELINE_PROVIDER ?? (process.env.SPLAT3D_API_KEY ? "splat3d" : "mock");
  if (wanted === "mock") {
    if (process.env.NODE_ENV === "production") throw new Error("provedor mock não é permitido em produção");
    return mock;
  }
  if (wanted === "splat3d") return splat3d;
  throw new Error(`PIPELINE_PROVIDER desconhecido: ${wanted}`);
};

export const providerByName = (name: string): ReconstructionProvider => {
  if (name === "mock") return mock;
  if (name === "splat3d") return splat3d;
  throw new Error(`provedor desconhecido: ${name}`);
};

const locks = new Map<string, Promise<Capture>>();

/**
 * Consulta o provedor e atualiza a captura. Quando termina, baixa o modelo para o nosso
 * armazenamento (não dependemos do link do provedor). Chamadas simultâneas para a mesma
 * captura compartilham uma única execução, evitando baixar o modelo duas vezes.
 */
export const refresh = (c: Capture): Promise<Capture> => {
  // "failed" também: o provedor pode enviar scene.completed depois de scene.failed
  if (c.status !== "processing" && c.status !== "failed") return Promise.resolve(c);
  if (c.status === "failed" && !c.providerSceneId) return Promise.resolve(c);
  const running = locks.get(c.id);
  if (running) return running;
  const p = doRefresh(c).finally(() => locks.delete(c.id));
  locks.set(c.id, p);
  return p;
};

const doRefresh = async (c: Capture): Promise<Capture> => {
  const provider = providerByName(c.provider);
  const r = await provider.poll(c);
  if (r.status === "processing") {
    return saveCapture({ ...c, stage: r.stage, progress: r.progress });
  }
  if (r.status === "failed") {
    return saveCapture({ ...c, status: "failed", error: r.error ?? "falha no processamento" });
  }
  const { data, format } = await provider.download(c);
  const file = `${c.id}.${format}`;
  await writeModelFile(file, data);
  filePath(file); // valida o nome
  return saveCapture({
    ...c,
    status: "ready",
    stage: undefined,
    progress: 100,
    error: undefined,
    model: { format, file, bytes: data.byteLength },
  });
};
