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
- `/<imobiliaria>/admin` — envio de vídeo/fotos e acompanhamento do processamento 3D

## Como funciona

- **Personalização**: cada imobiliária é um objeto em `lib/tenants.ts` (nome, logo, cores, fontes
  do Google Fonts, cantos, contato). O layout injeta isso como variáveis CSS.
- **Imóveis**: `lib/properties.ts` (fotos, preço, estilo do tour).
- **Tour**: `components/tour/` (three.js + WebXR). Andar com joystick/WASD, arrastar para olhar,
  giroscópio no celular, alternar mobiliado/vazio, e AR em tamanho real onde o navegador suporta
  (Android/Chrome e headsets).
- A planta do tour está escrita à mão em `lib/tour-layout.ts`. É um stand-in para o modelo gerado
  a partir das fotos/vídeo.

## Pipeline foto/vídeo → 3D

```
painel (/<imobiliaria>/admin)
  └─ cria captura ─▶ envia o arquivo ─▶ /process ─▶ provedor reconstrói ─▶ baixamos o modelo ─▶ tour
                     (direto ao provedor)  (cobra)    (frames → poses → splat)   (.spz / .ply)
```

- **Provedor**: `lib/pipeline/providers/`. `splat3d.ts` é o adaptador real (escrito a partir do
  OpenAPI público do Splat3D: GLOMAP + gsplat). `mock.ts` simula os estágios e gera um `.ply`
  sintético, para testar tudo sem GPU nem créditos (só fora de produção).
- **Trocar de provedor** = implementar a interface `ReconstructionProvider` (`types.ts`). A escolha
  fica em `PIPELINE_PROVIDER`; sem ela, usa `splat3d` se houver `SPLAT3D_API_KEY`, senão `mock`.
- **Mobiliado / Vazio** = duas capturas do mesmo imóvel (uma de cada). O tour alterna entre elas.
- **Viewer**: Spark (three.js). Modo "Fotorrealista" (splat) e "Maquete" (planta procedural, com AR).
- **Calibração**: cada captura guarda `transform` (escala, rotação, deslocamento). Vídeo sozinho não
  dá escala real nem "para cima" garantido. Ajuste via `PATCH /api/captures/:id`.

### Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `ADMIN_KEY` | Protege as rotas do painel (header `x-admin-key`). **Obrigatória em produção.** |
| `SPLAT3D_API_KEY` | Chave do provedor real (escopos `read:scenes` e `write:scenes`). |
| `PIPELINE_PROVIDER` | `splat3d` ou `mock`. |
| `SPLAT3D_PRESET` | `fast`, `standard` (padrão), `quality`, `ultra`. |

### O que ainda NÃO está verificado nem pronto

- O adaptador do Splat3D **nunca rodou contra a API real** (sem chave neste ambiente). Ele segue o
  OpenAPI, mas o primeiro teste real pode revelar ajustes. Em especial: o upload vai do navegador
  direto para a URL pré-assinada, o que exige CORS liberado no bucket deles.
- Armazenamento em **disco local** (`.data/`): serve para desenvolvimento. Na Vercel o disco é efêmero.
  Em produção: banco para os metadados e Vercel Blob/S3 para os arquivos (`lib/pipeline/store.ts`).
- O status só avança quando alguém consulta (o painel faz polling). Em produção, usar o webhook do
  provedor (`scene.completed` / `scene.failed`) ou um job agendado.
- Splat não tem parede sólida: a câmera é contida na caixa do modelo, mas atravessa móveis e paredes
  internas. Colisão real pede uma planta/malha derivada do modelo.
- AR em tamanho real só existe na maquete. Splat em AR (Spark tem suporte a XR) fica para depois.
- A proteção por `ADMIN_KEY` é provisória; falta login por imobiliária.

## Próximos passos

1. Rodar uma captura real no Splat3D e ajustar o adaptador.
2. Webhook do provedor + Vercel Blob + banco (Postgres).
3. Painel de calibração com prévia ao vivo (escala, rotação, altura do piso).
4. Login por imobiliária; domínio próprio / subdomínio (`proxy.ts` mapeando host → tenant).
5. iPhone: AR via Quick Look (exporta `.usdz`), pois o Safari não tem WebXR.
6. Leads (formulário, WhatsApp, agenda de visitas).
