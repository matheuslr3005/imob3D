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
];

export const propertiesFor = (tenantId: string) =>
  properties.filter((p) => p.tenantId === tenantId);

export const getProperty = (tenantId: string, id: string) =>
  properties.find((p) => p.tenantId === tenantId && p.id === id);

export const formatPrice = (p: Property) =>
  p.price.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }) + (p.mode === "aluguel" ? "/mês" : "");
