# Lentes

Depois do código, cada lente é um agente somente leitura, rodando em paralelo e **sem ver os achados das outras**
(independência é o que torna a convergência informativa). Cada agente faz dois passes: primeiro descreve a tela e a
tarefa, depois caça violações. Cada sinal do catálogo tem **uma lente dona**. A L1 é o inspetor generalista: quando
ela converge com uma especialista, a confiança sobe em vez de duplicar o cartão.

| Lente | Base (citada por referência, ver `catalog/sources.md`) | O que mede | Evidência exigida |
|---|---|---|---|
| **L1 Heurísticas** | 10 heurísticas de usabilidade e método de inspeção | status visível, linguagem do mundo real, controle e saída, consistência, prevenção de erro, reconhecer em vez de lembrar, eficiência, minimalismo, recuperação, ajuda | tela, elemento, heurística e fatores de severidade (frequência, dificuldade, persistência) |
| **L2 Ação e erro** | psicologia do design cotidiano (golfos, significantes, mapeamento, feedback, restrições, deslizes e enganos) | para cada ação: o que a sinaliza, que retorno dá, o que acontece com erro, clique duplo, interrupção e retomada; lote longo; ação irreversível | ação, estado antes e depois, o que acontece na falha (rede, rastro ou handler) |
| **L3 Carga cognitiva** | leis de UX (Hick, Miller, Fitts, Doherty, Tesler, Jakob, Gestalt) | opções por decisão, ações primárias por tela, alvos, resposta lenta sem retorno, agrupamento | contagem ou medição (nº de opções, px, ms); sem número não é achado |
| **L4 Jornada e fluxo** | job map e fluxos entre telas | etapas do job cobertas e esquecidas, passagem entre telas, voltar sem perder contexto, estado preservado, URL recarregável | rastro de navegação na UI real |
| **L5 Estados** | feedback e estados de interface | vazio (qual vazio), carregando, erro com saída, parcial, sucesso, obsoleto, interrompido, sem acesso; progresso honesto | captura de cada estado provocado, ou ramo de código que falta |
| **L6 Linguagem** | escrita de interface | rótulos, mensagens de erro, termos do domínio, nenhum identificador técnico, números e datas no idioma | texto literal visível e local |
| **L7 Acessibilidade** | WCAG 2.2 nível AA | contraste, foco, teclado, nome acessível, alvo mínimo, não depender só de cor, ajuda consistente | resultado de axe ou de contraste e o critério WCAG |
| **L8 Dados e números** | dados e dashboards | número com referência, total que bate com o detalhe, número de recorte antigo, uma codificação por fato | valor exibido, valor esperado ou fonte, passo para reproduzir |

## Regras comuns

- **Coleta determinística primeiro.** Linter de UX, axe, contraste, tempos de resposta e capturas entram em
  `_collect.md` (gerado por `scripts/collect.mjs`). A lente não reporta de novo o que a coleta já achou.
- **Sem evidência não é achado.** Cada achado cita local e evidência literal; a L3 exige número.
- **Formato de saída**: Markdown livre e um bloco JSON final conforme `schemas/finding.schema.json`.
- **Idioma**: os prompts são em inglês; `--lang pt-BR|en` define a língua da saída.
- **Nível define o conjunto**: ver `etapa-0-e-niveis.md`. A L3 é a lente mais fraca na eval e pode ficar opcional.

O catálogo de sinais (`catalog/signals.json`) e a definição das lentes (`catalog/lenses.json`) são dados bilíngues,
validados por `npm run check`.
