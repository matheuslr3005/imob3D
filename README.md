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
- `/rafaela` — **landing de corretor** (demonstração); `/admin` — área do operador (clientes, painel de imóveis)

## Como funciona

- **Personalização**: cada imobiliária é um objeto em `lib/tenants.ts` (nome, logo, cores, fontes
  do Google Fonts, cantos, contato). O layout injeta isso como variáveis CSS.
- **Imóveis**: `lib/properties.ts` (fotos, preço, estilo do tour).
- **Tour**: `components/tour/` (three.js + WebXR). Andar com joystick/WASD, arrastar para olhar,
  giroscópio no celular, alternar mobiliado/vazio (só no modo fotorrealista, onde são duas capturas), e AR em tamanho real onde o navegador suporta
  (Android/Chrome e headsets).
- A planta do tour está escrita à mão em `lib/tour-layout.ts`: só paredes, pisos, bancada e louças,
  sem móveis soltos. É um stand-in para o modelo gerado a partir das fotos/vídeo.

## Modelo de negócio: um domínio por cliente, edição feita pelo operador

Cada cliente (imobiliária ou corretor) tem o **próprio domínio**. **Não há login do cliente**: quem
cadastra e atualiza imóveis e 3D é o operador (a assinatura mensal cobre esse serviço).

- **Cliente** = uma entrada em `lib/tenants.ts` (marca, contato, `domains`). Corretor autônomo:
  `kind: "corretor"` + bloco `broker`; a landing pessoal é `components/BrokerHome.tsx`.
- **Domínio → site**: `proxy.ts` lê o host. `rafaeladuarte.test/imovel/x` é servido como
  `/rafaela/imovel/x` (rewrite interno; a URL fica limpa). Qualquer outro host é o domínio da plataforma.
- **Telas do operador** (só no domínio da plataforma; nos domínios dos clientes dão 404): `/admin` (lista
  de clientes), `/<cliente>/painel` (criar, editar preço e dados, publicar/despublicar, excluir imóveis),
  `/<cliente>/admin` (capturas 3D) e `/<cliente>/admin/calibrar/<id>`. Tudo pede a `ADMIN_KEY`.
- **Dados**: `lib/property-store.ts` (Postgres; ver "Banco de dados") e API em `/api/properties`. Na
  primeira leitura de um cliente o banco recebe os imóveis de demonstração de `lib/properties.ts`. Só os campos de `lib/property-input.ts` são
  editáveis; `id` e `tenantId` nunca vêm do cliente.
- **Para colocar um domínio no ar** (ainda não feito): adicionar o domínio ao projeto na hospedagem
  (Vercel), apontar o DNS no registrador e incluir o domínio em `domains`.
- **Limites do protótipo**: sem upload de fotos
  (placeholders coloridos); a página de um imóvel inexistente responde 200 com a tela "não encontrado";
  o perfil do corretor (nome, bio, cores) só se edita em `lib/tenants.ts`; cobrança da assinatura não existe.
- **Testar um domínio em desenvolvimento**: `allowedDevOrigins` (em `next.config.ts`) já libera os
  domínios dos clientes; é preciso apontar o nome para 127.0.0.1 (arquivo hosts). Use `npm run build &&
  npm start` para testar o comportamento real.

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
| `DATABASE_URL` | Postgres (qualquer provedor). Também lê `DATABASE_URL_POOLED` (preferida, use a *pooled* em produção) e `POSTGRES_URL`. |
| `ADMIN_KEY` | Protege as rotas do painel (header `x-admin-key`). **Obrigatória em produção.** |
| `SPLAT3D_API_KEY` | Chave do provedor real (escopos `read:scenes` e `write:scenes`). |
| `PIPELINE_PROVIDER` | `splat3d` ou `mock`. |
| `SPLAT3D_PRESET` | `fast`, `standard` (padrão), `quality`, `ultra`. |
| `PUBLIC_BASE_URL` | URL pública https do site (ex.: `https://app.exemplo.com`); habilita o webhook. |
| `SPLAT3D_WEBHOOK_SECRET` | Segredo para assinar/validar o webhook do Splat3D. |
| `SPLAT3D_API_URL` | Só para testes: aponta o adaptador para um servidor falso. |

### Banco de dados

`lib/db.ts` (pacote `pg`) cria as tabelas sozinho na primeira conexão (`properties`, `tenant_seeded`,
`captures`; idempotente, com `pg_advisory_lock`). Os registros guardam o objeto inteiro em `jsonb`, com
colunas só para o que se consulta (cliente, imóvel, status, id da cena do provedor).

- **Com `DATABASE_URL`**: imóveis e metadados das capturas vão para o Postgres.
- **Sem ele, em desenvolvimento**: cai nos arquivos de `.data/` (como antes).
- **Sem ele, em produção**: leituras mostram só a demonstração e qualquer escrita responde **503**
  (`StorageNotConfigured`). É de propósito: o disco da hospedagem é efêmero e perderia os dados em silêncio.
- Testado contra Postgres 16 local: CRUD, seed idempotente sob 8 leituras simultâneas, rascunho oculto
  da vitrine, isolamento entre clientes, capturas (upsert, filtro, busca por id do provedor) e o guard de
  produção; depois, API + páginas públicas com `next start`. **Não testado** num Postgres gerenciado.
### Arquivos dos modelos 3D (Vercel Blob)

Os `.ply`/`.spz` ficam num **Vercel Blob store privado** (`models/<id>.<ext>`), gravados por
`writeModelFile` e entregues por `/api/captures/<id>/model` (rota pública, só serve captura `ready`).
Conecte um Blob store ao projeto na Vercel: isso define `BLOB_STORE_ID` (com OIDC) ou
`BLOB_READ_WRITE_TOKEN`, e o código passa a usar o Blob sozinho.

- Sem Blob, em desenvolvimento: disco (`.data/files/`). Em produção: a gravação responde **503**.
- Arquivos acima de 50 MB sobem em partes (`multipart`).
- Testado: gravar/ler/nome malicioso/guard de produção/disco, **com um módulo `@vercel/blob`
  simulado**, e o pipeline mock completo em dev. **Não testado contra um Blob real** (precisa do
  projeto e do store na Vercel): a primeira captura real em produção é o teste de verdade.
- Upload do vídeo: do navegador direto para a URL pré-assinada do Splat3D; só o modelo pronto passa pelo Blob.

### O que foi testado e o que não

- Testado: pipeline completo com o provedor `mock`; adaptador contra um **servidor falso que valida
  o OpenAPI** (criação, upload pré-assinado, `/process` com Idempotency-Key, polling, download,
  402 sem créditos, 409 sem arquivo, webhook com assinatura válida/inválida); renderização de um
  splat interno real no tour e calibração ao vivo (scripts de teste ficaram fora do repositório).
- Contra a **API real** do Splat3D só foram testados: criar cena (`POST /v1/scenes` com `training.cap_max`,
  resposta com `scene_id` e `upload_url`), consultar (`GET`, status `uploading`) e apagar. **Ainda não
  rodaram** o upload do arquivo, `/process`, o polling até `complete`, o download e o webhook.
  O upload vai do navegador direto para o bucket pré-assinado (Cloudflare R2), o que exige CORS liberado.
- Arquivos de modelo em **disco local** (`.data/files/`): só desenvolvimento (ver "Banco de dados").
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
2. Provisionar na Vercel o Postgres (Neon) e o Blob store e testar de verdade.
3. Login por imobiliária; domínio próprio / subdomínio (`proxy.ts` mapeando host → tenant).
4. iPhone: AR via Quick Look (exporta `.usdz`), pois o Safari não tem WebXR.
5. Leads (formulário, WhatsApp, agenda de visitas).
