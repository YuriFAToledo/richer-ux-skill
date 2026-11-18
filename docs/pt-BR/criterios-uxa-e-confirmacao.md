# Critérios UXA e confirmação humana

Antes do código, a skill transforma o trabalho do usuário em critérios de aceite de UX verificáveis.

## Job e jornada (agente `ux-journey`)

1. **Job statement** sem solução: verbo, objeto e contexto ("conferir o saldo por cliente antes de fechar o mês").
2. **Job map curto** (etapas listadas em `skills/richer-ux/stages/10-journey.md`), só com as
   etapas que a tela toca. As esquecidas (confirmar, monitorar, modificar) são onde ferramenta interna costuma falhar.
3. **Outcomes** por etapa: direção, métrica e objeto ("minimizar o tempo de espera sem saber se travou").
4. **Mapa de jornada**: `Etapa | Faz | Precisa | Emoção −2..+2 | Dor | Oportunidade`, com a etapa crítica destacada.
5. Toda afirmação traz origem (`fala:`, `dado:`, `log:`) ou é marcada `suposição`. Suposição que muda a tela vira
   pergunta.
6. **Custo da ação** em cada passo: tempo, carga em sistema externo, reversibilidade. Operação cara escondida atrás de
   um clique inocente é a falha mais comum que a jornada não registra.

## Formato do critério (UXA)

Testável por quem não leu a jornada:

```
UXA-n · etapa do job / outcome · sinal(is) que previne · Dado / Quando / Então
      · verificação: e2e | inspeção | célula de simulação | medição
      · status: hipótese | confirmado por <quem> em <data>
```

Regras:

- um UXA cita ao menos um sinal do catálogo (`catalog/signals.json`);
- "fácil de usar" não é critério;
- regra de negócio não é UXA: a pergunta vai ao humano;
- quem redige o critério (`ux-criteria-writer`) é um agente separado de quem achou o problema.

O formato estruturado está em `schemas/criterion.schema.json`.

## IA calibra, humano confirma

```
dado real ─► ux-journey monta job, jornada e UXA ─► pacote de confirmação ─► humano
      confirma / edita / recusa cada item ─► UXA "confirmado" entra na spec como critério de aceite
      sem resposta no prazo ─► UXA entra como "hipótese"
```

- **Quem confirma**: N1, o usuário-chave; se o cliente não estiver disponível, quem o entrevistou, **citando a fala
  ou o dado de origem**. N2, o responsável do produto e o do cliente. N3, PM ou pesquisador de UX. Nunca o agente que
  escreveu nem quem implementa.
- **Como**: um pacote autocontido numa tela (job, etapa crítica, UXA), com confirmar, editar ou recusar por item.
  Neste repositório o pacote é o arquivo `CONFIRMATION.md`, com o campo `confirmed_by`.
- **Prazo**: até 2 dias úteis. Depois disso a pendência sobe para o dono da demanda.
- **Sem confirmação**: o UXA vira teste, mas a reprovação dele vale no máximo P2 e não bloqueia; a jornada fica
  marcada "não confirmada" no relatório. Isso impede que a IA vire dona do critério por silêncio.

## O que nunca se simula

"Eles precisam disso?", qual regra de negócio vale, o que acontece numa exceção do negócio, satisfação. A skill
devolve um roteiro de conversa para a pessoa real.

## Walkthrough sintético sobre a spec (N2 e N3)

Antes do código, personas percorrem a spec em modo caçador de falhas ("onde um humano hesitaria?"). Isso pega modelo
mental errado e tarefa sem cobertura; o achado vira UXA novo ou pergunta.
