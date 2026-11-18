# Simulação de usuários sintéticos

> Status: **tese em avaliação.** A simulação existe nesta skill para achar o que a leitura de código e de captura
> estática não acha, e só permanece se a eval mostrar ganho em ablação (ver `contribuindo.md`).

O protocolo, com as guardas:

1. **Portão de proporcionalidade.** Com população pequena e acessível (N1), o humano é um censo barato. O sintético é
   pré-voo e regressão, não evidência de que funciona.
2. **Personas por dado, não por temperatura.** Persona = papel, objetivo, restrições, familiaridade, ferramentas e
   ponto de partida. N1: uma persona por pessoa real, ancorada no que ela disse. N2 e N3: distribuição de traços
   declarada a partir de dado real e **sorteada em código** (`scripts/sample-personas.mjs`, com semente registrada).
   A temperatura só varia a redação; adjetivo de personalidade não entra.
3. **Matriz persona × perturbação × tarefa.** Perturbações: pressa (limite de passos), interrupção e retomada, clique
   duplo, erro de digitação, desconfiança (recusa passo sem explicação), baixa familiaridade (sem atalho nem URL
   direta), memória curta. As tarefas vêm do job map, não do roteiro feliz.
4. **Guarda contra otimismo do modelo.** Modelos tendem a concluir tarefas mais do que pessoas. Toda rodada tem modo
   normal e modo **caçador de falhas** ("registre onde hesitaria, o que não entendeu, onde desistiria"). O agente não
   lê código nem DOM oculto, não usa URL direta e tem teto de passos; loop do agente conta como bloqueio, não como
   dado de tempo.
5. **Rastro como evidência.** Passos, hesitações, retrocessos, captura de tela, chamadas de rede e tempos. Achado sem
   rastro ou tela é descartado.
6. **Segurança.** Navegação **somente leitura**: métodos de escrita (POST, PUT, PATCH, DELETE) são abortados por
   padrão no harness `sim/playwright/`, com lista explícita de exceções de leitura. Usuário de robô, sessão única.
   O app pode usar dados reais em somente leitura; a evidência gravada fica **fora do repositório** e nada real entra
   no repositório público.
7. **Medidas relativas.** Sucesso, passos, desvio do caminho e onde travou servem para comparar versões, nunca como
   estimativa da taxa humana. Pare quando a curva de problemas únicos achatar; para render mais, troque de estrato ou
   de modelo, não aumente n.
8. **Rótulo.** Todo achado sai `sintético · confirmar com usuário real`.

## O que a simulação não faz

Não conclui que um problema não existe porque os agentes não o acharam. Não mede satisfação, intenção de uso nem valor
de um conceito. Não decide regra de negócio.

## Regressão

Achado confirmado (confiança C2 ou mais) vira **célula de regressão** (persona × perturbação × tarefa) que roda de
novo como teste de aceite na versão seguinte.
