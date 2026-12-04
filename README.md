# imob3D

Sites white-label para imobiliárias, com **tour 3D / realidade aumentada** em cada imóvel
(mobiliado ou vazio).

## Rodar

```bash
npm install
npm run dev   # http://localhost:3000
```

- `/` — página da plataforma, com 3 imobiliárias de demonstração
- `/vertice`, `/casaverde`, `/urbano` — o mesmo código com marcas diferentes
- `/<imobiliaria>/imovel/<id>` — página do imóvel com tour embutido
- `/<imobiliaria>/imovel/<id>/tour` — tela cheia (o link/QR code que o cliente abre no celular)

## Como funciona

- **Personalização**: cada imobiliária é um objeto em `lib/tenants.ts` (nome, logo, cores, fontes
  do Google Fonts, cantos, contato). O layout injeta isso como variáveis CSS.
- **Imóveis**: `lib/properties.ts` (fotos, preço, estilo do tour).
- **Tour**: `components/tour/` (three.js + WebXR). Andar com joystick/WASD, arrastar para olhar,
  giroscópio no celular, alternar mobiliado/vazio, e AR em tamanho real onde o navegador suporta
  (Android/Chrome e headsets).
- A planta do tour está escrita à mão em `lib/tour-layout.ts`. É um stand-in para o modelo gerado
  a partir das fotos/vídeo.

## Próximos passos

1. Painel admin + banco (Postgres) + storage para upload de fotos/vídeo.
2. Pipeline de reconstrução 3D a partir de vídeo/fotos (Gaussian splatting / photogrammetry,
   por serviço próprio ou API) → modelo `.glb`; o carregamento no viewer substitui `tour-layout.ts`.
3. Versão "mobiliada": mobília virtual (staging) gerada por IA ou catálogo de móveis 3D.
4. iPhone: AR via Quick Look (exporta `.usdz`), pois o Safari não tem WebXR.
5. Domínio próprio / subdomínio por imobiliária (`proxy.ts` mapeando host → tenant).
6. Leads (formulário, WhatsApp, agenda de visitas).
