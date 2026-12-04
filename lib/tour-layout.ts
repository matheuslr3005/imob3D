/**
 * Planta do apartamento usada na demo do tour.
 *
 * No produto final, esta estrutura virá do processamento das fotos/vídeo enviados
 * (reconstrução 3D → planta + modelo). Aqui ela é gerada "na mão" para demonstrar
 * a experiência: andar pelos cômodos, alternar mobiliado/vazio e entrar em AR.
 *
 * Unidades em metros. x → direita, z → "para baixo" na planta, y → altura.
 */
import type { TourStyle } from "./properties";

export const WALL_H = 2.7;
export const EYE_H = 1.6;
export const PLAYER_R = 0.22;

export type Room = {
  id: string;
  name: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Onde a câmera nasce ao "pular" para o cômodo. yaw em radianos (0 = olhando para -z). */
  spawn: { x: number; z: number; yaw: number };
};

export const rooms: Room[] = [
  { id: "sala", name: "Sala", x0: 0, z0: 0, x1: 7, z1: 5, spawn: { x: 1.0, z: 4.6, yaw: -1.25 } },
  { id: "cozinha", name: "Cozinha", x0: 0, z0: 5, x1: 7, z1: 8, spawn: { x: 5.6, z: 5.6, yaw: Math.PI * 0.62 } },
  { id: "suite", name: "Suíte", x0: 7, z0: 0, x1: 10, z1: 4, spawn: { x: 9.3, z: 0.9, yaw: 2.78 } },
  { id: "banheiro", name: "Banheiro", x0: 7, z0: 4, x1: 10, z1: 6, spawn: { x: 7.6, z: 5, yaw: -Math.PI / 2 } },
  { id: "quarto2", name: "Quarto 2", x0: 7, z0: 6, x1: 10, z1: 8, spawn: { x: 7.6, z: 7, yaw: -Math.PI / 2 } },
];

export const roomCenter = (r: Room) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });

// ───────────────────────── Paredes

export type Slab = {
  x: number;
  y: number; // centro
  z: number;
  w: number;
  h: number;
  d: number;
  kind: "wall" | "glass";
};

type Opening = { at: number; width: number; bottom: number; top: number; glass?: boolean };

const T = 0.14; // espessura

function buildWall(
  axis: "x" | "z", // "x": parede corre ao longo de x (z fixo)
  fixed: number,
  from: number,
  to: number,
  openings: Opening[],
): Slab[] {
  const out: Slab[] = [];
  const sorted = [...openings].sort((a, b) => a.at - b.at);
  const put = (a: number, b: number, y0: number, y1: number, kind: Slab["kind"]) => {
    if (b - a < 0.001 || y1 - y0 < 0.001) return;
    const mid = (a + b) / 2;
    const len = b - a;
    const yc = (y0 + y1) / 2;
    const h = y1 - y0;
    out.push(
      axis === "x"
        ? { x: mid, y: yc, z: fixed, w: len, h, d: kind === "glass" ? 0.03 : T, kind }
        : { x: fixed, y: yc, z: mid, w: kind === "glass" ? 0.03 : T, h, d: len, kind },
    );
  };
  let cursor = from;
  for (const o of sorted) {
    const a = o.at - o.width / 2;
    const b = o.at + o.width / 2;
    put(cursor, a, 0, WALL_H, "wall");
    put(a, b, 0, o.bottom, "wall");
    put(a, b, o.top, WALL_H, "wall");
    if (o.glass) put(a, b, o.bottom, o.top, "glass");
    cursor = b;
  }
  put(cursor, to, 0, WALL_H, "wall");
  return out;
}

const win = (at: number, width: number, bottom = 0.9): Opening => ({ at, width, bottom, top: 2.2, glass: true });
const door = (at: number, width = 0.9): Opening => ({ at, width, bottom: 0, top: 2.1 });

export const slabs: Slab[] = [
  // externas
  ...buildWall("x", 0, 0, 10, [win(3.5, 2.4), win(8.5, 1.4)]),
  ...buildWall("x", 8, 0, 10, [win(3.5, 1.6), ]),
  ...buildWall("z", 0, 0, 8, [win(1.4, 1.8, 0.9), win(6.2, 1.2, 1.0)]),
  ...buildWall("z", 10, 0, 8, [win(2, 1.2), win(5, 0.6, 1.5), win(7, 1.2)]),
  // internas
  ...buildWall("z", 7, 0, 8, [door(2), door(5, 0.8), door(7)]),
  ...buildWall("x", 4, 7, 10, []),
  ...buildWall("x", 6, 7, 10, []),
];

// ───────────────────────── Móveis

export type Item = {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  y0?: number;
  color: string; // "accent" é substituído pela cor do estilo do imóvel
  shape?: "box" | "cyl";
  /** true = faz parte do imóvel (bancada, louças): aparece também no modo vazio */
  fixed?: boolean;
  /** bloqueia a caminhada */
  solid?: boolean;
  glass?: boolean;
};

const WOOD = "#9b7650";
const WHITE = "#f3f3f1";
const GREY = "#8c9096";
const DARK = "#2b2d31";
const LINEN = "#e6dfd2";

export const items: Item[] = [
  // ── Sala
  { id: "rug", x: 2.3, z: 3.4, w: 3, d: 2.8, h: 0.02, color: "#d9d0c0" },
  { id: "sofa-base", x: 3.2, z: 3.4, w: 0.95, d: 2.4, h: 0.45, color: "accent", solid: true },
  { id: "sofa-back", x: 3.62, z: 3.4, w: 0.22, d: 2.4, h: 0.9, color: "accent", solid: true },
  { id: "coffee", x: 1.9, z: 3.4, w: 0.7, d: 1.1, h: 0.4, color: WOOD, solid: true },
  { id: "tv-unit", x: 0.35, z: 3.4, w: 0.45, d: 2, h: 0.5, color: WOOD, solid: true },
  { id: "tv", x: 0.1, z: 3.4, w: 0.05, d: 1.2, h: 0.7, y0: 1.0, color: DARK },
  { id: "plant-1", x: 6.5, z: 0.5, w: 0.4, d: 0.4, h: 1.2, color: "#3d7a4a", shape: "cyl" },
  { id: "plant-pot", x: 6.5, z: 0.5, w: 0.45, d: 0.45, h: 0.3, color: "#c26a4a", shape: "cyl" },
  { id: "dining", x: 5.0, z: 1.8, w: 0.95, d: 1.7, h: 0.75, color: WOOD, solid: true },
  { id: "chair-a", x: 4.25, z: 1.35, w: 0.42, d: 0.42, h: 0.9, color: DARK },
  { id: "chair-b", x: 4.25, z: 2.25, w: 0.42, d: 0.42, h: 0.9, color: DARK },
  { id: "chair-c", x: 5.75, z: 1.35, w: 0.42, d: 0.42, h: 0.9, color: DARK },
  { id: "chair-d", x: 5.75, z: 2.25, w: 0.42, d: 0.42, h: 0.9, color: DARK },
  { id: "shelf", x: 2.2, z: 0.3, w: 1.8, d: 0.35, h: 1.9, color: WOOD, solid: true },

  // ── Cozinha (bancada e geladeira ficam no imóvel vazio)
  { id: "counter", x: 3.2, z: 7.68, w: 5, d: 0.6, h: 0.9, color: WHITE, fixed: true, solid: true },
  { id: "counter-top", x: 3.2, z: 7.68, w: 5, d: 0.62, h: 0.04, y0: 0.9, color: "#5c5f66", fixed: true },
  { id: "upper", x: 3.2, z: 7.82, w: 5, d: 0.35, h: 0.75, y0: 1.5, color: WHITE, fixed: true },
  { id: "fridge", x: 0.5, z: 7.55, w: 0.75, d: 0.75, h: 1.9, color: GREY, solid: true },
  { id: "island", x: 3.4, z: 6.0, w: 2.2, d: 0.8, h: 0.95, color: WOOD, solid: true },
  { id: "stool-a", x: 2.9, z: 5.35, w: 0.35, d: 0.35, h: 0.65, color: DARK, shape: "cyl" },
  { id: "stool-b", x: 3.9, z: 5.35, w: 0.35, d: 0.35, h: 0.65, color: DARK, shape: "cyl" },

  // ── Suíte
  { id: "bed-1", x: 8.5, z: 2.95, w: 1.6, d: 2.0, h: 0.5, color: WHITE, solid: true },
  { id: "bed-1-throw", x: 8.5, z: 3.2, w: 1.62, d: 1.0, h: 0.53, color: "accent" },
  { id: "bed-1-head", x: 8.5, z: 3.92, w: 1.9, d: 0.1, h: 1.1, color: "accent" },
  { id: "night-1a", x: 7.5, z: 3.7, w: 0.42, d: 0.4, h: 0.5, color: WOOD, solid: true },
  { id: "night-1b", x: 9.5, z: 3.7, w: 0.42, d: 0.4, h: 0.5, color: WOOD, solid: true },
  { id: "wardrobe-1", x: 7.35, z: 0.75, w: 0.6, d: 1.2, h: 2.3, color: LINEN, solid: true },

  // ── Banheiro (louças ficam no imóvel vazio)
  { id: "toilet", x: 8.2, z: 4.4, w: 0.4, d: 0.65, h: 0.4, color: WHITE, fixed: true, solid: true },
  { id: "vanity", x: 9.65, z: 4.8, w: 0.5, d: 0.9, h: 0.85, color: WHITE, fixed: true, solid: true },
  { id: "shower-tray", x: 9.0, z: 5.5, w: 1.0, d: 0.95, h: 0.05, color: "#b8c0c8", fixed: true },
  { id: "shower-glass", x: 8.48, z: 5.5, w: 0.03, d: 0.95, h: 2.0, color: "#a9d4e8", fixed: true, glass: true },

  // ── Quarto 2
  { id: "bed-2", x: 8.8, z: 6.95, w: 1.4, d: 1.9, h: 0.48, color: WHITE, solid: true },
  { id: "bed-2-throw", x: 8.8, z: 7.25, w: 1.42, d: 0.9, h: 0.51, color: "accent" },
  { id: "bed-2-head", x: 8.8, z: 6.05, w: 1.7, d: 0.1, h: 1.0, color: "accent" },
  { id: "desk", x: 7.95, z: 7.72, w: 1.2, d: 0.55, h: 0.75, color: WOOD, solid: true },
  { id: "night-2", x: 9.75, z: 6.3, w: 0.4, d: 0.4, h: 0.5, color: WOOD, solid: true },
];

export const resolveColor = (c: string, style: TourStyle) => (c === "accent" ? style.accent : c);

// ───────────────────────── Colisão

export type Rect = { x0: number; x1: number; z0: number; z1: number };

export const buildColliders = (furnished: boolean): Rect[] => {
  const rects: Rect[] = [];
  for (const s of slabs) {
    if (s.kind === "glass") continue;
    // lintel (acima da porta/janela) não bloqueia
    if (s.y - s.h / 2 > 1.0) continue;
    rects.push({ x0: s.x - s.w / 2, x1: s.x + s.w / 2, z0: s.z - s.d / 2, z1: s.z + s.d / 2 });
  }
  for (const it of items) {
    if (!it.solid) continue;
    if (!furnished && !it.fixed) continue;
    rects.push({ x0: it.x - it.w / 2, x1: it.x + it.w / 2, z0: it.z - it.d / 2, z1: it.z + it.d / 2 });
  }
  return rects;
};

export const hits = (x: number, z: number, rects: Rect[]) =>
  rects.some((r) => x > r.x0 - PLAYER_R && x < r.x1 + PLAYER_R && z > r.z0 - PLAYER_R && z < r.z1 + PLAYER_R);

export const roomAt = (x: number, z: number): Room | undefined =>
  rooms.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1);
