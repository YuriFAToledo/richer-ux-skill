# Sustentação

Uma tela aprovada hoje se degrada com o tempo: dados crescem, regras mudam, o público muda. O comando `/ux-sustain`
reavalia por calendário ou por gatilho, com a mesma esteira e com o relatório marcando **drift** (novos, resolvidos,
persistentes).

| Gatilho | O que roda | Saída |
|---|---|---|
| Calendário (N1 trimestral, N2 mensal, N3 por release) | células de regressão e lentes L1 e L5 nas telas mais usadas | relatório com drift |
| Reclamação ou chamado citando uma tela | persona ancorada no reclamante, a tarefa da reclamação e as lentes da tela | achado com rastro; se a skill não tinha visto, o caso entra na eval |
| Métrica piorou (tempo de tarefa, abandono, erro, chamado repetido) acima do limiar | simulação no fluxo afetado e L4 | hipótese de causa e cartão |
| Mudança grande (rota nova, muitas telas no diff, troca de design system) | esteira completa do nível | igual ao pós-implementação |

## Laço que mede a skill contra o mundo

Toda reclamação real que a skill não previu vira **caso de eval**. É isso que mede a skill contra o mundo e não só
contra o gabarito que a equipe escreveu. Ver `contribuindo.md`.

## Limiar e calendário

Os prazos por nível ficam em `profiles/default.json` e podem ser sobrescritos pelo perfil da casa
(`perfis-e-integracao.md`). Os limiares de métrica são definidos por quem adota; a skill não inventa números de
negócio.
