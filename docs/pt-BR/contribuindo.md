# Contribuindo

## Regra central: uma peça só entra se a eval justificar

Cada lente, a simulação, o walkthrough na spec e cada nível precisam mostrar ganho em **ablação** (rodar com e sem a
peça). Critério de entrada: a peça entra se achar ao menos 1 problema P0 ou P1 do gabarito que nenhuma outra peça
acha, ou se subir o recall em pelo menos 0,05 sem derrubar a precisão abaixo de 0,80, com custo marginal declarado.
Peça sem ganho fica opcional ou sai.

Lições pagas: o gabarito é commitado **antes** da rodada; controle limpo (tela sem defeito) é revisado por alguém além
do autor; toda reclamação real não prevista vira caso de eval.

## Como propor mudanças

- **Sinal novo**: um item em `catalog/signals.json` com `title`, `check`, `fix` e `evidence` em `en` e `pt-BR`, uma
  única lente dona e fonte em `catalog/sources.md`. Ids existentes nunca são renomeados (o gabarito depende deles).
- **Lente ou agente**: prompt em inglês, somente leitura, saída no formato de `schemas/finding.schema.json`, com caso de
  eval que o justifique.
- **Caso de eval**: caso sintético, sem dado real; gabarito fechado no mesmo PR.
- **Rodar localmente**: `npm test`, `npm run check`, `npm run hygiene`, `npm run eval:dry`.

## Fontes por referência

Nenhum trecho de livro, artigo ou norma é copiado. Critérios são escritos com palavras próprias. Fonte é citada por
obra, capítulo ou seção e link público, em `catalog/sources.md`. Do WCAG entram só o número e o nome do critério.
A tese de usuários sintéticos aparece como "tese em avaliação".

## Higiene (o repositório é público)

Proibido: dado de cliente (nomes de empresas, pessoas, valores, números de processo, documentos de identificação,
e-mails), URLs ou sistemas internos, caminhos locais de máquina, nomes de repositórios privados, números de PR privado,
segredos e tokens. Exemplos são sempre genéricos e sintéticos.

`npm run hygiene` varre os arquivos contra os padrões genéricos de `scripts/hygiene-terms.json` (CNPJ, e-mail, tokens, caminhos de usuário). Os nomes específicos de projeto ficam numa lista privada fora do repositório: passe-a com `--terms <arquivo>` ou pela variável `RICHER_UX_HYGIENE_TERMS`. A CI roda também o gitleaks. Se um termo
legítimo for barrado, discuta no PR antes de afrouxar a lista.

## Traduções

O pt-BR é a fonte dos documentos; a versão en carrega na primeira linha `<!-- source: <hash> -->`. A CI avisa (sem
bloquear) quando a tradução está desatualizada. O mantenedor atualiza os marcadores com
`node scripts/check-docs-sync.mjs --write` depois de revisar a tradução.

## Licenças

Código, prompts, schemas, perfis e scripts: MIT. Catálogo, docs, exemplos, READMEs, gabarito e casos da eval: CC BY 4.0 (escopo exato em `LICENSE-docs`).
