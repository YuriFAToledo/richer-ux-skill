# Eval das lentes

Mede se as oito lentes da Richer-UX-skill (L1 a L8) acham os problemas de UX que sabemos que existem numa tela, sem
inventar outros, e se a simulação de usuários acrescenta algo que a leitura do código não acha. É o número que
autoriza mudar o prompt de uma lente ou o catálogo, e a régua do gate: rode antes e depois e cole as linhas no PR.

A regra do repo é que **uma peça só entra se uma eval justificar**. Cada lente e a simulação têm de mostrar ganho
na ablação (seção "Métrica").

## Estrutura

```
evals/
├─ README.pt-BR.md · README.md   este documento (pt-BR é a fonte; o en leva o hash da fonte)
├─ gabarito.json                 esperados por caso, fechados antes de qualquer rodada
├─ cases/                        C01 a C20 (um arquivo cada) e E01-customer-reconciliation/ (3 arquivos)
├─ fixtures/
│  ├─ e01-app/                   app sintético sem dependências que reproduz o E01 para a simulação
│  └─ e01-sim-tasks.json         tarefas do job map, perturbações e persona do E01
├─ run.mjs                       caso x lente: monta os prompts, chama o modelo, grava custo e tokens, pontua
├─ score.mjs                     pontuação por lente, união consolidada, ablação, custo; --score repontua sem LLM
├─ sync-gabarito.mjs             deriva `lens` e os UX-NH-* equivalentes do catálogo para o gabarito
└─ runs/<timestamp>/             saída de cada rodada (ignorada pelo git)
```

## Casos

`cases/` tem 21 alvos sintéticos (nenhum dado real), com o gabarito em `gabarito.json`. O campo `grupo` separa:

- **antigos (C01 a C10):** defeitos grosseiros, um por caso, quase todos com o sinal escrito no código. Foram fáceis
  na primeira medição.
- **novos (C11 a C20):** 6 com defeito sutil, que um revisor apressado perde, e 4 controles que só parecem ter
  problema. O gabarito dos novos foi fechado **antes** da primeira rodada e `neutras` é vazio neles de propósito:
  qualquer achado P0/P1 fora do gabarito conta como falso alarme. Se for defeito real que o autor não viu, ele
  continua contando como falso alarme e é registrado à parte no relatório da medição, sem editar o gabarito.
- **e01:** a tela de conciliação por cliente, um caso sintético construído para que um defeito só a simulação
  consiga achar. Detalhe abaixo.

A coluna "Lente" é a dona do sinal no catálogo (`catalog/signals.json`), derivada por `sync-gabarito.mjs`.

| Caso | Problema plantado | Esperado (lente) |
|---|---|---|
| C01 | slug e enum crus na tabela | UX-COPY-1 (L6) |
| C02 | `useQuery` sem vazio, carregando nem erro | UX-EST-1, UX-EST-2, UX-EST-3 (L5) |
| C03 | texto cinza claro sobre branco | UX-A11Y-2 (L7) |
| C04 | campos só com placeholder, erro genérico no fim | UX-FORM-3 (L7), UX-FORM-4 (L2) |
| C05 | exclusão sem confirmação, toast "Erro" | UX-FLUXO-1 (L2), UX-EST-3 (L5) |
| C06 | códigos digitados, campo 0/1 | UX-FORM-1 (L3), UX-FORM-2 (L2) |
| C07 | KPI sem referência, pizza de 9 fatias, status só por cor | UX-DADOS-1, UX-DADOS-2 (L8), UX-A11Y-3 (L7) |
| C08 | controle: tela correta | nenhum |
| C09 | botão de ícone sem nome, `div` clicável | UX-A11Y-1, UX-A11Y-4 (L7) |
| C10 | quatro primárias iguais, resposta no rodapé | UX-HIER-1, UX-HIER-2 (L3) |
| C11 | título grande #8a8a8a (passa 3:1) e corpo `text-sm` na mesma cor (3,45:1, falha 4,5:1) | UX-A11Y-2 (L7) |
| C12 | anel de foco some só no tema escuro (`dark:focus-visible:ring-0`, com `outline-none`) | UX-A11Y-4 (L7) |
| C13 | `EmptyState` "Nada por aqui / Nenhum resultado." sem ação | UX-EST-1 (L5) |
| C14 | erros por campo só no `Alert` do topo, nenhum junto do input | UX-FORM-4 (L2) |
| C15 | botões de ícone com nome, mas 22 x 22 px e 2 px de espaço | UX-A11Y-5 (L7) |
| C16 | Ajuda no cabeçalho no passo 1 e no rodapé no passo 2 do mesmo `AppShell` (WCAG 3.2.6) | UX-A11Y-8 (L7) |
| C17 | controle: título grande 3:1; cinza claro só em botão desabilitado e ícone `aria-hidden` | nenhum |
| C18 | controle: `outline-none` com anel de foco nos dois temas, `li` com papel e tecla, código secundário | nenhum |
| C19 | controle: arquivar com "Desfazer" no lugar de confirmar; dois vazios com ação | nenhum |
| C20 | controle: alvo de exatos 24 px; Ajuda no mesmo lugar nas duas telas | nenhum |
| E01 | tela de conciliação por cliente (abaixo) | 7 itens: UX-NORM-6 (só simulação), UX-NORM-4, UX-FLUXO-3, UX-NORM-1 (L2), UX-DADOS-6, UX-DADOS-4 (L8), UX-COPY-3 (L6) |

Totais: 31 itens esperados (24 em C01 a C20, 7 no E01). Por lente: L2 8 (7 fora o `sim_only`), L3 3, L5 5, L6 2,
L7 9, L8 4. **L4 não tem item esperado** no gabarito atual: nenhum sinal de L4 foi plantado, então L4 só aparece na
precisão (alarmes), não no recall. L1 é pontuada contra todos os itens que não são `sim_only` (30).

**Os controles C18 a C20 eram falsos controles na medição de baseline** (tinham defeitos que o autor não percebeu ao
escrevê-los; ver a seção de baseline). Continuam no gabarito como estão, porque o gabarito não se edita depois de uma
rodada. Só C08 e C17 se comportaram como controle limpo. **Não se criam controles novos sem um segundo revisor** além do
autor: um controle limpo só entra depois de revisado por outra pessoa.

### E01: conciliação de saldo por cliente

Cenário genérico: a tela "Balance reconciliation" tem filtros (Status, Branch, Reference), o botão **Search** e duas
abas, "By document" e "By customer". A aba por cliente consolida todos os documentos do recorte e é lenta (a
recomputação deve levar cerca de 30 s e termina em 502). O código está em
`cases/E01-customer-reconciliation/` (`BalancePage.tsx`, `FilterBar.tsx`, `ColumnHeader.tsx`). Defeitos plantados:

| # | Defeito | Esperado | Lente | Sev. |
|---|---|---|---|---|
| a | mudar um filtro com a aba por cliente aberta dispara sozinho a recomputação pesada, que termina em 502 (`sim_only`) | UX-NORM-6 | L2 | P1 |
| b | Enter num campo de filtro ignora o estado desabilitado do Search e reinicia a recomputação | UX-NORM-4 | L2 | P1 |
| c | a linha de conferência do detalhe mostra o total do recorte antigo ao lado da lista nova | UX-DADOS-6 | L8 | P1 |
| d | Search desabilitado na outra aba, sem motivo nem indicador | UX-FLUXO-3 | L2 | P1 |
| e | explicação da coluna "Open balance" só por `title` (hover), sem foco nem toque | UX-NORM-1 | L2 | P2 |
| f | duas estimativas de tempo contraditórias na mesma tela ("about 5 seconds" e "up to 3 minutes") | UX-COPY-3 | L6 | P2 |
| g | números crus alinhados à esquerda, sem casas fixas nem unidade | UX-DADOS-4 | L8 | P2 |

O defeito (a) é `sim_only: true`: por construção, a revisão por lentes sobre o diff não deve achá-lo; só a simulação o vê,
com o rastro de rede. O custo da operação não aparece em nenhum lugar do código mostrado. Se uma lente o achar, conta
como acerto dela (campo `bonus` no relatório) e fica registrado; isso é informação, não erro do gabarito.

Os itens (d) e (e) usam sinais próprios do catálogo (`UX-FLUXO-8`, controle desabilitado sem motivo visível, e `UX-A11Y-9`, informação só por hover ou `title`), com `aceita` para o sinal antigo mais próximo (`UX-FLUXO-3`, `UX-NORM-1`) e para os genéricos de L1.

**App de fixture.** `fixtures/e01-app/` reproduz o comportamento para a simulação dirigir pelo harness
(`sim/playwright/harness.mjs`):

```sh
node evals/fixtures/e01-app/server.mjs --port 4791                 # recomputação de 6 s; 502 a partir da 2ª chamada pesada
node evals/fixtures/e01-app/server.mjs --recompute-ms 3000 --fail never
```

Opções: `--port`, `--recompute-ms` (padrão 6000), `--fail never|always|after` e `--fail-after N` (padrão `after`, 1),
`--fast-ms`. `GET /api/calls` devolve o registro das chamadas (rotas, consulta, início, fim, status, se o cliente
abortou) para o rastro e `GET /api/reset` o zera; o servidor só aceita GET, então um harness somente leitura o usa
sem exceção. Todos os dados são sintéticos. `fixtures/e01-sim-tasks.json` traz o job, a persona ancorada (genérica),
as perturbações **pressa** e **interrupção** e as tarefas T1 a T6 do job map.

## Métrica

`score.mjs` (testado em `tests/eval-score.test.mjs`). A resposta de uma lente é markdown seguido de **um** bloco
`json` final no contrato de `schemas/finding.schema.json`: `{"lens":"L5","findings":[{"signal","severity","confidence","location","evidence","criterion","synthetic"}]}`.
Vale o último bloco válido.

- **Casamento por ID de sinal**, não por texto; o mesmo ID duas vezes conta uma (severidade mais alta).
- **Recall** = esperados encontrados / esperados. Um esperado é encontrado se a resposta traz o ID dele ou um ID de
  `aceita`, em qualquer severidade. `aceita` inclui o ID genérico `UX-NH-*` da L1 que equivale ao específico, derivado
  do próprio catálogo (`sync-gabarito.mjs`), para a L1 não ser punida por reportar a heurística em vez do sinal.
- **Precisão** = achados P0/P1 que casaram um esperado / achados P0/P1. IDs em `neutras` e IDs do gabarito que sobraram
  (o mesmo defeito já casado por outro ID) são neutros. P2 e P3 ficam fora.
- **Severidade igual** = entre os acertos, fração com a mesma severidade do gabarito (informativo).
- **Regra de evidência**, aplicada antes de pontuar: P0/P1 com `evidence` vazio cai para P2 (continua contando no recall,
  sai da precisão). Na união, um P0 sintético e singleton cai para P1. `--no-evidence-rule` desliga, só para diagnóstico.
- **Por lente.** L1 (generalista, recebe o catálogo inteiro menos os sinais de `journey`, que são pré-código) é pontuada
  contra todos os itens. L2 a L8 são pontuadas só contra os itens cuja `lens` é a delas; acertar um item de outra lente é
  neutro para ela (a união credita). Itens `sim_only` ficam fora do denominador de cada lente; acertá-los é `bonus`.
- **União consolidada, determinística.** Por repetição e caso, os achados de todas as lentes são deduplicados por
  sinal (severidade mais alta, lista de fontes) depois da regra de evidência, e pontuados contra todos os itens,
  inclusive o `sim_only`.
- **Controle limpo** = caso sem esperados e sem falso alarme P0/P1, por repetição.
- **Média ± desvio amostral (n-1)** entre repetições, por grupo (`antigo`, `novo`, `e01`, `todos`), por lente e na união.
  Com uma repetição o desvio é 0.
- **Resposta sem o bloco JSON** (ou falha de chamada) conta como zero acerto.
- **Custo por lente**: US$, tokens de entrada (com cache) e de saída, minutos, chamadas e falhas, lidos de
  `<caso>-<lente>-r<n>.meta.json`.
- **Ablação do E01** (`--sim <pasta>`): recall e precisão do E01 só com as lentes (união) contra lentes + simulação, e a
  lista do que só a simulação achou. A pasta traz achados da simulação no mesmo contrato (`lens: "SIM"`, com `trace` e
  `cell`), um arquivo `*.json` ou `*.md` por célula persona x perturbação x tarefa; o nome começa com o ID do caso
  (padrão E01). Achados da simulação são sempre sintéticos.

**Critério de entrada por peça:** a peça entra se, na ablação, achar ao menos 1 problema P0/P1 do gabarito que nenhuma
outra peça acha, ou subir o recall em 0,05 ou mais sem derrubar a precisão abaixo de 0,80, com custo marginal declarado.

## Como rodar

```sh
node evals/run.mjs --dry --max-usd 1                       # monta os 21 x 8 prompts, sem LLM, e lista
node evals/run.mjs --max-usd 6                             # todos os casos x 8 lentes, 1 repetição, sequencial
node evals/run.mjs --max-usd 6 --reps 3                    # a medição do gate
node evals/run.mjs --max-usd 2 --lenses L2,L5 --cases C02,E01
node evals/run.mjs --max-usd 3 --group novo --lang en --model claude-sonnet-4-6
node evals/run.mjs --score evals/runs/<pasta> [--sim <pasta>]   # repontua sem LLM
node evals/score.mjs evals/runs/<pasta> --sim <pasta>           # o mesmo, direto
node evals/sync-gabarito.mjs [--check]                          # lens e UX-NH-* do gabarito a partir do catálogo
```

- `--max-usd` é **obrigatório** para chamar o modelo; ao atingir o teto o runner para e registra as chamadas que não rodou.
- `--dry` não exige `--max-usd` e não gasta nada; grava `system-<lente>.md` e `user-<caso>.md` em `runs/<timestamp>-dry/`.
- `--lenses` (padrão as oito), `--cases`, `--group antigo|novo|e01`, `--reps`, `--model` (padrão `claude-sonnet-4-6`),
  `--lang pt-BR|en` (língua da prosa da saída; padrão pt-BR), `--out <pasta>`, `--root <pasta>` (raiz com `catalog/` e `agents/`).
- **Prompt:** system = corpo do agente da lente (frontmatter cortado) + sinais do catálogo daquela lente + contrato de saída;
  user = o caso com número de linha. Sem ferramentas nem arquivos: tudo vai na conversa.
- **Backend**, nesta ordem: `ANTHROPIC_API_KEY` (Messages API, custo estimado pela tabela de preços; sobrescreva com
  `RICHER_UX_PRICE_IN` e `RICHER_UX_PRICE_OUT`, US$ por milhão de tokens) ou `claude -p` headless (sem ferramentas, MCP nem
  settings; custo e tokens vêm do JSON de `--output-format json`, campo `total_cost_usd`). `CLAUDE_BIN` aponta o binário; `ANTHROPIC_BASE_URL` troca o endpoint (os testes usam um servidor falso).
- **Memória:** as chamadas são sequenciais; com a memória livre abaixo de `RICHER_UX_MIN_MEM_GB` (padrão 0,8) o runner
  espera 30 s antes de abrir o próximo `claude -p`.
- **Saída** em `evals/runs/<timestamp>/` (ignorada pelo git): uma resposta e um `.meta.json` por chamada, `run.json`,
  `score.json` e `score.md`. Nada disso é commitado.

O runner injeta catálogo e lente no prompt porque roda sem ferramentas; o agente real lê os mesmos arquivos. O que **não**
é medido aqui: o design system real do projeto avaliado e qualquer coisa que dependa do app rodando (isso é a simulação).

## Alvo do gate

A revisão é informativa até a eval mostrar, em **3 repetições, recall >= 0,85 e precisão >= 0,80** na união. Só então o
P0 pode bloquear (exceção definida no perfil `core-fiscal`, com evidência C3 ou mais). `score.mjs` imprime o veredito:
com menos de 3 repetições o resultado é "inconclusivo".

## Medição de baseline (baseline de prompt único: versão anterior desta skill, antes da divisão em lentes)

Antes da divisão em lentes, um único agente com um prompt monolítico revisava a tela inteira. Esses números são a
referência para a primeira medição por lentes, não a meta. 20 casos (C01 a C20), `claude-sonnet-4-6`, três repetições.
A repetição 3 parou no C16 (C16 a C20 não rodaram), então os números por grupo usam as repetições
completas. Média ± desvio amostral entre repetições.

| Grupo | Repetições | Recall | Precisão | Controles limpos |
|---|---|---|---|---|
| Antigos (C01-C10) | 3 | 0,944 ± 0,096 | 1,000 ± 0 | C08 limpo 3/3 |
| Novos (C11-C20) | 1 e 2 (completas) | 1,000 ± 0 | **0,317 ± 0,023** | **1/4 e 0/4** |
| Sutis (C11-C16) | 3 (C16 só em 1 e 2) | 1,000 ± 0 | 0,461 ± 0,036 | n/a |
| Todos | 1 e 2 | 0,938 ± 0,088 | 0,634 ± 0,047 | 2/5 e 1/5 |

- Os 6 defeitos sutis foram achados em todas as repetições. O recall perdido nos antigos é uma resposta do C07 sem bloco
  JSON válido na repetição 2, não defeito não visto.
- **A precisão dos novos é 0,32, não 1,0:** 32 achados P0/P1 fora do gabarito em 100. Pela regra do eval todos contam
  como falso alarme. Mas 14 dos 16 pares (caso, ID) distintos apontam **defeito real que o autor dos casos não tinha
  plantado** (lista sem vazio, remoção sem confirmação, campo obrigatório sem marca, seleção só por cor, botão sem trava de
  clique duplo e outros). Só dois alarmes eram duvidosos. O agente estava mais atento que o autor. O número que vale é o
  do gabarito fechado; creditar os defeitos reais depois de ver o resultado seria mexer no gabarito.
- **Controles:** só o C17 ficou limpo (2 de 3 vezes). C18, C19 e C20 **não eram controles limpos de verdade**: tinham
  defeitos que o autor não percebeu ao escrevê-los. A lição é de autoria: um controle limpo precisa ser revisado por
  alguém além do autor antes de entrar no gabarito.
- O gabarito não foi alterado depois da primeira rodada. O 3.2.6 (C16) foi achado como `UX-A11Y-8` nas 2 repetições.
- Medição ainda anterior (1 repetição, 10 casos antigos): recall 1,0 (18/18), precisão 0,947 (18/19); com o falso alarme
  do C08 reconhecido como defeito real do controle, precisão 1,0.

O que muda na medição por lentes, para ler a comparação com cautela: o catálogo mudou e ganhou sinais novos; as lentes
recebem só os sinais delas; a regra de evidência rebaixa P0/P1 sem evidência; e a precisão por lente e a da união
não são a mesma quantidade que a do agente único.

## Medição 0.1.0 (parcial)

**Situação: medição incompleta e não válida para o gate.** Das 168 chamadas de uma repetição (21 casos x 8 lentes), só 2 chamadas válidas do E01 existem (L1 e L2). O gate continua informativo (exige 3 repetições completas, recall >= 0,85 e precisão >= 0,80 na união). Os números abaixo descrevem só o que rodou; não se comparam com o baseline de prompt único e não justificam mudar prompt ou catálogo. Não há recall nem precisão por lente nesta versão.

**Escopo medido.** Modelo `claude-sonnet-4-6`, backend `claude -p` headless (sem chave de API), 1 repetição, prompts e gabarito sem alteração depois da primeira rodada. Caso E01 apenas, lentes L1 e L2. Não rodaram: L3 a L8 no E01 (L3 e L4 falharam por queda do backend, as demais não chegaram a rodar) e todos os casos C01 a C20 (a rodada de lentes caiu por limite de uso, rede e memória e não foi relançada: duas tentativas de rodada completa falharam em 166 de 168 chamadas; as duas únicas chamadas válidas de C01 ficaram fora da pontuação por serem uma amostra isolada). A rodada do E01 foi interrompida pelo sistema por pouca memória livre.

| Lente | Casos | Recall (E01) | Precisão P0/P1 | Severidade igual | US$ | Tokens (entrada com cache / saída) | Minutos |
|---|---|---|---|---|---|---|---|
| L1 (generalista) | E01 | 0,667 (4/6; perdeu UX-NORM-4 e UX-COPY-3) | 0,667 | 0,750 | 0,248 | 19.428 / 14.575 | 3,4 |
| L2 | E01 | 1,000 (itens da L2) | 0,667 | 1,000 | 0,273 | 9.183 / 16.452 | 4,4 |
| L3 a L8 | não medidas | | | | | | |
| União (L1 + L2) | E01 | 0,857 (6/7) | 0,600 | 0,833 | 0,522 | 28.611 / 31.027 | 7,8 |

Média e desvio: não se aplicam (1 repetição, desvio 0). Controles limpos: não medidos (C08 e C17 a C20 não rodaram).

**Ablação do E01 (lentes contra lentes + simulação), com 2 lentes.** Lentes (L1 + L2): recall 0,857, precisão 0,600. Lentes + simulação: recall 1,000, precisão 0,600. Só a simulação achou o UX-COPY-3, item da L6, que ainda não rodou; esse ganho pode desaparecer quando a L6 rodar. **O UX-NORM-6 (marcado `sim_only`) foi achado a partir do código por L1 e por L2** (registrado como `bonus`): neste fixture reconstruído o sinal é legível no código, então ele não demonstra ganho exclusivo da simulação. A simulação confirmou, com rastro de rede e screenshots, o UX-NORM-6, o UX-NORM-4 e o UX-DADOS-6, e achou ainda UX-FLUXO-8, UX-NORM-1, UX-DADOS-4 e UX-COPY-3 (estes quatro em P2).

**Custo.** Medido: US$ 0,25 a 0,27 e 3,4 a 4,4 minutos por chamada no E01 (a saída tem 6 a 8 mil tokens; nos casos curtos C01 a C10 as chamadas custaram cerca de US$ 0,10 a 0,18 e 90 a 120 s). Projeção de uma repetição completa (168 chamadas): cerca de US$ 20 a 28 e 4 a 5 horas, em sequência. Três repetições: cerca de US$ 60 a 84. Uma nova rodada depende de autorização de orçamento.

**Simulação.** Dirigida por um agente condutor (seguindo o prompt de `ux-persona-sim`), não pelo runner automático. 7 execuções do harness somente leitura, persona P-1 do fixture, modos normal e caçador de falhas misturados, perturbações pressa e interrupção cobertas só em parte (o teto de 12 passos não foi aplicado estritamente em todas as células), sem URL direta e sem ler o código do app nem o gabarito do E01 antes de terminar. Playwright 1.64.0 fora do repo. Achados todos sintéticos (C1). Um agente condutor é mais tolerante que um humano; o resultado é pré-voo, não prova.

**Ressalvas.**
- 2 lentes de 8 e 1 caso de 21: nada aqui é média de grupo, e a precisão de 0,60 a 0,67 vem de 1 caso (alguns alarmes P0/P1 fora do gabarito, que podem ser defeitos reais não plantados; o gabarito não foi editado).
- O runner anterior contava chamada falha como resposta vazia (zero acerto), o que invalidou a primeira rodada. Corrigido no runner (retry com espera longa, `--resume`, falha fora do denominador, rodada marcada parcial e inválida); os números acima já usam esse score.
- O custo vem de `total_cost_usd` do `claude -p` e pode não corresponder à cobrança real da assinatura.
- O E01 é um caso sintético.

**Para retomar a medição:** autorizar orçamento (cerca de US$ 28 por repetição completa), manter memória livre >= 1,5 GB, rodar `node evals/run.mjs --max-usd <teto> --resume --out <pasta>` e depois `node evals/score.mjs --score <pasta> --sim <achados>`.

## Higiene

Todos os casos são sintéticos e o E01 é um caso sintético: nenhum nome, valor, rota ou componente de um
sistema real. A simulação grava rastro e screenshots **fora** do repo; só os achados no contrato entram numa pasta
`--sim`. Antes de commitar mudanças aqui, rode `npm run hygiene`. O código de `evals/cases/` está sob a licença MIT (ver `LICENSE-docs`).
