# Pago Assombrado

(Antes se chamava Trucatro: o repositório, o endereço e as chaves de `localStorage` `trucatro.*` continuam com o nome antigo, para não perder as corridas salvas.)

Roguelike de truco gaudério em TypeScript. O dono do projeto não programa: todo o código é escrito pelo Claude Code.

## Convenções

- Nomes do domínio em português, como no documento de design: `Mao`, `vaza`, `envido`, `flor`, `Gloria`, `Gana`, `lastro`, `mate`, `Bolicho`, `amuleto`, `causo`, `marca`, `benzedura`, `pago`, `mesa`, `manilha` (as 4 cartas mais fortes: espadão, pauzão, 7 de espadas e 7 de ouros; a lista completa por força se chama "lista de cartas").
- `src/regras/` é TypeScript puro, sem gráficos, sem DOM e sem aleatoriedade escondida (use o tipo `Aleatorio` para sementes). O futuro servidor multiplayer vai reaproveitar esse código.
- Regras de base: truco de cego do Regulamento de Esportes Campeiros do MTG, adaptado para 1 contra 1. Exceções combinadas com o dono: ás de paus se chama "pauzão"; flor contra flor é aceita automaticamente e a maior leva.
- Baralhos (decisão do dono): híbrido. O jogador tem o próprio baralho e o adversário um baralho padrão, mas nenhuma carta que está com um aparece com o outro. Cartas repetidas só existem quando itens, chefes ou o baralho de saída as criam de propósito. Baralhos de saída (`src/regras/baralhos.ts`): Normal, Florido e Miúdo, escolhidos ao começar a corrida.
- Modo em dupla (2 pessoas × 2 da máquina, decisão do dono: sem IA do lado dos jogadores): `MaoDupla`, `MesaDupla` e `CorridaDupla` em `src/regras/`; `SessaoDupla` e `Sala` em `src/rede/`; `cena-sala-dupla.ts` e `cena-mesa-dupla.ts` em `src/jogo/`. Os dois aparelhos rodam o mesmo código com a mesma semente e só trocam lances, na ordem do anfitrião: nada em `src/regras/` pode usar `Math.random`, relógio ou estado da tela, senão os aparelhos ficam diferentes. `CenaMesaDupla` herda de `CenaMesa`: ao mexer na mesa, confira as duas.
- Modo trio com testa: 3 pessoas × 3 da máquina, no mesmo código da dupla (`MaoDupla` com 6 lugares, `MesaDupla` e `CorridaDupla` com 3 jogadores; `SalaTrio` em `src/rede/`; as mesmas cenas da dupla, com `pessoas` 3). A mesa abre com a testa (`Testa`: três duelos de `Mao` ao mesmo tempo, cada um contra quem está na frente) e alterna com a mão de seis até os adversários chegarem à metade do placar (12 tentos, decisão do dono). Na testa a falta e a contraflor e o resto valem 6. `npx tsx scripts/balanco/dupla.ts trio <corridas> <arquivo.json>` mede o equilíbrio.
- Modo versus: truco normal até 12 tentos, sem Glória nem amuletos. Torre de 10 adversários (`src/ia/torre.ts`; mudou um perfil, rode `npm run medir-torre`) e jogador contra jogador (`src/versus/duelo.ts` por cima de `src/rede/sala.ts`): os dois aparelhos rodam a mesma `Luta` pela semente e trocam só os lances, então qualquer sorteio dentro da luta tem que sair da semente.
- Toda regra nova ou alterada ganha teste em `tests/`.
- A tela (`src/jogo/`) é desenhada para celular em pé (720×1280) e deitado (1280×720), com toque; nada pode depender de passar o mouse por cima. As cenas usam `TELA_L`/`TELA_A`/`PAISAGEM` e reagem a `aoGirar`; deitada, a tela de jogo fica mais larga que 1280 quando o celular é mais largo (`LARG_FUNDO`), a câmera centraliza o desenho de 1280 e os fundos vão até as bordas (de `-SOBRA_X` até `LARG_FUNDO - SOBRA_X`); os painéis (`abrirPainel`) seguem em 720×1280, são centralizados e rolam quando não cabem.

- Visual (decisão do dono): gravura em linóleo do pampa, quatro tintas. Cores só de `src/jogo/paleta.ts` (`PALETA` para textos, `CORES` de `gravura.ts` para preencher); blocos com `placa`, `recorte`, `contorno` e afins, borda reta e sombra dura. Nada de degradê, desfoque, canto redondo, transparência, itálico ou rótulo todo em maiúsculas. Letra Bitter (600, 800, 900), que não tem ← → ≥ ✓. Chapéu sempre de aba curta com barbicacho; o dono não quer nada que lembre México.

- Som (decisão do dono, dez/2026): mistura de três estilos, feitos por conta em `scripts/sons/` (`MISTURA` em `estilos.ts` diz qual estilo cada momento usa; `npm run sons` gera `public/sons/`, precisa do ffmpeg). Tudo toca por `src/jogo/som.ts`: `tocar`, `somDoEvento` (lances da mão, nos três modos) e `fundoDaMesa`. O navegador do iPhone não deixa o jogo vibrar; `vibrar` só funciona no Android.

## Comandos

- `npm run dev` abre o jogo no navegador; `npm run build` gera `dist/`; `npm test` roda os testes; `npm run typecheck` checa tipos; `npm run jogar` abre a partida de teste no terminal; `npm run simular -- <experimento> <corridas> <arquivo.json>` simula corridas inteiras com um jogador virtual para equilibrar o jogo (`scripts/balanco/`; `resumir.ts` faz as tabelas; `chefes.ts` compara a força dos chefes na mesma mesa); `npm run medir-torre` mede a dificuldade da torre; `npm run arte` gera de novo toda a arte (cartas, ícones, retratos, fundos e ícone do app: `scripts/{cartas,itens,retratos,fundos}/` → `public/`).
- `node scripts/rede/testar-sala.cjs` e `node scripts/rede/testar-dupla.cjs [pasta] [em-pe|deitada] [mesas] [2|3 pessoas]` testam a sala e jogam em dupla ou em trio, um navegador por pessoa (precisam do Playwright; rode um de cada vez). `VITE_SERVIDOR_SALAS=localhost:9000` troca o servidor público do PeerJS por um próprio.
- Mensagens de commit e textos para o usuário em português.
