# Richer-UX-skill

Revisão de UX e de jornada do usuário para o Claude Code. Entende quem usa, transforma o trabalho em critérios de
aceite de UX testáveis, avalia o app real por lentes independentes e por usuários sintéticos, e reavalia ao longo do
tempo. Tudo termina em critério de aceite ou cartão, nunca em opinião solta.

[English](README.md) · Português (fonte)

> **Status: gate informativo até a eval atingir o alvo.** A skill produz relatório e cartões, mas não bloqueia
> entrega até que a avaliação da própria skill alcance recall de 0,85 e precisão de 0,80 em 3 repetições.
> Veja `docs/pt-BR/perfis-e-integracao.md`.

## O que é e o que não é

**É**: um plugin do Claude Code com agentes, comandos e um catálogo bilíngue de sinais de UX, que cobre antes do
código (jornada e critérios), depois do código (lentes e simulação) e a sustentação.

**Não é**:

- revisor de design system (tokens, componentes, espaçamento);
- linter: checagens determinísticas entram como evidência pré-coletada;
- substituto de usuário real: achado sintético sai rotulado "sintético, confirmar", e a skill nunca conclui que um
  problema não existe só porque os agentes não o acharam;
- decisor de regra de negócio: pergunta de regra vai ao humano;
- crítica de estética: bonito ou feio não é achado; atrito, erro e tarefa não concluída são.

A origem do catálogo é a prática de engenharia da Kavex; nada específico da casa está neste repositório.

## Visão geral

```
                 ETAPA 0: ENTENDER O USUÁRIO  (sempre; barata)
                 público + risco  ──►  nível N1 | N2 | N3
                          │
   ANTES DO CÓDIGO        ▼
   job (JTBD) ─► mapa de jornada ─► critérios UXA ─► [humano confirma] ─► spec / tarefas
                          │                       (walkthrough sintético sobre a spec em N2/N3)
   DEPOIS DO CÓDIGO       ▼
   coleta determinística (linter de UX, axe, contraste, tempos)
          │
          ├─► lentes independentes (1 agente por lente, sem ver as outras) ─┐
          └─► simulação de usuários no app real (rastro + captura)  ────────┤
                                                                            ▼
                         consolidador: dedup, severidade P0–P3, confiança C1–C4, regra de evidência
                                   │                 │                  │
                                 P0 ─► novo UXA,   P1–P3 ─► KANBAN     achado confirmado ─► célula de
                                 reabre o ciclo     (critério pronto)   regressão (persona×perturbação×tarefa)
   SUSTENTAÇÃO
   calendário por nível · reclamação · métrica piorou · mudança grande ─► mesma esteira, com "drift"
```

## Níveis e modificador de risco

| Nível | Público | Rigor |
|---|---|---|
| **N1 Departamental** | até 10 pessoas, acessíveis | jornada curta, 5 a 10 critérios, lentes L4, L5, L6, censo humano |
| **N2 Interno multi-área** | 10 a 200 pessoas | mapa completo, 10 a 20 critérios, lentes L1, L2, L4 a L7 |
| **N3 Escalado** | mais de 200 ou anônimas | mapa por segmento, L1 a L8, simulação estratificada |

**Modificador de risco**, independente do nível: se a tela mexe com dinheiro, dado fiscal, escrita em sistema externo
ou ação irreversível, a lente de Ação e erro (L2) é obrigatória, a de Dados (L8) entra quando há número de conferência
e o P0 bloqueia em qualquer nível (depois da fase informativa). Detalhes em `docs/pt-BR/etapa-0-e-niveis.md`.

## As 8 lentes

L1 Heurísticas · L2 Ação e erro · L3 Carga cognitiva · L4 Jornada e fluxo · L5 Estados · L6 Linguagem ·
L7 Acessibilidade (WCAG 2.2 AA) · L8 Dados e números. Cada sinal do catálogo tem uma lente dona; cada lente roda
isolada das outras. Veja `docs/pt-BR/lentes.md` e `catalog/lenses.json`.

## Simulação com guardas

Personas ancoradas em dado e sorteadas em código, matriz persona × perturbação × tarefa, modo "caçador de falhas"
contra o otimismo dos modelos, navegação somente leitura (escrita bloqueada por padrão), rastro como evidência e todo
achado rotulado `sintético · confirmar com usuário real`. A abordagem de usuários sintéticos é uma **tese em
avaliação**: só continua na skill se a eval mostrar ganho. Veja `docs/pt-BR/simulacao.md`.

## Severidade e confiança

- **P0** só com critério objetivo nomeado: (a) tarefa principal não conclui; (b) induz a erro de negócio com dinheiro,
  dado fiscal ou ação irreversível; (c) perde ou destrói trabalho sem confirmar; (d) estado que mente; (e) bloqueio
  WCAG nível A; (f) regra bloqueante do perfil da casa. P1 a P3 por atrito.
- **Confiança** separada: C1 singleton sintético · C2 reproduzido · C3 medido ou determinístico · C4 confirmado por
  usuário real.
- **Regra de evidência**: P0 ou P1 sem evidência reproduzível cai para P2; P0 só sintético e singleton cai para P1.

Veja `docs/pt-BR/consolidacao-e-severidade.md`.

## Instalação

```
/plugin marketplace add YuriFAToledo/richer-ux-skill
/plugin install richer-ux-skill@richer-ux-skill
```

Para fixar a versão (recomendado em pipelines), use a tag:

```
/plugin marketplace add YuriFAToledo/richer-ux-skill#v0.1.0
/plugin install richer-ux-skill@richer-ux-skill
```

## Comandos

| Comando | Quando | O que faz |
|---|---|---|
| `/ux-journey` | antes do código | Etapa 0, job, jornada, critérios UXA e pacote de confirmação |
| `/ux-review` | depois do código | coleta, lentes, simulação e consolidação em `REPORT.md` e `KANBAN.md` |
| `/ux-sustain` | sustentação | reavaliação por calendário ou gatilho, com drift |

Todos aceitam `--lang pt-BR|en` (padrão pt-BR) para a língua da saída. Os prompts são em inglês.

## Perfis

`profiles/default.json` define níveis, lentes por nível, modificador de risco, gates (`poc`, `product`, `core-fiscal`)
e prazos. Cada equipe cria um **perfil da casa** por cima, com regras extras e overrides, sem editar o padrão;
`profiles/example-house.json` mostra o mecanismo. Veja `docs/pt-BR/perfis-e-integracao.md`.

## Exemplo

Um exemplo ponta a ponta sintético (Etapa 0, 5 critérios, 3 achados, persona sintética e `KANBAN.md`):
`examples/expense-approval.pt-BR.md`.

## Desenvolvimento

```
npm test            # testes (node --test)
npm run check       # catálogo, i18n e sincronia das traduções
npm run hygiene     # varredura de termos proibidos
npm run eval:dry    # eval em modo seco, com teto de custo
```

Zero dependências. Node 22. Contribuição: `docs/pt-BR/contribuindo.md` (uma peça só entra se a eval justificar).

## Licenças

Código, prompts (`agents/`, `skills/`, `commands/`), schemas, perfis e scripts: [MIT](LICENSE). Catálogo, documentação, exemplos, READMEs, o gabarito da eval: [CC BY 4.0](LICENSE-docs), que lista o escopo exato. Os casos da eval (`evals/cases/`, código `.tsx`) são [MIT](LICENSE).
Fontes bibliográficas são citadas só por referência em `catalog/sources.md`; nenhum trecho de obra de terceiros é
reproduzido.
