import {
  PRECO_FERRARIA,
  PRECO_TIRAR_CARTA,
  AMULETOS,
  CAUSOS,
  CHEFES,
  GANA_POR_CANTO,
  IDS_AMULETOS,
  IDS_CAUSOS,
  IDS_VISAGENS,
  MAX_AMULETOS,
  MAX_CAUSOS,
  METAS,
  NOME_MALA,
  PATROES,
  ASSOMBRACOES,
  PRECO_BENZEDURA,
  PRECO_CAUSO,
  PRECO_MALA,
  TIPOS_MALA,
  TOTAL_PAGOS,
} from '../regras';
import { DESCRICAO_MARCA, NOME_MARCA, NOME_RARIDADE } from './textos';

/**
 * Conteúdo do "Como jogar". Cada tema é uma lista de parágrafos; a tela divide em páginas
 * conforme o tamanho do texto. Linhas que começam com "## " viram subtítulos.
 */
export interface TemaGuia {
  titulo: string;
  paragrafos: string[];
}

const G = GANA_POR_CANTO;

export const GUIA: TemaGuia[] = [
  {
    titulo: 'O objetivo',
    paragrafos: [
      'O Trucatro é truco gaudério de verdade, com uma camada de roguelike por cima. Cada partida contra um adversário se chama mesa.',
      'Numa mesa, você precisa juntar a Glória da meta antes que o adversário faça 12 tentos. Os tentos dele vão direto para o placar dele; os seus viram Glória.',
      `Uma corrida tem ${TOTAL_PAGOS} pagos. Cada pago tem 3 mesas: Peão, Capataz e Patrão (o chefe). Perdeu uma mesa, a corrida acaba. Venceu as ${TOTAL_PAGOS * 3}, você é campeão do pampa.`,
      'Entre as mesas você passa no Bolicho para comprar amuletos e outras coisas que quebram as regras a seu favor.',
    ],
  },
  {
    titulo: 'A mão e as vazas',
    paragrafos: [
      '## Mão',
      'Cada rodada é uma mão: os dois recebem 3 cartas e jogam uma por vez. (A palavra "mão" também quer dizer quem começa; veja abaixo.)',
      '## Vaza',
      'Cada vez que os dois jogam uma carta é uma vaza. A carta mais forte leva a vaza. Quem vence 2 vazas vence a mão.',
      '## Parda',
      'Quando as duas cartas têm a mesma força, a vaza empata: é a parda.',
      '• Primeira vaza parda: vence a mão quem ganhar a segunda.',
      '• Venceu a primeira e a segunda foi parda: vence quem ganhou a primeira.',
      '• Terceira parda: vale quem ganhou a primeira. Tudo pardo: vence quem é mão.',
      '## Ser mão e ser pé',
      'Quem é mão joga primeiro e vence os empates de envido e flor. O outro é o pé. Isso alterna a cada mão.',
      '## Tentos',
      'Os pontos do truco. Vencer a mão sem ninguém trucar vale 1 tento.',
      '## Ir ao baralho',
      'Desistir da mão. O adversário leva o valor atual do truco (1 se ninguém trucou).',
    ],
  },
  {
    titulo: 'Ordem das cartas',
    paragrafos: [
      'O baralho é o espanhol de 40 cartas (sem 8, 9 e coringas). Da mais forte para a mais fraca:',
      '14  Espadão (ás de espadas)\n13  Pauzão (ás de paus)\n12  7 de espadas\n11  7 de ouros\n10  os 3\n9  os 2\n8  ás de copas e ás de ouros\n7  os reis (12)\n6  os cavalos (11)\n5  as sotas (10)\n4  7 de copas e 7 de paus\n3  os 6\n2  os 5\n1  os 4',
      '## Força',
      'O número acima é a força da carta. Com "Força nas cartas" ligado nas Configurações, ele aparece num selo no canto de cada carta.',
      '## Manilhas',
      'As quatro cartas mais fortes (espadão, pauzão, 7 de espadas e 7 de ouros) são as manilhas. Elas têm borda dourada.',
      'A lista completa fica no botão "Cartas" da mesa e em "Lista de cartas" no menu.',
    ],
  },
  {
    titulo: 'Cantar, quero e não quero',
    paragrafos: [
      '## Cantar',
      'Desafiar o adversário com envido, flor ou truco. Cada canto aparece como um botão quando é permitido.',
      '## Quero',
      'Aceitar o canto. A disputa vale o que foi cantado.',
      '## Não quero',
      'Recusar. Quem cantou leva os pontos do que já estava aceito antes (ou 1, se era o primeiro canto).',
      '## Fazer o outro correr',
      'Quando o adversário corre do seu canto, você venceu: o canto conta para a Gana, para o Lastro do envido e para os amuletos, no nível que já estava aceito. Envido corrido conta envido; real envido corrido em cima de envido conta só o envido; truco corrido conta truco; vale quatro corrido conta retruco. Só as marcas do envido ficam para o envido querido.',
      '## Raiva do adversário',
      'Cada vez que o adversário corre de um canto seu, ele fica mais brabo (até 3) e passa a querer com jogo pior. Cada vez que ele quer, desabafa e a raiva baixa um. A raiva aparece ao lado do retrato dele e zera a cada mesa.',
      '## Subir',
      'Em vez de responder, cantar algo mais alto. Isso aceita o canto anterior e devolve a decisão ao outro.',
    ],
  },
  {
    titulo: 'Envido',
    paragrafos: [
      'Disputa paralela de pontos, feita só na primeira vaza, antes de você jogar a sua carta.',
      '## Como contar o envido',
      'Duas cartas do mesmo naipe: 20 + o valor das duas. Sem par de naipe: o valor da maior carta. Ás a 7 valem o número; sota, cavalo e rei valem 0. O máximo é 33 (7 e 6 do mesmo naipe).',
      'Exemplo: 7 e 5 de copas = 20 + 7 + 5 = 32. Rei e 4 de ouros = 20 + 0 + 4 = 24.',
      'Seu envido aparece escrito logo acima das suas cartas.',
      '## Os cantos',
      '• Envido: vale 2.\n• Real envido: vale 3.\n• Falta envido: vale o que falta para o adversário fechar o placar dele.',
      'Os valores somam: envido + real envido querido vale 5. Ganha quem tiver mais pontos; empate fica com quem é mão.',
      '## Responder subindo',
      'Quando cantam envido para você, além de Quero e Não quero, dá para subir com Real envido ou Falta envido (envido em cima de envido não vale). Aí quem decide é o outro. Se ele não quiser, você leva o que valia antes de subir.',
      '## O envido está primeiro',
      'Se o adversário trucar na primeira vaza, você ainda pode responder com envido. O truco espera o envido terminar.',
    ],
  },
  {
    titulo: 'Flor',
    paragrafos: [
      'Flor são três cartas do mesmo naipe. Quem tem flor pode cantá-la na primeira vaza, e ela anula o envido.',
      '## Pontos da flor',
      '20 + o valor das três cartas (figuras valem 0).',
      '## Quanto vale',
      '• Flor sozinha: 3 tentos, sem discussão.\n• Flor contra flor: as duas são comparadas na hora e a maior leva 6.\n• Contraflor: quem tem a flor contra pode subir; recusar dá 4 a quem cantou.\n• Contraflor e o resto: vale 6 mais o que falta para fechar o placar.',
    ],
  },
  {
    titulo: 'Truco',
    paragrafos: [
      'O truco aumenta o valor da mão.',
      '• Truco: a mão passa a valer 2.\n• Retruco: 3.\n• Vale quatro: 4.',
      '## A palavra',
      'Só pode subir quem aceitou o último canto. Se você trucou e ele quis, agora só ele pode retrucar.',
      '## Não querer o truco',
      'A mão acaba e quem trucou leva o valor anterior: 1 no truco, 2 no retruco, 3 no vale quatro.',
      'Quando alguém truca, o aviso "Valendo" à esquerda da mesa mostra quanto a mão vale agora.',
    ],
  },
  {
    titulo: 'Glória, Lastro e Gana',
    paragrafos: [
      'No fim de cada mão, os seus pontos viram Glória:',
      'Glória = (Lastro + 20 × Tentos) × Gana',
      '## Lastro',
      'A soma das cartas suas que venceram vazas. Cada carta tem um lastro: espadão 21, pauzão 19, 7 de espadas 17, 7 de ouros 15, os 3 13, os 2 12, ases de copas e ouros 11, figuras 10, 7 de copas e paus 7, e do 4 ao 6 o próprio número.',
      'Envido e flor também dão Lastro: quando você vence um envido (querido ou corrido), soma os pontos do seu envido (um envido de 28 dá +28); quando vence a flor, soma os pontos da flor. Assim 7, 6 e 5 do mesmo naipe, fracos no truco, rendem alguma coisa.',
      'Se você vence a mão porque o adversário disse "não quero" ao seu truco, ou foi ao baralho, as cartas que ainda estavam na sua mão também contam o lastro (e as marcas), como se tivessem vencido vaza. Pedir truco com mão forte não faz perder o lastro dela.',
      '## Tentos',
      'Os tentos que você marcou na mão (truco, envido, flor...). Cada um vale 20.',
      '## Gana',
      `O multiplicador. Começa em 1, ganha +1 se você vencer a mão e sobe com cada canto que você vence (querido, corrido ou flor): envido e truco +${G.envido}; real envido, retruco e flor +${G.flor}; falta envido, contraflor e vale quatro +${G.vale_quatro}.`,
      '## Jogadas especiais',
      'Vaza seca: vencer a mão nas duas primeiras vazas. Parda vencida: vencer a mão com alguma vaza parda. Elas contam para as benzeduras.',
      'Exemplo: você venceu com espadão e um 3 (lastro 34) e ganhou o envido com 30 (+30 de lastro), fez 5 tentos e venceu envido, retruco e a mão (Gana 1 + 1 de vencer a mão + 1 do envido + 2 do retruco = 5). Glória = (64 + 5 × 20) × 5 = 820.',
      'Durante a mão, o placar mostra "nesta mão: ~X", uma prévia sem os amuletos.',
    ],
  },
  {
    titulo: 'A corrida e os pagos',
    paragrafos: [
      '## Pago',
      `Cada etapa da corrida. São ${TOTAL_PAGOS}, e as metas sobem a cada um: o primeiro pede ${METAS[0]!.join(', ')} de Glória; o último, ${METAS[TOTAL_PAGOS - 1]!.join(', ')}.`,
      '## Peão, Capataz e Patrão',
      'O Peão é honesto e quase não blefa. O Capataz blefa bastante. O Patrão joga bem e é o chefe do pago, com uma regra especial.',
      '## Pila',
      'O dinheiro da corrida. Você ganha ao vencer cada mesa:',
      '• Prêmio da mesa: 3, 4 ou 5.\n• 1 por mate não usado.\n• Folga: 1 a cada 3 tentos que faltaram para o adversário fechar.\n• Juros: 1 a cada 5 pila guardados (no máximo 5).\n• O que os amuletos e marcas renderam.',
      '## Mate',
      'Antes de jogar a sua primeira carta e antes de qualquer canto, você pode gastar um mate para trocar 1 ou 2 cartas por outras do seu baralho. São 3 por mesa.',
      '## Seu baralho',
      'Você tem o seu próprio baralho, que pode mudar com causos, malas e marcas. O adversário usa um baralho comum, mas nunca recebe uma carta que está com você. O botão "Ver baralho" fica no Bolicho.',
    ],
  },
  {
    titulo: 'O Bolicho',
    paragrafos: [
      'A venda entre as mesas. Cada visita oferece 4 amuletos, 6 causos e benzeduras (pelo menos 2 de cada) e 1 mala de mascate. Toque num item para ler o que ele faz e comprar.',
      '## Benfeitorias',
      'Ao lado da mala fica uma benfeitoria: uma melhoria que vale até o fim da corrida, por 10 pila. Aparece uma por visita, e trocar a mercadoria não muda. Cada uma tem uma versão melhorada, que só aparece depois que você tem a primeira: Prateleira Nova e Cheia (mais amuletos à venda), Poço d\'Água e Açude (mais mates), Livro-Caixa e Cofre de Ferro (teto dos juros), Mascate Amigo e Compadre Mascate (troca de mercadoria mais barata), Capela e Igreja Matriz (benzeduras), Forja Própria e Ferreiro da Casa (serviços do baralho), Sesmaria e Sesmaria Grande (raros e épicos) e Mangueira e Mangueira de Pedra (vagas de amuleto).',
      '## Serviços',
      `No "Ver baralho" do Bolicho, toque numa carta para tirá-la do baralho (${PRECO_TIRAR_CARTA} pila na primeira vez, e 2 a mais a cada carta tirada na corrida; o baralho não fica com menos de 20) ou para gravar nela a marca que você escolher na Ferraria (${PRECO_FERRARIA} pila). O topo mostra a chance de vir flor, o envido médio e as manilhas do baralho.`,
      '## Prêmio do Patrão',
      'Ao vencer o Patrão, você escolhe 1 de 3 cartas para o seu baralho (ou nenhuma). Todas vêm com marca. Dá para trocar as 3 cartas: a primeira troca é de graça, e cada troca seguinte custa 1 pila a mais (o preço zera no próximo prêmio).',
      '## Amuletos',
      `Itens permanentes. Você carrega até ${MAX_AMULETOS}. Valem da esquerda para a direita, então a ordem importa: um "×2 Gana" no fim dobra tudo o que veio antes. Toque num amuleto para mudar a ordem ou vender pela metade do preço.`,
      'Raridade: Comum (efeito simples, para qualquer baralho), Incomum (efeito com condição ou pequena mudança de regra), Raro (multiplicadores e amuletos que crescem), Épico (muito forte, mas só para uma build) e Lendário (quebra uma regra do jogo).',
      'Lendários só saem da Mala de Amuletos, a partir do pago 4, e você carrega no máximo um.',
      'Estilos: muitos amuletos pertencem a um estilo de jogo (envido, flor, truco, naipe ou miudeza). O segundo e o quarto amuleto do Bolicho costumam combinar com o estilo dos que você já tem, para as peças de uma build aparecerem juntas.',
      'Acabamentos: de vez em quando um amuleto do Bolicho vem com acabamento, que custa um pouco mais e soma ao efeito dele. Prateado dá +30 de Lastro, Dourado +2 de Gana e Encantado Gana ×1,5 em toda mão. O raro Assombrado não ocupa vaga.',
      '## Benzeduras',
      `Por ${PRECO_BENZEDURA} pila, um canto ou jogada sobe de nível. Cada nível acima do 1 dá +15 de Lastro e +1 de Gana toda vez que você vencer aquele canto.`,
      '## Causos',
      `Por ${PRECO_CAUSO} pila. Uso único. Você guarda até ${MAX_CAUSOS}. Os que mudam cartas se usam na mesa, pelo botão Causos, no começo de uma mão: escolha cartas da sua mão, e elas mudam na hora e ficam assim no baralho. Veja a lista em Causos.`,
      '## Malas de mascate',
      `Abra e leve 1 de 3 coisas (ou nenhuma). ${TIPOS_MALA.map((t) => `${NOME_MALA[t]}: ${PRECO_MALA[t]} pila`).join('. ')}.`,
      '## Trocar mercadoria',
      'Sorteia tudo de novo. Custa 5 pila e fica 1 mais caro a cada troca na mesma visita.',
    ],
  },
  {
    titulo: 'O caminho e os pulos',
    paragrafos: [
      'Antes de cada mesa aparece o caminho do pago: Peão, Capataz e Patrão em fila, com a meta de Glória e o prêmio de cada um. A regra do chefe já fica à vista, para você se preparar no Bolicho.',
      'Esqueceu algo? Enquanto não sentar à mesa nem pular, o botão "← Bolicho" leva de volta, com a mesma mercadoria e os mesmos preços.',
      '## Pular',
      'O Peão e o Capataz podem ser pulados no caminho (o Patrão, nunca). Você não joga contra ele e escolhe uma prenda:',
      '• Uma mala de mascate de graça.\n• Uma benzedura.\n• 10 pila.',
      'Depois vai direto para a mesa seguinte, sem passar no Bolicho e sem ganhar o prêmio da mesa pulada. Dá para pular os dois e ir direto ao Patrão.',
    ],
  },
  {
    titulo: 'Marcas nas cartas',
    paragrafos: [
      'Marcas são melhorias gravadas em cartas do seu baralho. Aparecem como um selo colorido com a inicial no canto da carta. Vêm de malas de cartas, da Ferraria e dos causos de marca (Ferrador, Garimpeiro, Padre, Pedreiro, Vidraceiro e Mascarado).',
      ...(Object.keys(NOME_MARCA) as (keyof typeof NOME_MARCA)[]).map((m) => `${NOME_MARCA[m]} (${m[0]!.toUpperCase()}): ${DESCRICAO_MARCA[m]}`),
      'Quando você vence um envido querido, as marcas das cartas que fizeram os pontos (as duas do naipe, ou a carta sozinha) disparam outra vez. Na flor vencida, disparam as três. Uma carta pode disparar na vaza e no envido na mesma mão.',
    ],
  },
  {
    titulo: 'Causos',
    paragrafos: [
      'Causos de carta: use na mesa, no começo de uma mão, antes de jogar ou cantar (como os mates). Causos de mesa: valem só na mesa em que você usa. Os outros servem na mesa ou no Bolicho.',
      ...IDS_CAUSOS.map((id) => `${CAUSOS[id].nome}: ${CAUSOS[id].descricao}`),
      '## Visagens',
      'Causos raros e muito fortes, quase sempre com um preço. Não ficam na prateleira do Bolicho: só saem da Mala de Causos.',
      ...IDS_VISAGENS.map((id) => `${CAUSOS[id].nome}: ${CAUSOS[id].descricao}`),
    ],
  },
  {
    titulo: 'Chefes',
    paragrafos: [
      `Cada pago tem um Patrão sorteado no começo da corrida; o pago ${TOTAL_PAGOS} tem uma Assombração. A regra aparece na abertura da mesa e no botão "Regra". O Bolicho mostra o próximo chefe.`,
      '## Patrões',
      ...PATROES.map((id) => `${CHEFES[id].nome}: ${CHEFES[id].regra}`),
      '## Assombrações',
      ...ASSOMBRACOES.map((id) => `${CHEFES[id].nome}: ${CHEFES[id].regra}`),
    ],
  },
  {
    titulo: 'Amuletos',
    paragrafos: IDS_AMULETOS.map((id) => {
      const a = AMULETOS[id];
      return `${a.nome} (${NOME_RARIDADE[a.raridade]}, ${a.preco} pila): ${a.descricao}`;
    }),
  },
  {
    titulo: 'Jogar no computador',
    paragrafos: [
      'Dá para jogar tudo com o mouse, e o teclado tem atalhos. No computador, cada botão mostra a sua tecla num selo pequeno no canto.',
      '## Na mesa',
      '1, 2 e 3 jogam a primeira, a segunda e a terceira carta da mão (ou marcam a carta, ao matear ou usar um causo).',
      'Q, W, E, R… apertam os botões da direita, de cima para baixo.',
      'Z, X, C e V abrem os atalhos redondos: Cartas, Histórico, Regra do chefe e Causos.',
      'No caminho, B volta ao Bolicho.',
      '## Em qualquer tela',
      'Esc abre o menu ou fecha o painel aberto. Enter segue em frente (Continuar, Sentar à mesa, Seguir viagem). As setas passam as páginas.',
      'F liga e desliga a tela cheia. Também dá para instalar o jogo no computador: no Chrome ou no Edge, use o botão de instalar na barra de endereço.',
    ],
  },
];
