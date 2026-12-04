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
- `/rafaela` — **landing de corretor** (demonstração); `/<tenant>/painel` — painel para cadastrar e editar imóveis
  (funciona para imobiliárias e corretores)

## Como funciona

- **Personalização**: cada imobiliária é um objeto em `lib/tenants.ts` (nome, logo, cores, fontes
  do Google Fonts, cantos, contato). O layout injeta isso como variáveis CSS.
- **Imóveis**: `lib/properties.ts` (fotos, preço, estilo do tour).
- **Tour**: `components/tour/` (three.js + WebXR). Andar com joystick/WASD, arrastar para olhar,
  giroscópio no celular, alternar mobiliado/vazio (só no modo fotorrealista, onde são duas capturas), e AR em tamanho real onde o navegador suporta
  (Android/Chrome e headsets).
- A planta do tour está escrita à mão em `lib/tour-layout.ts`: só paredes, pisos, bancada e louças,
  sem móveis soltos. É um stand-in para o modelo gerado a partir das fotos/vídeo.

## Corretor autônomo (protótipo)

Um corretor é um tenant com `kind: "corretor"` e um bloco `broker` (nome, bio, regiões, foto) em
`lib/tenants.ts`. A landing pessoal está em `components/BrokerHome.tsx`; o resto (imóveis, tour, 3D) é igual.

- **Painel** (`/<tenant>/painel`): criar, editar (preço, título, área, quartos, descrição…), publicar/despublicar
  e excluir imóveis; mostra se já existe 3D mobiliado/vazio e leva ao envio de vídeo. O que se salva aparece
  na hora no site público.
- **Dados**: `lib/property-store.ts` (um arquivo por tenant em `.data/properties/`, partindo do seed de
  `lib/properties.ts`) e API em `/api/properties` (protegida por `ADMIN_KEY`). Só os campos de
  `lib/property-input.ts` são editáveis; `id` e `tenantId` nunca vêm do cliente.
- **Limites do protótipo**: disco local (como o das capturas, não serve na Vercel; trocar por banco);
  sem login por usuário (mesma chave de admin); sem upload de fotos (placeholders coloridos); a página de um
  imóvel inexistente responde 200 com a tela "não encontrado" (a resposta já começou a ser transmitida);
  o corretor ainda não edita o próprio perfil (nome, bio, cores) pelo painel, só em `lib/tenants.ts`.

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
- **Peso do modelo**: ao enviar, escolha Leve (~600 mil gaussianas), Padrão (1 mi) ou Alta (2 mi).
  Vai como `training.cap_max` para o provedor (não muda o preço da cena). Use "Leve" para celulares
  simples. Ainda não medimos o desempenho em aparelhos reais.
- **Calibração**: cada captura guarda `transform` (escala, rotação, deslocamento). Vídeo sozinho não
  dá escala real nem "para cima" garantido. No painel, "Calibrar escala e piso" abre
  `/<imobiliaria>/admin/calibrar/<id>`: prévia ao vivo com grade de 1 m no piso e haste de 1,8 m,
  sliders e botões (virar de cabeça para baixo, girar 90°). Ao mexer nos sliders o modelo não é
  baixado de novo. "Salvar" grava via `PATCH /api/captures/:id`.
- **Webhook**: `POST /api/webhooks/splat3d` valida `X-Splat-Signature` (HMAC-SHA256 de
  `<t>.<corpo>`, rejeita mais de 5 min) e só usa o evento como gatilho: o estado vem de
  `GET /v1/scenes/:id`. Só é registrado na criação da cena se `PUBLIC_BASE_URL` (https) e
  `SPLAT3D_WEBHOOK_SECRET` existirem; em localhost o painel segue com polling.

### Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `ADMIN_KEY` | Protege as rotas do painel (header `x-admin-key`). **Obrigatória em produção.** |
| `SPLAT3D_API_KEY` | Chave do provedor real (escopos `read:scenes` e `write:scenes`). |
| `PIPELINE_PROVIDER` | `splat3d` ou `mock`. |
| `SPLAT3D_PRESET` | `fast`, `standard` (padrão), `quality`, `ultra`. |
| `PUBLIC_BASE_URL` | URL pública https do site (ex.: `https://app.exemplo.com`); habilita o webhook. |
| `SPLAT3D_WEBHOOK_SECRET` | Segredo para assinar/validar o webhook do Splat3D. |
| `SPLAT3D_API_URL` | Só para testes: aponta o adaptador para um servidor falso. |

### O que foi testado e o que não

- Testado: pipeline completo com o provedor `mock`; adaptador contra um **servidor falso que valida
  o OpenAPI** (criação, upload pré-assinado, `/process` com Idempotency-Key, polling, download,
  402 sem créditos, 409 sem arquivo, webhook com assinatura válida/inválida); renderização de um
  splat interno real no tour e calibração ao vivo (scripts de teste ficaram fora do repositório).
- Contra a **API real** do Splat3D só foram testados: criar cena (`POST /v1/scenes` com `training.cap_max`,
  resposta com `scene_id` e `upload_url`), consultar (`GET`, status `uploading`) e apagar. **Ainda não
  rodaram** o upload do arquivo, `/process`, o polling até `complete`, o download e o webhook.
  O upload vai do navegador direto para o bucket pré-assinado (Cloudflare R2), o que exige CORS liberado.
- Armazenamento em **disco local** (`.data/`): serve para desenvolvimento. Na Vercel o disco é
  efêmero e somente leitura; **sem trocar isso o pipeline não funciona em produção**. Trocar
  `lib/pipeline/store.ts` por banco (metadados) + Vercel Blob/S3 (arquivos). A interface é pequena.
- O status do provedor `mock` só avança quando alguém consulta (painel com polling).
- Splat não tem parede sólida: a câmera é contida na caixa do modelo, mas atravessa móveis e paredes
  internas. Colisão real pede uma planta/malha derivada do modelo. Também aparecem "manchas"
  (floaters) onde a cobertura do vídeo foi ruim: filme devagar, com boa luz, cobrindo cantos e teto.
- AR em tamanho real só existe na maquete. Splat em AR (Spark tem suporte a XR) fica para depois.
- A proteção por `ADMIN_KEY` é provisória; falta login por imobiliária.
- Para testar sem vídeo: `node scripts/import-splat.mjs <imobiliaria> <imovel> <furnished|empty> <arquivo>`
  (só desenvolvimento). Cuidado com a licença: cenas públicas de pesquisa não podem ir a clientes.

## Próximos passos

1. Rodar uma captura real no Splat3D e ajustar o adaptador.
2. Vercel Blob + banco (Postgres) no lugar do disco local.
3. Login por imobiliária; domínio próprio / subdomínio (`proxy.ts` mapeando host → tenant).
4. iPhone: AR via Quick Look (exporta `.usdz`), pois o Safari não tem WebXR.
5. Leads (formulário, WhatsApp, agenda de visitas).
