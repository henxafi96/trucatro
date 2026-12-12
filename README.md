# Trucatro (nome provisório)

Roguelike de cartas com as regras do **truco gaudério**: cada mão é truco de verdade (envido, flor, truco, retruco, vale quatro) e, entre as mãos, amuletos e cartas especiais quebram as regras a seu favor. Feito para jogar com amigos e família, de graça, no PC e no navegador.

O documento de design (regras e mecânicas) fica no Claude, fora deste repositório.

## Estado atual

Etapa 1 da ordem de construção: **motor de regras**, sem gráficos.

- Baralho espanhol de 40 cartas, hierarquia do truco gaudério, lastro de cada carta.
- Envido e flor (pontos, cadeias de cantos, contraflor, empate para o mão).
- Mão completa como máquina de estados: vazas, pardas, truco/retruco/vale quatro, "o envido está primeiro", ir ao baralho.
- Partida clássica até 12 tentos.
- Cálculo de Glória: (Lastro + 10 × Tentos) × Gana, com níveis de benzedura.
- Bot "Peão" simples e honesto.

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm install
npm test          # roda os testes das regras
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
src/ia/       bots
src/cli/      jogo de teste no terminal
tests/        testes (vitest)
```

## Próximos passos

1. Tela de uma mesa no navegador (Phaser 4) contra o Peão, com Glória e placar.
2. Corrida completa: pagos, Bolicho, amuletos.
3. Chefes, causos, marcas, benzeduras.
