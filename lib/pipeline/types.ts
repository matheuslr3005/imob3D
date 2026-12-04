/**
 * Pipeline foto/vídeo → modelo 3D.
 *
 * Fluxo: o painel cria uma Captura → o arquivo vai para o provedor → processamento
 * (frames → poses de câmera → treino do Gaussian Splat) → baixamos o modelo → o tour usa.
 */

/** "Mobiliado" e "Vazio" são duas capturas do mesmo imóvel (ver README). */
export type CaptureVariant = "furnished" | "empty";

export type CaptureStatus =
  | "awaiting_upload" // criada; esperando o arquivo
  | "uploaded" // arquivo enviado; ainda não processando
  | "processing"
  | "ready"
  | "failed";

/**
 * Peso do modelo = máximo de gaussianas mantidas no treino. Mais gaussianas = mais fiel e mais pesado.
 * "Leve" mira celulares simples; "Alta" é para desktop/Wi-Fi. O preço no provedor não muda.
 */
export type CaptureQuality = "light" | "standard" | "high";
export const QUALITY_CAP: Record<CaptureQuality, number> = {
  light: 600_000,
  standard: 1_000_000,
  high: 2_000_000,
};
export const QUALITY_LABEL: Record<CaptureQuality, string> = {
  light: "Leve (celulares)",
  standard: "Padrão",
  high: "Alta (desktop)",
};

export type ModelFormat = "spz" | "ply" | "sog" | "splat";

/**
 * Ajuste do modelo dentro do tour. Splats vindos de vídeo não têm escala real nem
 * "para cima" garantido, então cada captura guarda a calibração (rotação em graus).
 */
export type ModelTransform = {
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
};

/** Padrão: splats de COLMAP/gsplat costumam sair de cabeça para baixo (convenção Y para baixo). */
export const defaultTransform: ModelTransform = {
  scale: 1,
  rotX: 180,
  rotY: 0,
  rotZ: 0,
  offsetX: 0,
  offsetY: 0,
  offsetZ: 0,
};

export type Capture = {
  id: string;
  tenantId: string;
  propertyId: string;
  variant: CaptureVariant;
  quality?: CaptureQuality;
  provider: string;
  providerSceneId?: string;
  status: CaptureStatus;
  /** estágio detalhado enquanto processa (extracting_frames, estimating_poses, training…) */
  stage?: string;
  progress?: number; // 0–100
  error?: string;
  filename: string;
  contentType: string;
  size: number;
  model?: { format: ModelFormat; file: string; bytes: number };
  transform: ModelTransform;
  createdAt: string;
  updatedAt: string;
};

export type PollResult = {
  status: "processing" | "ready" | "failed";
  stage?: string;
  progress?: number;
  error?: string;
};

export type UploadTarget =
  /** o navegador envia direto ao provedor (vídeos grandes não passam pelo nosso servidor) */
  | { kind: "direct"; url: string; headers?: Record<string, string> }
  /** o navegador envia para nossa própria rota (dev/mock) */
  | { kind: "local"; url: string };

export interface ReconstructionProvider {
  readonly name: string;
  create(input: {
    captureId: string;
    title: string;
    contentType: string;
    size: number;
    /** máximo de gaussianas do modelo final */
    capMax: number;
  }): Promise<{ providerSceneId: string; upload: UploadTarget }>;
  /** Dispara o processamento (aqui o provedor cobra). Só chamar depois do upload. */
  start(capture: Capture): Promise<void>;
  poll(capture: Capture): Promise<PollResult>;
  /** Baixa o modelo final. */
  download(capture: Capture): Promise<{ data: Uint8Array; format: ModelFormat }>;
}

/** O que o tour precisa para carregar um modelo (sem nada do servidor). */
export type TourModel = { url: string; format: ModelFormat; transform: ModelTransform };
