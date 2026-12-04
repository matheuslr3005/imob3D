export type TourStyle = {
  floor: string;
  wall: string;
  accent: string; // cor dos móveis de destaque (sofá, cama)
};

export type Property = {
  id: string;
  tenantId: string;
  title: string;
  neighborhood: string;
  city: string;
  mode: "venda" | "aluguel";
  price: number;
  condo?: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  description: string;
  features: string[];
  /** Fotos enviadas pela imobiliária. Sem URL, mostramos um placeholder. */
  photos: { label: string; hue: number; url?: string }[];
  tour: TourStyle;
  /** false = rascunho (só aparece no painel). Ausente conta como publicado. */
  published?: boolean;
  updatedAt?: string;
};

export const properties: Property[] = [
  // ───────── Vértice
  {
    id: "jardins-201",
    tenantId: "vertice",
    title: "Apartamento 2 quartos nos Jardins",
    neighborhood: "Jardins",
    city: "São Paulo, SP",
    mode: "venda",
    price: 1_850_000,
    condo: 2100,
    area: 78,
    bedrooms: 2,
    bathrooms: 2,
    parking: 1,
    description:
      "Sala ampla integrada à cozinha, suíte com closet e varanda. Prédio com lazer completo, a duas quadras da Av. Paulista.",
    features: ["Varanda gourmet", "Suíte", "Piso porcelanato", "Portaria 24h"],
    photos: [
      { label: "Sala", hue: 38 },
      { label: "Cozinha", hue: 28 },
      { label: "Suíte", hue: 220 },
      { label: "Banheiro", hue: 190 },
    ],
    tour: { floor: "#b9936b", wall: "#f1ece4", accent: "#14213d" },
  },
  {
    id: "itaim-1204",
    tenantId: "vertice",
    title: "Apartamento 2 quartos no Itaim Bibi",
    neighborhood: "Itaim Bibi",
    city: "São Paulo, SP",
    mode: "aluguel",
    price: 9800,
    condo: 1800,
    area: 82,
    bedrooms: 2,
    bathrooms: 2,
    parking: 2,
    description:
      "Andar alto com vista aberta, cozinha planejada e duas vagas. Pronto para morar.",
    features: ["Vista livre", "Cozinha planejada", "2 vagas", "Academia"],
    photos: [
      { label: "Sala", hue: 210 },
      { label: "Quarto", hue: 260 },
      { label: "Cozinha", hue: 20 },
    ],
    tour: { floor: "#8a8f98", wall: "#e8ebef", accent: "#c8a24a" },
  },
  // ───────── Casa Verde
  {
    id: "batel-45",
    tenantId: "casaverde",
    title: "Apartamento aconchegante no Batel",
    neighborhood: "Batel",
    city: "Curitiba, PR",
    mode: "venda",
    price: 890_000,
    condo: 950,
    area: 74,
    bedrooms: 2,
    bathrooms: 2,
    parking: 1,
    description:
      "Planta inteligente, muita luz natural e sacada com churrasqueira. Perto de parques e restaurantes.",
    features: ["Sacada com churrasqueira", "Luz natural", "Pet friendly"],
    photos: [
      { label: "Sala", hue: 140 },
      { label: "Sacada", hue: 95 },
      { label: "Quarto", hue: 160 },
    ],
    tour: { floor: "#c9a574", wall: "#f4f1e8", accent: "#2f7d4f" },
  },
  {
    id: "agua-verde-12",
    tenantId: "casaverde",
    title: "Apartamento 2 quartos no Água Verde",
    neighborhood: "Água Verde",
    city: "Curitiba, PR",
    mode: "aluguel",
    price: 3600,
    condo: 700,
    area: 70,
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    description: "Reformado, com armários planejados e bem localizado.",
    features: ["Reformado", "Armários planejados", "Perto do metrô"],
    photos: [
      { label: "Sala", hue: 120 },
      { label: "Cozinha", hue: 50 },
    ],
    tour: { floor: "#a98f6b", wall: "#eef3ea", accent: "#f2a93b" },
  },
  // ───────── Urbano
  {
    id: "lapa-loft-9",
    tenantId: "urbano",
    title: "Loft industrial na Lapa",
    neighborhood: "Lapa",
    city: "Rio de Janeiro, RJ",
    mode: "aluguel",
    price: 4200,
    condo: 600,
    area: 78,
    bedrooms: 2,
    bathrooms: 2,
    parking: 0,
    description:
      "Pé-direito alto, tijolinho aparente e muita personalidade. Perfeito para quem trabalha de casa.",
    features: ["Pé-direito duplo", "Tijolinho aparente", "Home office"],
    photos: [
      { label: "Sala", hue: 18 },
      { label: "Quarto", hue: 0 },
      { label: "Cozinha", hue: 30 },
    ],
    tour: { floor: "#4b4b50", wall: "#8d8d92", accent: "#ff5a1f" },
  },
  // ───────── Rafaela Duarte (corretora)
  {
    id: "trindade-302",
    tenantId: "rafaela",
    title: "Apartamento 2 quartos na Trindade",
    neighborhood: "Trindade",
    city: "Florianópolis, SC",
    mode: "venda",
    price: 780_000,
    condo: 650,
    area: 64,
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    description:
      "A cinco minutos da UFSC, com sol da manhã e varanda. Condomínio pequeno e tranquilo, pronto para morar ou investir.",
    features: ["Varanda", "Sol da manhã", "Perto da UFSC", "Pet friendly"],
    photos: [
      { label: "Sala", hue: 170 },
      { label: "Quarto", hue: 200 },
      { label: "Cozinha", hue: 40 },
    ],
    tour: { floor: "#c4a77d", wall: "#f4efe6", accent: "#0f5c5c" },
  },
  {
    id: "lagoa-studio",
    tenantId: "rafaela",
    title: "Studio mobiliado na Lagoa da Conceição",
    neighborhood: "Lagoa da Conceição",
    city: "Florianópolis, SC",
    mode: "aluguel",
    price: 3900,
    condo: 420,
    area: 32,
    bedrooms: 1,
    bathrooms: 1,
    parking: 0,
    description:
      "Studio a duas quadras da Lagoa, com cozinha integrada e varanda. Ideal para quem trabalha em casa.",
    features: ["Mobiliado", "Varanda", "Internet incluída"],
    photos: [
      { label: "Estar", hue: 190 },
      { label: "Cozinha", hue: 35 },
    ],
    tour: { floor: "#b8a58a", wall: "#eef2f0", accent: "#f0a43a" },
  },
  {
    id: "centro-801",
    tenantId: "rafaela",
    title: "Apartamento 3 quartos no Centro",
    neighborhood: "Centro",
    city: "Florianópolis, SC",
    mode: "venda",
    price: 1_150_000,
    condo: 1100,
    area: 96,
    bedrooms: 3,
    bathrooms: 2,
    parking: 2,
    description:
      "Andar alto, vista para a baía e duas vagas. Sala ampla, cozinha reformada e suíte com armários.",
    features: ["Vista para a baía", "Suíte", "2 vagas", "Reformado"],
    photos: [
      { label: "Sala", hue: 215 },
      { label: "Suíte", hue: 280 },
      { label: "Cozinha", hue: 25 },
      { label: "Banheiro", hue: 180 },
    ],
    tour: { floor: "#9a8f84", wall: "#f0ede8", accent: "#12302f" },
    published: false,
  },
];

export const propertiesFor = (tenantId: string) =>
  properties.filter((p) => p.tenantId === tenantId);

/** Seed de demonstração. Em execução, o que vale é o armazenamento (lib/property-store.ts). */
export const getProperty = (tenantId: string, id: string) =>
  properties.find((p) => p.tenantId === tenantId && p.id === id);

export const formatPrice = (p: Property) =>
  p.price.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }) + (p.mode === "aluguel" ? "/mês" : "");

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
