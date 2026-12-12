# Trucatro (nome provisório)

Roguelike de cartas com as regras do **truco gaudério**: cada mão é truco de verdade (envido, flor, truco, retruco, vale quatro) e, entre as mãos, amuletos e cartas especiais quebram as regras a seu favor. Feito para jogar com amigos e família, de graça, no PC e no navegador.

O documento de design (regras e mecânicas) fica no Claude, fora deste repositório.

## Estado atual

Etapas 1 e 2: **motor de regras** e **primeira mesa no navegador**, pensada primeiro para celular em pé.

- Baralho espanhol de 40 cartas, hierarquia do truco gaudério, lastro de cada carta.
- Envido e flor (pontos, cadeias de cantos, contraflor, empate para o mão).
- Mão completa como máquina de estados: vazas, pardas, truco/retruco/vale quatro, "o envido está primeiro", ir ao baralho.
- Partida clássica até 12 tentos.
- Cálculo de Glória: (Lastro + 10 × Tentos) × Gana, com níveis de benzedura.
- Bot "Peão" simples e honesto.
- Mesa do Trucatro: juntar 150 de Glória antes que o Peão faça 12 tentos.
- Tela da mesa em Phaser 4, com cantos por botões, cartas por toque e resumo de Glória a cada mão.
- PWA: no iPhone, abra no Safari e use "Compartilhar > Adicionar à Tela de Início".

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm install
npm test          # roda os testes das regras
npm run dev       # abre o jogo no navegador (e na rede local, para testar no celular)
npm run build     # gera a versão final em dist/
npm run jogar     # partida de teste no terminal contra o Peão
```

## Estrutura

```
src/regras/   motor de regras (TypeScript puro, sem gráficos)
  cartas.ts   baralho, força, valor de envido, lastro
  envido.ts   pontos de envido e flor
  mao.ts      uma mão de truco (máquina de estados)
  partida.ts  partida até o alvo de tentos
  gloria.ts   pontuação roguelike
  mesa.ts     uma mesa do Trucatro (Glória contra tentos do adversário)
src/ia/       bots
src/jogo/     tela do jogo (Phaser 4)
src/cli/      jogo de teste no terminal
tests/        testes (vitest)
```

## Próximos passos

1. Corrida completa: pagos, Bolicho, amuletos.
2. Chefes, causos, marcas, benzeduras.
3. Versão standalone para PC (Electron).

## Publicação

O workflow `.github/workflows/pages.yml` publica a versão de navegador no GitHub Pages a cada push na `main`, desde que o repositório seja público e o Pages esteja ativado com a fonte "GitHub Actions".
