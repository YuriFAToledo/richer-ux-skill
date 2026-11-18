# Consolidação e severidade

O consolidador (`ux-consolidator`) lê `_collect.md`, as seções das lentes e o rastro da simulação, e escreve
`REPORT.md` (narrativa para reunião) e `KANBAN.md` (lista plana ordenada) em `docs/ux-review/{run_id}/`.

## Deduplicação

Por (local, defeito), guardando quantas lentes ou personas acharam cada um. Singleton não é descartado.

## Severidade

A severidade é dada por um juiz cego à origem, não pelo agente que achou (agentes inflam).

| Sev. | Critério objetivo |
|---|---|
| **P0** | (a) a tarefa principal do job não se conclui, reproduzido; (b) a tela induz a erro de negócio com dinheiro, dado fiscal ou ação irreversível (mostra total incompleto como completo, grava sem a etapa de aprovação); (c) perde trabalho ou destrói sem confirmar nem permitir desfazer; (d) estado que mente: carregando eterno sem saída, progresso inventado numa operação que orienta decisão, sucesso exibido numa falha; (e) bloqueio WCAG nível A para quem existe no público; (f) regra bloqueante do perfil da casa |
| **P1** | a tarefa sai, mas com atrito alto, risco de erro ou custo escondido (um clique dispara operação pesada sem aviso) |
| **P2** | atrito menor, inconsistência, carga cognitiva evitável |
| **P3** | polimento |

## Confiança (separada da severidade)

| Nível | Significado |
|---|---|
| C1 | singleton sintético |
| C2 | reproduzido em 2 ou mais lentes, personas, rodadas ou modelos |
| C3 | medido ou determinístico |
| C4 | confirmado por usuário real |

## Regra de evidência

- P0 ou P1 sem evidência reproduzível (tela, rastro ou medição, confiança C2 ou mais; ou C3 determinístico) **cai
  para P2**.
- P0 exige ainda o critério (a) a (f) nomeado.
- P0 só sintético e singleton **cai para P1** até reproduzir.

## Destino do achado

- **P0**: o `ux-criteria-writer` redige um UXA novo e o ciclo reabre uma vez (sem recursão).
- **P1 a P3**: cartão no `KANBAN.md` já com critério Dado/Quando/Então e a verificação.
- **Achado confirmado (C2 ou mais)**: célula de regressão da simulação.
- **Pergunta de regra ou de conceito**: vai ao humano, nunca vira cartão.

Formato do achado: `schemas/finding.schema.json`; cabeçalho do relatório: `schemas/report-frontmatter.schema.json`.
