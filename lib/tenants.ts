/**
 * Cada imobiliária (tenant) é só um objeto de configuração.
 * Para criar um site novo: adicione uma entrada aqui (no futuro, vem do banco / painel admin).
 */
export type Broker = {
  /** nome completo, como aparece na landing */
  fullName: string;
  role: string;
  bio: string;
  /** Sem foto enviada, a landing desenha um avatar com as iniciais. */
  photoUrl?: string;
  regions: string[];
  specialties: string[];
};

export type Tenant = {
  id: string;
  /** "corretor" = landing pessoal de um corretor autônomo; padrão = site de imobiliária */
  kind?: "imobiliaria" | "corretor";
  /**
   * Domínios próprios deste cliente (sem protocolo nem porta). O proxy.ts serve o site do cliente
   * na raiz desses domínios. Quem edita é o operador, pelo painel no domínio da plataforma.
   */
  domains?: string[];
  broker?: Broker;
  name: string;
  tagline: string;
  /** Texto curto do hero */
  heroTitle: string;
  heroSubtitle: string;
  /** Se informado, usa a imagem; senão desenha um logotipo a partir das iniciais. */
  logoUrl?: string;
  logoMark: string;
  theme: {
    brand: string; // cor principal (botões, destaques)
    brandInk: string; // texto sobre a cor principal
    accent: string; // cor secundária
    surface: string; // fundo geral
    surfaceAlt: string; // fundo de cartões / seções
    ink: string; // texto principal
    muted: string; // texto secundário
    radius: string; // arredondamento dos cantos
    headingFont: string; // nome da família no Google Fonts
    bodyFont: string;
    headingWeight: number;
  };
  contact: {
    whatsapp: string; // só dígitos com DDI
    phone: string;
    email: string;
    city: string;
    creci: string;
  };
};

export const tenants: Record<string, Tenant> = {
  vertice: {
    id: "vertice",
    name: "Vértice Imóveis",
    tagline: "Alto padrão em São Paulo",
    heroTitle: "Visite seu próximo apartamento sem sair do sofá.",
    heroSubtitle:
      "Tour em 3D e realidade aumentada de cada imóvel — com ou sem mobília — direto no seu celular.",
    logoMark: "V",
    theme: {
      brand: "#14213d",
      brandInk: "#ffffff",
      accent: "#c8a24a",
      surface: "#faf8f4",
      surfaceAlt: "#ffffff",
      ink: "#14213d",
      muted: "#5b6478",
      radius: "4px",
      headingFont: "Playfair Display",
      bodyFont: "Inter",
      headingWeight: 600,
    },
    contact: {
      whatsapp: "5511999990001",
      phone: "(11) 3000-0001",
      email: "contato@verticeimoveis.example",
      city: "São Paulo, SP",
      creci: "CRECI 00001-J",
    },
  },
  casaverde: {
    id: "casaverde",
    name: "Casa Verde",
    tagline: "Seu lar, do jeito que você imagina",
    heroTitle: "Ande pela sua futura casa antes de assinar.",
    heroSubtitle:
      "Fotos, vídeo e um passeio em realidade aumentada por cada cômodo. Veja vazio, veja mobiliado.",
    logoMark: "CV",
    theme: {
      brand: "#2f7d4f",
      brandInk: "#ffffff",
      accent: "#f2a93b",
      surface: "#f3f8f4",
      surfaceAlt: "#ffffff",
      ink: "#17331f",
      muted: "#55705e",
      radius: "20px",
      headingFont: "Fraunces",
      bodyFont: "Nunito",
      headingWeight: 700,
    },
    contact: {
      whatsapp: "5541999990002",
      phone: "(41) 3000-0002",
      email: "oi@casaverde.example",
      city: "Curitiba, PR",
      creci: "CRECI 00002-J",
    },
  },
  urbano: {
    id: "urbano",
    name: "Urbano Lofts",
    tagline: "Lofts e studios para quem vive a cidade",
    heroTitle: "O loft perfeito começa com um tour.",
    heroSubtitle:
      "Explore em 3D, monte o espaço do seu jeito e agende só o que realmente vale a visita.",
    logoMark: "U",
    theme: {
      brand: "#ff5a1f",
      brandInk: "#ffffff",
      accent: "#ffd400",
      surface: "#0f0f10",
      surfaceAlt: "#1b1b1d",
      ink: "#f4f4f5",
      muted: "#a1a1aa",
      radius: "0px",
      headingFont: "Space Grotesk",
      bodyFont: "Space Grotesk",
      headingWeight: 700,
    },
    contact: {
      whatsapp: "5521999990003",
      phone: "(21) 3000-0003",
      email: "hello@urbanolofts.example",
      city: "Rio de Janeiro, RJ",
      creci: "CRECI 00003-J",
    },
  },
  rafaela: {
    id: "rafaela",
    kind: "corretor",
    domains: ["rafaeladuarte.test"], // domínio de exemplo (.test é reservado, não existe na internet)
    name: "Rafaela Duarte",
    tagline: "Corretora de imóveis em Florianópolis",
    heroTitle: "Conheça o apartamento antes de sair de casa.",
    heroSubtitle:
      "Eu gravo cada imóvel e você anda por ele no celular, mobiliado ou vazio. Só visita pessoalmente o que realmente faz sentido.",
    logoMark: "RD",
    broker: {
      fullName: "Rafaela Duarte",
      role: "Corretora de imóveis",
      bio: "Atendo compradores e locatários na Grande Florianópolis. Cada imóvel da minha carteira tem tour em 3D, para você economizar visitas e decidir com calma. Este perfil é um exemplo de demonstração.",
      regions: ["Trindade", "Lagoa da Conceição", "Centro"],
      specialties: ["Apartamentos", "Primeiro imóvel", "Locação"],
    },
    theme: {
      brand: "#0f5c5c",
      brandInk: "#ffffff",
      accent: "#f0a43a",
      surface: "#fbf7f2",
      surfaceAlt: "#ffffff",
      ink: "#12302f",
      muted: "#5e7370",
      radius: "14px",
      headingFont: "DM Serif Display",
      bodyFont: "DM Sans",
      headingWeight: 400,
    },
    contact: {
      whatsapp: "5548999990004",
      phone: "(48) 99999-0004",
      email: "rafaela@exemplo.example",
      city: "Florianópolis, SC",
      creci: "CRECI 00000-F (exemplo)",
    },
  },
};

export const tenantList = Object.values(tenants);

// hasOwn: ids como "constructor" ou "toString" não podem achar nada em Object.prototype
export const getTenant = (id: string): Tenant | undefined =>
  Object.hasOwn(tenants, id) ? tenants[id] : undefined;

/** Host da requisição → cliente dono do domínio ("www." e porta são ignorados). */
export const tenantByHost = (host: string | null | undefined): Tenant | undefined => {
  if (!host) return undefined;
  const h = host.toLowerCase().split(":")[0].replace(/^www\./, "");
  return tenantList.find((t) => t.domains?.includes(h));
};
