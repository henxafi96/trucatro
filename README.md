# Pago Assombrado

Roguelike de cartas com as regras do **truco gaudério**: cada mão é truco de verdade (envido, flor, truco, retruco, vale quatro) e, entre as mãos, amuletos e cartas especiais quebram as regras a seu favor. Feito para jogar com amigos e família, de graça, no PC e no navegador.

O documento de design (regras e mecânicas) fica no Claude, fora deste repositório.

## Estado atual

Etapas 1 a 4: motor de regras, mesa no navegador (celular primeiro), corrida completa e **chefes, causos, marcas e malas**.

- Baralho espanhol de 40 cartas, hierarquia do truco gaudério, lastro de cada carta.
- Envido e flor (pontos, cadeias de cantos, contraflor, empate para o mão).
- Mão completa como máquina de estados: vazas, pardas, truco/retruco/vale quatro, "o envido está primeiro", ir ao baralho.
- Partida clássica até 12 tentos.
- Cálculo de Glória: (Lastro + 20 × Tentos) × Gana (vencer a mão dá +1 de Gana), com níveis de benzedura.
- Adversários com "leitura" de jogo: imaginam as suas cartas pelo que você já jogou e cantou, jogam a mão de cabeça para decidir truco, envido e carta, e cada um tem sua personalidade (Peão honesto e distraído, Capataz fanfarrão, Patrão matreiro, e chefes com jeito próprio).
- Mesa do jogo: juntar 150 de Glória antes que o Peão faça 12 tentos.
- Tela da mesa em Phaser 4, com cantos por botões, cartas por toque e resumo de Glória a cada mão.
- Corrida de 8 pagos × 3 mesas (Peão, Capataz e Patrão, cada um com seu jeito de jogar).
- Mates: trocar até 2 cartas antes da primeira vaza.
- Três baralhos de saída, escolhidos ao começar a corrida: Normal, Florido (sem espadas, copas em dobro) e Miúdo (sem figuras, 4, 5 e 6 em dobro, já com o amuleto Peonada).
- 107 amuletos em cinco raridades (Comum, Incomum, Raro, Épico e Lendário) e em estilos de jogo (envido, flor, truco, naipe, miudeza, manilha, figuras, parda, pila, marca, baralho), benzeduras, pila, juros e o Bolicho entre as mesas, que puxa para o estilo dos amuletos que você já tem.
- Chefes: 10 Patrões e 9 Assombrações (nos pagos 4 e 8), cada um com uma regra própria.
- 8 causos (consumíveis usados no Bolicho), 6 marcas nas cartas e malas de mascate (escolha 1 de 3).
- Dá para pular a mesa do Capataz em troca de uma prenda.
- Tela inicial em duas folhas: "Corrida assombrada" (sozinho, em dupla ou em trio) e "Truco normal" (contra a máquina ou contra amigos), cada uma com o seu botão de aprender.
- Menu na mesa e no Bolicho: "Como jogar", configurações (velocidade do adversário, texto maior, força nas cartas, confirmar "ir ao baralho") e um modo de teste com atalhos (pila, vencer ou perder a mesa, trocar o chefe, avançar pago).
- Histórico da mão e prévia da Glória da mão em andamento.
- Pontuação animada: no fim de cada mão, a Glória é montada passo a passo (cartas, marcas, tentos, cantos, benzeduras, chefe e amuletos). Tocar na tela acelera.
- A corrida fica salva no aparelho a cada jogada e continua de onde parou, mesmo no meio de uma mesa.
- Modo em dupla ("Em dupla"): duas pessoas, cada uma no seu celular, contra dois da máquina. Um cria a sala e passa o código de 4 números; cada um tem baralho, amuletos, pila e Bolicho próprios, e a Glória dos dois soma. Se a ligação cair, a mesa espera e continua de onde parou.
- Modo em trio com testa ("Em trio"): três pessoas, cada uma no seu celular, contra três da máquina, com um código só. A mesa abre com a testa (cada um num 1 contra 1 com quem está na sua frente) e alterna com a mão de seis até os adversários chegarem a 6 dos 12 tentos.
- Modo versus, truco normal até 12 tentos: uma torre de dez adversários cada vez mais difíceis (3 fichas; sem fichas, a derrota volta ao primeiro), ou jogador contra jogador em dois aparelhos ligados por um código de sala (navegador com navegador, via PeerJS). Também entre equipes de pessoas: 2x2 (quatro celulares, até 24 tentos) e 3x3 com testa (seis celulares, até 36, com testa até os 18).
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
  luta.ts     uma luta do versus (partida refeita pela semente e pelos lances)
  mesa.ts     uma mesa do jogo (Glória contra tentos do adversário, mates)
  amuletos.ts os amuletos e como mexem na pontuação
  chefes.ts   Patrões e Assombrações
  causos.ts   os causos (consumíveis)
  baralhos.ts os baralhos de saída
  corrida.ts  a corrida: pagos, chefes, recompensas, Bolicho, malas, save
  mao-dupla.ts, mesa-dupla.ts, corrida-dupla.ts   os modos em dupla (2 contra 2) e em trio (3 contra 3)
  testa.ts    os três duelos da testa, no trio
src/rede/     ligação entre dois aparelhos (sala.ts: sala com código; sala-trio.ts: a sala de três; sessao-dupla.ts: a corrida em dupla ou em trio)
src/ia/       adversários (bot.ts: personalidades; leitura.ts: como imaginam a sua mão; torre.ts: os dez da torre)
src/versus/   subida da torre e duelo entre dois aparelhos
scripts/ia/   medir.ts compara o equilíbrio da IA nova com a antiga
src/jogo/     tela do jogo (Phaser 4); as tintas ficam em paleta.ts e o traço em gravura.ts
scripts/gravura/, cartas/, retratos/, fundos/   geram a arte (npm run arte)
scripts/sons/  gera os sons (npm run sons) e corta as vozes gravadas (npm run vozes); src/jogo/som.ts toca
src/cli/      jogo de teste no terminal
tests/        testes (vitest)
```

## Próximos passos

1. Testes com jogadores e equilíbrio de metas, preços e chefes.
2. Vozes gravadas para os cantos.
3. Versão standalone para PC (Electron).

## Publicação

O workflow `.github/workflows/pages.yml` publica a versão de navegador no GitHub Pages a cada push na `main`, desde que o repositório seja público e o Pages esteja ativado com a fonte "GitHub Actions".

## Licença

Pode ver, copiar e modificar de graça, para fins não comerciais. Vender o jogo ou qualquer parte dele é proibido: veja [LICENSE.md](LICENSE.md).
