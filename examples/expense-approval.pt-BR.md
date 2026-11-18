# Exemplo ponta a ponta: aprovação de reembolsos em lote

Exemplo genérico e sintético. A tela hipotética é uma fila de reembolsos de despesa: quem aprova marca vários itens e
os aprova ou rejeita de uma vez. Nenhum dado, nome ou valor é real.

---

## 1. Etapa 0: o que ela decidiria

| Sinal | Valor | Origem |
|---|---|---|
| Quem usa | cerca de 40 pessoas que aprovam, em 3 papéis (gestor de equipe, financeiro, auditoria) | spec e política de acesso |
| Acesso | alcançáveis com esforço, por intermédio de um responsável de área | notas da demanda |
| Frequência | semanal, com pico às sextas antes do corte da folha | spec |
| Dinheiro ou fiscal | sim: a aprovação gera o arquivo de pagamento | caminho de código financeiro |
| Escrita externa | sim: a aprovação envia o lote ao sistema de pagamentos e a rejeição envia e-mail | rotas do backend |
| Dado real para persona | citações de entrevista, log de acesso das sextas | notas da demanda |

**Decisão: N2 Interno multiárea + modificador de risco** (há dinheiro, escrita externa e e-mail irreversível). Roda:
mapa de jornada completo, com 10 a 20 UXA confirmados pelo dono do produto e pelo dono da área (o exemplo mostra 5);
walkthrough sintético sobre a spec com 2 personas em modo caçador de falhas; lentes L1, L2, L4, L5, L6, L7 e, pelo
risco, L8; simulação com 2 personas sorteadas e 3 perturbações; validação com 3 a 4 pessoas por papel antes do
lançamento. Perfil de gate: `product` (informativo na fase atual).

Job statement: *aprovar de uma vez as despesas válidas da semana e devolver as que fogem da política, antes do corte
da folha.* Etapa crítica: **selecionar e confirmar o lote** (um lote errado sai no arquivo de pagamento).

---

## 2. Cinco critérios UXA

```
UXA-1 · Localizar / fila vazia diz o que fazer · UX-EST-1
  Dado nenhum reembolso pendente, Quando a pessoa abre a fila, Então vê "Nada esperando aprovação" e um atalho
  para o histórico, e a barra de lote não aparece.
  verificação: e2e · status: confirmado pelo dono do produto

UXA-2 · Executar / aprovar o lote mostra andamento e resultado · UX-NORM-2
  Dado 12 reembolsos marcados, Quando a pessoa clica em "Aprovar", Então a barra mostra "Aprovando 12 reembolsos",
  o botão fica desabilitado e, ao fim, aparece quantos foram aprovados no mesmo lugar do clique.
  verificação: e2e · status: confirmado

UXA-3 · Rejeitar / nunca rejeitar sem confirmar · UX-FLUXO-1
  Dado 3 reembolsos marcados, Quando a pessoa clica em "Rejeitar", Então um diálogo cita os 3 itens e pede o motivo;
  depois de confirmar, "Desfazer" fica disponível por 10 segundos antes do e-mail sair.
  verificação: e2e · status: confirmado

UXA-4 · Confirmar / falha parcial nunca vira sucesso · UX-EST-3
  Dado 1 de 12 reembolsos recusado pelo sistema de pagamentos (comprovante ausente), Quando a tela renderiza o
  resultado, Então mostra "11 aprovados, 1 não aprovado" com o item, a causa e o caminho para corrigi-lo.
  verificação: e2e com falha simulada · status: confirmado

UXA-5 (novo, nasceu de um achado da simulação) · Modificar / trocar o filtro não deixa seleção escondida
  Dado reembolsos marcados, Quando a pessoa troca o filtro de equipe, Então a seleção dos itens que saíram da lista é
  limpa, ou a barra diz "3 marcados, 3 fora do filtro", e o botão só age no que está visível.
  verificação: célula de simulação (memória curta) + e2e · status: hipótese, aguardando confirmação
```

Observação de cobertura preventiva: um critério anterior tratava a seleção só dentro de uma página da lista; a jornada
não registrou o que acontece com a seleção quando **o recorte muda**. Por isso o passo "o que a ação vai atingir"
existe na jornada.

---

## 3. Três achados das lentes

| Lente | Sinal | Sev. · Conf. | Local e evidência | Critério de correção |
|---|---|---|---|---|
| L2 Ação e erro | `UX-FLUXO-1` | **P1 · C3** | Na barra de lote, "Rejeitar selecionados" fica logo abaixo de "Aprovar selecionados", no mesmo estilo sólido; o tratador chama a rejeição direto, sem diálogo e sem desfazer, e o e-mail para quem pediu o reembolso sai na hora. Candidato a P0 pelo sinal; mantido em P1 porque a spec permite reabrir um item rejeitado no mesmo dia. | Dado 3 itens marcados, Quando a pessoa rejeita, Então um diálogo cita os itens e pede o motivo, e há "Desfazer" antes do envio. |
| L6 Linguagem | `UX-COPY-3` | **P1 · C2** | O mesmo objeto é "reembolso" no título, "solicitação" na barra ("Aprovar 3 solicitações") e "despesa" no e-mail de confirmação; o verbo do botão é "Aprovar" na lista e "Confirmar" no detalhe. | Um termo ("reembolso") e um verbo ("Aprovar") em todas as telas e no e-mail. |
| L8 Dados | `UX-DADOS-4` | **P2 · C2** | A coluna "Valor" está alinhada à esquerda, com 1 ou 2 casas conforme a linha (`12,5`, `130`) e sem moeda; o total marcado no rodapé repete o problema. | Alinhar à direita, 2 casas fixas e moeda no cabeçalho da coluna. |

Um quarto problema (trocar o filtro de equipe mantém marcados itens que saíram da lista, e a barra continua dizendo
"Aprovar 3 reembolsos") **não foi achado por nenhuma lente** lendo o diff: só a simulação o viu, pela captura de tela
depois de ir ao detalhe e voltar. É o argumento da eval para a simulação existir (ablação lentes × lentes + simulação).

---

## 4. Persona sintética

```yaml
id: P-1
ancorada_em: pessoas que aprovam (citações da entrevista; log de acesso das sextas)
papel: gestor financeiro que aprova reembolsos da equipe
objetivo: zerar a fila da semana e aprovar de uma vez os reembolsos válidos
restricoes: aprova às sextas antes do corte da folha; tem cerca de 15 minutos para a fila inteira
familiaridade: baixa
ferramentas: navegador desktop, PDF da política de despesas
ponto_de_partida: lista de pendentes, equipe já escolhida
tracos_sorteados:            # sorteio em código (scripts/sample-personas.mjs, semente 7), não por temperatura
  familiaridade: baixa
  conferencia_de_comprovante: minuciosa
  le_dica_de_foco: nao
  prefere_teclado: nao
perturbacoes: [desconfianca, memoria-curta]
restricoes_do_agente: sem ler código nem DOM oculto, sem URL direta, escrita bloqueada
modo: caçador de falhas — registre onde hesitaria, o que não entendeu e onde desistiria
rotulo: sintético · confirmar com usuário real
```

Rastro relevante (resumo): tarefa "aprovar os válidos de duas equipes" → marcou 3 itens da equipe A → abriu o detalhe
de um deles e voltou → trocou o filtro para a equipe B → a barra seguia dizendo "Aprovar 3 reembolsos" e nenhum item
da lista estava marcado. Hesitação registrada: "não sei quais três ele vai aprovar; os que vejo não estão marcados".

---

## 5. Trecho do KANBAN.md

```markdown
# KANBAN — ux-review 2026-02-12-0910 · aprovacao-de-reembolsos · N2+risco · perfil product

| # | Sev | Conf | Título | Lente/origem | Critério de aceite | Verificação |
|---|-----|------|--------|--------------|--------------------|-------------|
| 1 | P1 | C3 | Trocar o filtro de equipe deixa itens escondidos marcados ("Aprovar 3") | Simulação P-1 × memória-curta | UXA-5 | célula P-1×memória-curta + e2e |
| 2 | P1 | C3 | "Rejeitar selecionados" age na hora, sem confirmação e sem desfazer | L2 Ação e erro | UXA-3 | e2e |
| 3 | P1 | C2 | Reembolso, solicitação e despesa para o mesmo objeto; Aprovar × Confirmar | L6 Linguagem | um termo, um verbo | inspeção |
| 4 | P2 | C2 | Valores sem alinhamento, casas variáveis e sem moeda | L8 Dados | direita, 2 casas, moeda | inspeção |
| 5 | P2 | C1 | "Aprovar" desabilitado sem motivo quando há item sem comprovante | Simulação P-1 × desconfiança | motivo visível ao lado | inspeção |

Sem P0. Jornada: confirmada (UXA-5 em hipótese até o dono do produto responder).
Roteiro da validação com pessoas (3 a 4 por papel): itens 1, 2 e 5, observados numa sexta de aprovação, sem pergunta indutora.
```
