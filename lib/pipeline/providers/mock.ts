import "server-only";
import type { Capture, PollResult, ReconstructionProvider } from "../types";

/**
 * Provedor de desenvolvimento: não reconstrói nada. Simula os estágios do pipeline real
 * ao longo de alguns segundos e devolve um .ply sintético (um "apartamento" feito de splats),
 * suficiente para testar upload, status e o viewer ponta a ponta sem GPU nem créditos.
 */
const STAGES = ["extracting_frames", "estimating_poses", "training", "exporting"] as const;
const DURATION_MS = 12_000;

const startedAt = new Map<string, number>();

export const mock: ReconstructionProvider = {
  name: "mock",

  async create({ captureId }) {
    return {
      providerSceneId: `mock-${captureId}`,
      upload: { kind: "local", url: `/api/captures/${captureId}/upload` },
    };
  },

  async start(c: Capture) {
    startedAt.set(c.id, Date.now());
  },

  async poll(c: Capture): Promise<PollResult> {
    // sobrevive a reinício do servidor: sem registro, considera iniciado agora
    const t0 = startedAt.get(c.id) ?? (startedAt.set(c.id, Date.now()), Date.now());
    const pct = Math.min(100, ((Date.now() - t0) / DURATION_MS) * 100);
    if (pct >= 100) return { status: "ready", progress: 100 };
    return { status: "processing", stage: STAGES[Math.min(STAGES.length - 1, Math.floor(pct / 25))], progress: Math.round(pct) };
  },

  async download(c: Capture) {
    return { data: syntheticRoomPly(c.variant === "furnished"), format: "ply" };
  },
};

// ───────────── PLY sintético (formato 3DGS: propriedades padrão, little-endian)

const SH_C0 = 0.28209479177387814;
const PROPS = [
  "x", "y", "z", "nx", "ny", "nz",
  "f_dc_0", "f_dc_1", "f_dc_2", "opacity",
  "scale_0", "scale_1", "scale_2",
  "rot_0", "rot_1", "rot_2", "rot_3",
];

function syntheticRoomPly(furnished: boolean): Uint8Array {
  type G = [number, number, number, number, number, number, number]; // x y z r g b size
  const g: G[] = [];
  const rnd = mulberry(furnished ? 7 : 3);
  const surface = (
    fn: () => [number, number, number],
    n: number,
    color: [number, number, number],
    size: number,
    jitter = 0.08,
  ) => {
    n *= 4; // mais denso e com manchas menores: parece mais com uma reconstrução real
    size *= 0.55;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = fn();
      const k = 1 + (rnd() - 0.5) * jitter * 2;
      g.push([x, y, z, color[0] * k, color[1] * k, color[2] * k, size]);
    }
  };
  // Sala 6 x 4 m, pé-direito 2,7 m. y negativo = para cima (convenção COLMAP, igual aos splats reais)
  const W = 6, D = 4, H = 2.7;
  surface(() => [rnd() * W, 0, rnd() * D], 9000, [0.72, 0.55, 0.38], 0.05); // piso
  surface(() => [rnd() * W, -H, rnd() * D], 5000, [0.95, 0.95, 0.93], 0.06); // teto
  surface(() => [rnd() * W, -rnd() * H, 0], 4500, [0.9, 0.88, 0.82], 0.05); // parede fundo
  surface(() => [rnd() * W, -rnd() * H, D], 4500, [0.9, 0.88, 0.82], 0.05);
  surface(() => [0, -rnd() * H, rnd() * D], 3200, [0.86, 0.84, 0.8], 0.05);
  surface(() => [W, -rnd() * H, rnd() * D], 3200, [0.86, 0.84, 0.8], 0.05);
  // janela (azul claro) na parede de fundo
  surface(() => [2 + rnd() * 2, -(1 + rnd() * 1.1), 0.01], 1200, [0.7, 0.85, 0.95], 0.04, 0.03);
  if (furnished) {
    const box = (x: number, z: number, w: number, d: number, h: number, c: [number, number, number], n: number) => {
      surface(() => [x + rnd() * w, -h, z + rnd() * d], n, c, 0.04); // tampo
      surface(() => [x + rnd() * w, -rnd() * h, z], n / 2, c, 0.04);
      surface(() => [x + rnd() * w, -rnd() * h, z + d], n / 2, c, 0.04);
      surface(() => [x, -rnd() * h, z + rnd() * d], n / 2, c, 0.04);
      surface(() => [x + w, -rnd() * h, z + rnd() * d], n / 2, c, 0.04);
    };
    box(1.2, 2.6, 2.2, 0.9, 0.8, [0.15, 0.2, 0.35], 1800); // sofá
    box(1.7, 1.4, 1.2, 0.7, 0.4, [0.6, 0.45, 0.3], 900); // mesa de centro
    box(4.8, 0.2, 0.9, 1.6, 0.75, [0.55, 0.4, 0.28], 1100); // mesa de jantar
  }

  const n = g.length;
  const header =
    `ply\nformat binary_little_endian 1.0\nelement vertex ${n}\n` +
    PROPS.map((p) => `property float ${p}`).join("\n") +
    "\nend_header\n";
  const head = new TextEncoder().encode(header);
  const buf = new ArrayBuffer(head.length + n * PROPS.length * 4);
  new Uint8Array(buf).set(head, 0);
  const dv = new DataView(buf, head.length);
  let o = 0;
  const f = (v: number) => {
    dv.setFloat32(o, v, true);
    o += 4;
  };
  for (const [x, y, z, r, gr, b, size] of g) {
    // centraliza a sala na origem: um vídeo real começa dentro do cômodo, não num canto
    f(x - W / 2); f(y); f(z - D / 2); f(0); f(0); f(0);
    f((r - 0.5) / SH_C0); f((gr - 0.5) / SH_C0); f((b - 0.5) / SH_C0);
    f(3.5); // opacidade (logit) ~0.97
    const s = Math.log(size);
    f(s); f(s); f(s);
    f(1); f(0); f(0); f(0);
  }
  return new Uint8Array(buf);
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
