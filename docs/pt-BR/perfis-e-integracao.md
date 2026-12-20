# Perfis e integração

Esta skill foi feita para ser adotada por um pipeline de entrega (qualquer um) sem que o pipeline precise copiá-la.

## Perfil padrão e perfil da casa

`profiles/default.json` define níveis, lentes por nível, modificador de risco, gates por perfil e prazos. Quem adota
cria um **perfil da casa** por cima, com regras extras e overrides, sem editar o padrão. `profiles/example-house.json`
mostra o mecanismo com HOUSE-1 a HOUSE-3, regras de exemplo de um perfil da casa (opinião de design, não consenso).

Resolução: valores do perfil da casa sobrescrevem os do padrão; listas de regras extras são somadas; a severidade de
uma regra da casa que vire P0 usa o critério (f) da tabela de severidade.

## Gates por perfil e nível

| Perfil | N1 | N2 | N3 |
|---|---|---|---|
| `poc` | informativo; Etapa 0, L5 e L6 | informativo | informativo |
| `product` | P0 bloqueia se confiança C3 ou mais, ou se confirmado | P0 bloqueia | P0 bloqueia; P1 em fluxo principal exige aceite do dono |
| `core-fiscal` | P0 bloqueia; L2 e L8 obrigatórias; censo humano antes da release | idem N1 mais regras de N2 | idem N2 mais regras de N3 |

## Fase de gate informativo

**O gate começa informativo em todos os perfis.** "Bloqueia" só passa a valer depois que a eval da skill atingir
recall de pelo menos 0,85 e precisão de pelo menos 0,80, em 3 repetições. Exceção: o perfil `core-fiscal` com
evidência de confiança C3 ou mais (estado que mente ou erro de negócio medido) pode bloquear desde já.

## Como um pipeline adota

1. **Fixe a versão por tag.** Instale com `/plugin marketplace add YuriFAToledo/richer-ux-skill#v0.1.0`. Atualizar é
   decisão explícita, não efeito colateral.
2. **Perfil da casa por cima.** Mantenha o perfil num repositório seu e aponte o pipeline para ele; não altere
   `profiles/default.json` num fork.
3. **Ponto de encaixe.** Antes da implementação: Etapa 0, job, jornada, UXA, confirmação, e os UXA confirmados entram na
   spec como critérios de aceite. Depois da implementação e dos testes verdes: coleta, lentes, simulação e
   consolidador, antes da revisão final e do PR.
4. **Destino dos achados.** P0 reabre o ciclo uma vez; P1 a P3 viram cartões do quadro da equipe a partir do
   `KANBAN.md`.
5. **Comece informativo.** Publique o relatório no PR sem bloquear, meça a taxa de acerto, e só então ligue o bloqueio.
6. **Sem duplicar o que existe.** Revisor de design system continua cuidando de tokens e componentes; linter de UX roda
   uma vez na coleta e vale como evidência determinística; teste de clique existente recebe os UXA com verificação e2e.

## Idioma

Prompts em inglês; `--lang pt-BR|en` define a língua da saída dos agentes. O catálogo é bilíngue como dado.
