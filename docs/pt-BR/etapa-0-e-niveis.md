# Etapa 0 e níveis

A Etapa 0 roda em toda demanda que cria ou altera uma tela. É barata e decide quanto rigor o resto da esteira usa.
Um agente (`ux-audience`) lê sinais do repositório e da demanda, responde o que puder e pergunta só o que faltar
(até 4 perguntas, opção recomendada primeiro). A saída é `00-audience.md`: nível, modificador de risco, população
nomeada e fontes de dado real para as personas.

## Perguntas (só as que os sinais não respondem)

1. Quantas pessoas usam esta tela e quantos papéis diferentes? (até 10 / 10 a 200 / mais de 200 ou desconhecido)
2. Dá para falar com elas esta semana? (sim, por nome / com esforço / não, são anônimas ou externas)
3. Algum passo mexe com dinheiro, dado fiscal, dado de terceiros ou é irreversível?
4. Que dado real existe sobre o uso? (entrevista ou fala, chamados, logs ou telemetria, nada)

## Sinais que o agente lê antes de perguntar

Multi-tenant ou tenant único; rota interna ou pública; papéis em tabela de perfis ou em política de acesso;
contagem de usuários ativos; entrevistas e notas da demanda; caminhos de código que lidam com dinheiro; escrita em
sistema externo; telemetria existente.

## Níveis

| Nível | Público | Exemplo |
|---|---|---|
| **N1 Departamental** | até 10 pessoas, 1 a 2 papéis, conhecidas por nome e acessíveis | Time de controladoria usando uma conciliação |
| **N2 Interno multi-área** | 10 a 200 pessoas, vários papéis, acessíveis com esforço | Painel interno usado por Fiscal, Financeiro e TI |
| **N3 Escalado** | mais de 200, B2B multi-cliente ou B2C, anônimas ou caras de recrutar | Produto vendido a várias empresas |

## Modificador de risco

Independe do nível. Se a tela mexe com dinheiro, dado fiscal, escrita em sistema externo ou ação irreversível:

- a lente de Ação e erro (L2) é obrigatória;
- a lente de Dados (L8) entra quando há número de conferência;
- o P0 bloqueia em qualquer nível (respeitada a fase de gate informativo, ver `perfis-e-integracao.md`).

Isso evita o paradoxo de dar rigor leve à tela de duas pessoas que grava no sistema externo.

## O que cada nível roda

| Etapa | N1 | N2 | N3 |
|---|---|---|---|
| Etapa 0 | sim | sim | sim |
| Job e jornada | job statement e 3 a 6 etapas | mapa completo com dores e outcomes | mapa por segmento |
| Critérios UXA | 5 a 10 | 10 a 20 | 15 a 30 por fluxo |
| Quem confirma | usuário-chave (ou quem o entrevistou) | responsável do produto e do cliente | PM ou pesquisador de UX |
| Walkthrough sintético na spec | não | 2 personas, modo caçador de falhas | matriz de 4 a 6 personas por 3 perturbações |
| Lentes depois do código | L4, L5, L6 (+L2, L8 com risco) | L1, L2, L4, L5, L6, L7 (+L8) | L1 a L8, L1 em 2 modelos |
| Simulação no app | 1 persona por pessoa real, 2 perturbações | 2 a 4 personas, 2 a 3 perturbações | 6 a 10 personas estratificadas, 3 perturbações, 2 modelos |
| Humano real | censo: 15 a 30 min com cada usuário | 3 a 4 pessoas por papel antes da release | 5 por segmento por rodada, mais teste A/B |
| Sustentação | trimestral e por gatilho | mensal e por gatilho | por release, por gatilho e por métrica |
| Custo estimado* | cerca de 0,3 a 0,6 M tokens | cerca de 1 a 2 M tokens | cerca de 3 a 6 M tokens |

\* Ordem de grandeza. A primeira rodada da eval mede o custo real e substitui esta linha. A simulação é o item mais
caro (cerca de metade do total em N2 e N3). Os perfis de `profiles/default.json` guardam a tabela como dado.
