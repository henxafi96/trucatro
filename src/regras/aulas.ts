import { type Carta, type Naipe, type Numero, mesmaCarta } from './cartas';
import { Corrida } from './corrida';
import { type Acao, type Jogador, type Mao, chaveAcao } from './mao';
import type { ResumoGloria } from './gloria';
import { Mesa } from './mesa';

/**
 * As aulas do "Aprender a jogar": mãos com cartas combinadas, jogadas na mesa de verdade, com
 * um roteiro que diz o que o aluno faz, o que o adversário responde e o que o mestre explica.
 * O roteiro só escolhe as cartas e os lances; quem decide tudo são as regras do jogo, e os testes
 * jogam todas as aulas até o fim para garantir que as falas batem com o que acontece.
 */

/** Carta em texto curto: número e a primeira letra do naipe ("7e", "12c"). */
export type SiglaDeAula = `${Numero}${'e' | 'p' | 'c' | 'o'}`;
const NAIPE_DA_LETRA: Record<string, Naipe> = { e: 'espadas', p: 'paus', c: 'copas', o: 'ouros' };
export const cartaDaAula = (s: SiglaDeAula): Carta => ({ numero: Number(s.slice(0, -1)) as Numero, naipe: NAIPE_DA_LETRA[s.slice(-1)]! });

/** Um lance do roteiro: uma carta ("7e"), um canto ("truco") ou uma resposta. */
export type LanceDeAula = SiglaDeAula | 'envido' | 'real_envido' | 'flor' | 'truco' | 'retruco' | 'quero' | 'nao_quero' | 'ir_ao_baralho';
export function acaoDaAula(l: LanceDeAula): Acao {
  if (/^\d/.test(l)) return { tipo: 'jogar', carta: cartaDaAula(l as SiglaDeAula) };
  if (l === 'quero' || l === 'nao_quero' || l === 'ir_ao_baralho') return { tipo: l };
  return { tipo: 'cantar', canto: l as 'truco' };
}

/** O que a tela destaca enquanto o mestre fala. */
export type AlvoDaAula = 'minhas' | 'vazas' | 'info' | 'gana' | 'vale' | 'gloria' | 'tentos' | 'amuletos' | 'pila' | 'venda' | 'consumiveis' | 'mala';

type Tres = [SiglaDeAula, SiglaDeAula, SiglaDeAula];

export type PassoDaAula =
  /** O mestre explica; o aluno toca em "Continuar". */
  | { tipo: 'fala'; texto: string; alvo?: AlvoDaAula; semInfo?: boolean }
  /** Dá uma mão nova com estas cartas. */
  | { tipo: 'cartas'; minhas: Tres; dele: Tres; mao: Jogador; semInfo?: boolean }
  /** O aluno faz este lance. Com `procura`, a resposta só é destacada depois de um erro. */
  | { tipo: 'vez'; texto: string; lance: LanceDeAula; procura?: boolean; seErrar?: string }
  /** O adversário faz este lance. */
  | { tipo: 'dele'; lance: LanceDeAula }
  /** O aluno gasta um mate e troca estas cartas. */
  | { tipo: 'mate'; texto: string; sai: SiglaDeAula[]; entra: SiglaDeAula[] }
  | { tipo: 'pergunta'; texto: string; opcoes: string[]; certa: number; seErrar: string; semInfo?: boolean }
  /** O aluno abre a lista de cartas pelo botão "Cartas" e fecha. */
  | { tipo: 'ver_lista'; texto: string }
  /** Fecha a mão e conta a Glória (só no modo roguelike). `gloria` é o que tem que dar. */
  | { tipo: 'conta'; gloria: number }
  /** No Bolicho: abrir um item à venda, comprar e seguir viagem. */
  | { tipo: 'abrir_item'; texto: string; item: number }
  | { tipo: 'comprar'; texto: string; item: number }
  | { tipo: 'seguir_viagem'; texto: string };

export type Curso = 'truco' | 'corrida';
export interface Aula {
  id: string;
  curso: Curso;
  titulo: string;
  resumo: string;
  /** Meta de Glória da mesa (modo roguelike). */
  meta?: number;
  /** A aula começa no Bolicho e não na mesa. */
  noBolicho?: boolean;
  passos: PassoDaAula[];
}

export const NOME_CURSO: Record<Curso, string> = { truco: 'Truco', corrida: 'Corrida assombrada' };

export const AULAS: readonly Aula[] = [
  {
    id: 'vazas',
    curso: 'truco',
    titulo: 'As cartas e as vazas',
    resumo: 'Que carta ganha de qual, e como se vence uma mão.',
    passos: [
      { tipo: 'cartas', minhas: ['3c', '12o', '5p'], dele: ['2e', '11p', '6c'], mao: 0 },
      { tipo: 'fala', texto: 'Buenas! No truco, cada um recebe três cartas. Carta contra carta é uma vaza, e quem vence duas vazas leva a mão.' },
      { tipo: 'fala', alvo: 'minhas', texto: 'Estas são as suas. A ordem é própria do truco: o 3 é dos mais fortes, depois vem o 2, os ases, o rei, o cavalo e a sota. O 4 é o mais fraco.' },
      { tipo: 'ver_lista', texto: 'Não precisa decorar: a lista completa fica no botão "Cartas". Toque nele para ver. As suas aparecem com borda vermelha.' },
      { tipo: 'vez', lance: '3c', texto: 'Você começa. Abra com a mais forte: toque no 3 de copas.' },
      { tipo: 'dele', lance: '2e' },
      { tipo: 'fala', alvo: 'vazas', texto: 'O 3 ganha do 2, e a primeira vaza é sua. Quem vence a vaza abre a seguinte.' },
      { tipo: 'vez', lance: '5p', texto: 'Com uma vaza ganha, você pode gastar a carta fraca. Jogue o 5 e guarde o rei.', seErrar: 'Guarde o rei para o final. Agora gaste o 5 de paus.' },
      { tipo: 'dele', lance: '11p' },
      { tipo: 'dele', lance: '6c' },
      { tipo: 'vez', lance: '12o', texto: 'O cavalo ganhou do 5: uma vaza para cada um. Agora ele abriu com um 6. Feche com o rei!' },
      { tipo: 'fala', alvo: 'tentos', texto: 'Mão sua! Ela vale 1 tento, que é o ponto do truco. A partida vai até 12 tentos.' },
      { tipo: 'cartas', minhas: ['10c', '7e', '4p'], dele: ['3o', '10p', '5c'], mao: 1 },
      { tipo: 'fala', alvo: 'minhas', texto: 'Acima do 3 só há quatro cartas, as manilhas: ás de espadas (o espadão), ás de paus (o pauzão), 7 de espadas e 7 de ouros, nessa ordem.' },
      { tipo: 'dele', lance: '3o' },
      { tipo: 'vez', lance: '7e', procura: true, texto: 'Agora ele começou, com um 3. Qual das suas cartas ganha dele?', seErrar: 'Essa perde para o 3. Quem ganha é a manilha: o 7 de espadas.' },
      { tipo: 'vez', lance: '10c', texto: 'Isso! Agora abra a segunda vaza com a sota de copas.', seErrar: 'Deixe o 4 para depois. Jogue a sota de copas.' },
      { tipo: 'dele', lance: '10p' },
      { tipo: 'fala', alvo: 'vazas', texto: 'Sota contra sota empata: é a parda. Com uma vaza parda, leva a mão quem venceu a outra. Foi você!' },
      { tipo: 'pergunta', texto: 'Para fechar: qual destas é a mais forte?', opcoes: ['Rei de ouros', '2 de copas', '7 de copas'], certa: 1, seErrar: 'Essa não. O 2 só perde para os 3 e para as manilhas, e o 7 de copas não é manilha.' },
      { tipo: 'fala', texto: 'Isso mesmo, é o 2. Se esquecer a ordem no meio do jogo, ela está sempre no botão "Cartas".' },
    ],
  },
  {
    id: 'truco',
    curso: 'truco',
    titulo: 'Truco e retruco',
    resumo: 'Aumentar a aposta, aceitar, correr e blefar.',
    passos: [
      { tipo: 'cartas', minhas: ['3p', '1e', '6o'], dele: ['2c', '7c', '12e'], mao: 0 },
      { tipo: 'fala', texto: 'Uma mão vale 1 tento. Quem se sente forte canta truco, para ela valer 2. O outro escolhe: quero ou não quero.' },
      { tipo: 'vez', lance: 'truco', texto: 'Você tem o espadão, a carta mais forte de todas, e ainda um 3. Cante truco!' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'fala', alvo: 'vale', texto: 'Ele quis: agora a mão vale 2. Só quem aceitou pode aumentar de novo, então a palavra está com ele.' },
      { tipo: 'vez', lance: '3p', texto: 'Comece pelo 3 de paus e guarde o espadão.', seErrar: 'Guarde o espadão para a hora certa. Comece pelo 3 de paus.' },
      { tipo: 'dele', lance: '2c' },
      { tipo: 'vez', lance: '1e', texto: 'Falta uma vaza. Feche com o espadão!', seErrar: 'Não arrisque: o espadão ganha de qualquer carta.' },
      { tipo: 'dele', lance: '7c' },
      { tipo: 'fala', alvo: 'tentos', texto: '2 tentos numa mão só. Agora veja o outro lado.' },
      { tipo: 'cartas', minhas: ['4c', '10o', '5e'], dele: ['3e', '7o', '1c'], mao: 1 },
      { tipo: 'dele', lance: 'truco' },
      { tipo: 'vez', lance: 'nao_quero', texto: 'Ele trucou e a sua mão é fraca. Se não quiser, ele leva só 1 tento, em vez dos 2 que ganharia jogando.', seErrar: 'Com um 4, um 5 e uma sota fica difícil. Desta vez é melhor não querer.' },
      { tipo: 'fala', texto: 'Correr na hora certa também é jogar bem. Mas às vezes a resposta é aumentar.' },
      { tipo: 'cartas', minhas: ['7e', '1p', '2o'], dele: ['3c', '12c', '4e'], mao: 0 },
      { tipo: 'vez', lance: '7e', texto: 'Que mão! Abra com o 7 de espadas.', seErrar: 'Guarde essa. Abra com o 7 de espadas.' },
      { tipo: 'dele', lance: 'truco' },
      { tipo: 'vez', lance: 'retruco', texto: 'Ele trucou, mas você ainda tem o pauzão. Em vez de só querer, suba: retruco faz a mão valer 3.', seErrar: 'Com essa mão dá para mais. Cante retruco!' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'dele', lance: '3c' },
      { tipo: 'vez', lance: '1p', texto: 'A primeira foi sua. Agora o pauzão!', seErrar: 'O pauzão garante a mão. Jogue ele.' },
      { tipo: 'dele', lance: '12c' },
      { tipo: 'fala', alvo: 'tentos', texto: 'Mais 3 tentos! Depois do retruco ainda existe o vale quatro, que é o máximo.' },
      { tipo: 'cartas', minhas: ['4e', '6c', '11p'], dele: ['7p', '10e', '5o'], mao: 1 },
      { tipo: 'dele', lance: '7p' },
      { tipo: 'vez', lance: 'truco', texto: 'Suas cartas são fracas, mas ele não sabe disso. Cante truco mesmo assim: é o blefe.', seErrar: 'Hoje é dia de blefar. Cante truco!' },
      { tipo: 'dele', lance: 'nao_quero' },
      { tipo: 'fala', texto: 'Ele correu, e o tento é seu sem mostrar carta. Só não blefe sempre, que uma hora ele paga para ver.' },
    ],
  },
  {
    id: 'envido',
    curso: 'truco',
    titulo: 'Envido',
    resumo: 'A disputa de pontos do começo da mão.',
    passos: [
      { tipo: 'cartas', minhas: ['7c', '1p', '5c'], dele: ['12o', '6e', '4e'], mao: 0, semInfo: true },
      { tipo: 'fala', semInfo: true, texto: 'O envido é uma disputa à parte: quem tem mais pontos nas cartas. Só se canta na primeira vaza, antes de jogar a sua carta.' },
      { tipo: 'fala', semInfo: true, alvo: 'minhas', texto: 'Duas cartas do mesmo naipe valem 20 mais o número de cada uma. Você tem o 7 e o 5 de copas.' },
      { tipo: 'pergunta', semInfo: true, texto: 'Então, quantos pontos de envido você tem?', opcoes: ['12', '32', '35'], certa: 1, seErrar: 'Quase. São 20 pelas duas de copas, mais 7, mais 5.' },
      { tipo: 'fala', alvo: 'info', texto: 'Isso, 32! O jogo sempre mostra essa conta para você. Sota, cavalo e rei valem zero, e o máximo é 33.' },
      { tipo: 'vez', lance: 'envido', texto: '32 é um ótimo envido. Abra "Envido…" e cante o envido simples, que vale 2 tentos.', seErrar: 'Agora a hora é do envido simples, antes de jogar a carta.' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'fala', texto: 'Você 32, ele 30: os 2 tentos são seus. No empate, ganha quem é mão, ou seja, quem começou jogando.' },
      { tipo: 'vez', lance: '1p', texto: 'O envido passou, mas a mão continua. Abra com o pauzão.', seErrar: 'Comece pelo pauzão, para garantir a primeira vaza.' },
      { tipo: 'dele', lance: '12o' },
      { tipo: 'vez', lance: '7c', texto: 'Agora o 7 de copas, que ganha do 6, do 5 e do 4.', seErrar: 'O 7 de copas é mais forte que o 5. Jogue ele.' },
      { tipo: 'dele', lance: '4e' },
      { tipo: 'cartas', minhas: ['12c', '4o', '10e'], dele: ['7e', '6e', '3c'], mao: 1 },
      { tipo: 'dele', lance: 'envido' },
      { tipo: 'vez', lance: 'nao_quero', texto: 'Agora foi ele quem cantou, e você só tem 4 pontos. Se não quiser, ele leva 1 tento em vez de 2.', seErrar: 'Com 4 pontos não dá para querer nem subir. Responda "Não quero".' },
      { tipo: 'dele', lance: '3c' },
      { tipo: 'vez', lance: 'ir_ao_baralho', texto: 'Sua mão também não ganha desse 3. Dá para desistir dela: é ir ao baralho. Ele leva o que a mão vale, 1 tento.', seErrar: 'Desta vez, treine a desistência: toque em "Ir ao baralho".' },
      { tipo: 'cartas', minhas: ['7o', '6o', '2e'], dele: ['3p', '12c', '5c'], mao: 1 },
      { tipo: 'dele', lance: 'truco' },
      { tipo: 'fala', alvo: 'info', texto: 'Ele já saiu trucando, e você com 33 de envido! Não faz mal: o envido está primeiro. Dá para cantar envido antes de responder ao truco.' },
      { tipo: 'vez', lance: 'real_envido', texto: 'Com 33 ninguém passa na sua frente. Cante real envido, que vale 3.', seErrar: 'Aproveite os 33 pontos: cante real envido.' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'vez', lance: 'quero', texto: 'Mais 3 tentos! Agora o truco dele volta a esperar resposta. Você tem uma manilha: queira.', seErrar: 'Você tem o 7 de ouros e um 2. Pode querer!' },
      { tipo: 'dele', lance: '3p' },
      { tipo: 'vez', lance: '7o', texto: 'O 7 de ouros ganha do 3.', seErrar: 'Só a manilha ganha do 3: o 7 de ouros.' },
      { tipo: 'vez', lance: '2e', texto: 'E agora o 2 para fechar.', seErrar: 'O 2 é bem mais forte que o 6. Jogue ele.' },
      { tipo: 'dele', lance: '12c' },
      { tipo: 'fala', texto: 'Existe ainda a falta envido, que vale o que falta para fechar a partida. É para quando você tem muito ponto, ou muita coragem.' },
    ],
  },
  {
    id: 'flor',
    curso: 'truco',
    titulo: 'Flor',
    resumo: 'Três cartas do mesmo naipe valem ouro.',
    passos: [
      { tipo: 'cartas', minhas: ['7p', '4p', '11p'], dele: ['3e', '12o', '1c'], mao: 0 },
      { tipo: 'fala', alvo: 'minhas', texto: 'Três cartas do mesmo naipe são uma flor. Não vem toda hora, então quando vier, cante!' },
      { tipo: 'vez', lance: 'flor', texto: 'Suas três são de paus. Cante flor antes de jogar a primeira carta.', seErrar: 'Primeiro a flor! Depois da primeira carta não dá mais para cantar.' },
      { tipo: 'fala', alvo: 'tentos', texto: '3 tentos na hora, sem ninguém precisar aceitar. E a mão ainda continua, valendo o truco.' },
      { tipo: 'cartas', minhas: ['6o', '5o', '2o'], dele: ['7e', '5e', '3c'], mao: 1 },
      { tipo: 'dele', lance: 'envido' },
      { tipo: 'vez', lance: 'flor', texto: 'Ele cantou envido, mas você tem flor de novo. A flor anula o envido: cante!', seErrar: 'A flor vale mais que o envido. Cante flor!' },
      { tipo: 'fala', texto: 'Mais 3, e o envido dele não valeu nada. E se os dois tiverem flor?' },
      { tipo: 'cartas', minhas: ['7e', '6e', '3e'], dele: ['5c', '4c', '12c'], mao: 0 },
      { tipo: 'vez', lance: 'flor', texto: 'Você tem outra flor, de 36 pontos: 20 mais 7, 6 e 3. Cante!', seErrar: 'Cante a flor antes de tudo.' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'fala', alvo: 'tentos', texto: 'Ele também tinha, de 29. Flor contra flor vale 6 para a maior: você chegou a 12 tentos e venceu a partida!' },
      { tipo: 'fala', texto: 'Quem confia muito na sua flor pode responder com contraflor, para subir a aposta. Pronto, você já sabe jogar truco!' },
    ],
  },
  {
    id: 'gloria',
    curso: 'corrida',
    titulo: 'A Glória',
    resumo: 'O que você precisa juntar para vencer cada mesa.',
    meta: 300,
    passos: [
      { tipo: 'cartas', minhas: ['3e', '12c', '4o'], dele: ['2p', '10e', '5c'], mao: 0 },
      { tipo: 'fala', alvo: 'gloria', texto: 'Aqui o truco é o mesmo, mas o objetivo muda. Cada adversário é uma mesa, e para vencer você enche esta barra de Glória até a meta.' },
      { tipo: 'fala', alvo: 'tentos', texto: 'Ele não junta Glória: marca tentos. Se chegar a 12 antes de você bater a meta, a corrida inteira acaba.' },
      { tipo: 'vez', lance: '3e', texto: 'Vamos ver como se ganha Glória. Jogue o 3.', seErrar: 'Comece pela mais forte, o 3 de espadas.' },
      { tipo: 'dele', lance: '2p' },
      { tipo: 'vez', lance: '12c', texto: 'Agora o rei, para fechar a mão.', seErrar: 'O rei é mais forte que o 4. Jogue ele.' },
      { tipo: 'dele', lance: '10e' },
      { tipo: 'fala', alvo: 'vazas', texto: 'Mão sua! As cartas que venceram vaza dão Lastro, cada tento vale 20, e a Gana multiplica a soma. Olhe a conta.' },
      { tipo: 'conta', gloria: 86 },
      { tipo: 'fala', alvo: 'gloria', texto: 'Lastro 23, mais 20 do tento, vezes Gana 2: 86 de Glória. Falta bastante. O segredo é aumentar a Gana.' },
      { tipo: 'cartas', minhas: ['7o', '1e', '5p'], dele: ['3c', '12p', '4c'], mao: 0 },
      { tipo: 'fala', alvo: 'gana', texto: 'A Gana começa em 1 e aparece aqui. Vencer a mão soma 1, e cada canto que você vence soma mais.' },
      { tipo: 'vez', lance: 'truco', texto: 'Você tem o espadão e o 7 de ouros. Cante truco: vencer dá +1 de Gana e um tento a mais. Se ele quiser e você vencer, a Gana ainda é multiplicada por 1,5.', seErrar: 'Primeiro cante truco, para a mão valer mais.' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'vez', lance: '7o', texto: 'Abra com o 7 de ouros.', seErrar: 'Abra com o 7 de ouros e guarde o espadão.' },
      { tipo: 'dele', lance: '3c' },
      { tipo: 'vez', lance: '1e', texto: 'E feche com o espadão, que também tem o maior Lastro: 21.', seErrar: 'O espadão dá mais Lastro. Jogue ele.' },
      { tipo: 'dele', lance: '12p' },
      { tipo: 'conta', gloria: 342 },
      { tipo: 'fala', alvo: 'gloria', texto: 'Lastro 36, mais 40 de 2 tentos, vezes Gana 4,5: 342 numa mão só. Ele pagou para ver e perdeu: a Gana 3 virou 4,5. Você passou da meta e venceu a mesa!' },
    ],
  },
  {
    id: 'mate',
    curso: 'corrida',
    titulo: 'O mate e os cantos',
    resumo: 'Trocar cartas ruins e tirar Glória de cada canto.',
    meta: 650,
    passos: [
      { tipo: 'cartas', minhas: ['4c', '7o', '5p'], dele: ['6e', '5e', '12c'], mao: 0 },
      { tipo: 'fala', alvo: 'minhas', texto: 'Só o 7 de ouros presta aqui. Antes de cantar ou jogar, você pode gastar um mate e trocar até duas cartas. São 3 mates por mesa.' },
      { tipo: 'mate', sai: ['4c', '5p'], entra: ['6o', '3e'], texto: 'Toque em "Mate", marque o 4 e o 5 e depois toque em "Trocar 2".' },
      { tipo: 'fala', alvo: 'info', texto: 'Veio o 6 de ouros! Com o 7, dá 33 de envido, o maior que existe.' },
      { tipo: 'vez', lance: 'envido', texto: 'Envido também rende Glória. Abra "Envido…" e cante.', seErrar: 'Antes de jogar, aproveite os 33: cante envido.' },
      { tipo: 'dele', lance: 'quero' },
      { tipo: 'fala', alvo: 'gana', texto: 'Envido vencido: +1 de Gana, e os seus 33 pontos entram como Lastro. Ele pagou para ver, então a Gana ainda foi multiplicada por 1,5. Agora vença a mão.' },
      { tipo: 'vez', lance: '7o', texto: 'Jogue o 7 de ouros.', seErrar: 'Comece pela manilha, o 7 de ouros.' },
      { tipo: 'dele', lance: '12c' },
      { tipo: 'vez', lance: '3e', texto: 'E o 3 para fechar.', seErrar: 'O 3 é o mais forte que sobrou.' },
      { tipo: 'dele', lance: '6e' },
      { tipo: 'conta', gloria: 544 },
      { tipo: 'fala', alvo: 'gloria', texto: '544 de Glória! Repare: cantar e vencer vale muito mais do que só ganhar as vazas.' },
      { tipo: 'cartas', minhas: ['2c', '1o', '10p'], dele: ['5o', '4e', '6c'], mao: 1 },
      { tipo: 'dele', lance: '5o' },
      { tipo: 'vez', lance: 'truco', texto: 'Mão boa, e ele saiu com um 5. Cante truco.', seErrar: 'Cante truco antes de jogar.' },
      { tipo: 'dele', lance: 'nao_quero' },
      { tipo: 'fala', texto: 'Ele correu. Não faz mal: quando ele corre, o canto conta como vencido e as cartas da sua mão dão Lastro mesmo sem jogar.' },
      { tipo: 'conta', gloria: 159 },
      { tipo: 'fala', texto: 'E se ele corre tendo jogo para ganhar de você, é blefe: +1 de Gana.' },
      { tipo: 'fala', texto: 'Meta batida de novo! E guarde uma coisa: cada mate que sobra no fim da mesa vira 1 pila, o dinheiro do jogo.' },
    ],
  },
  {
    id: 'bolicho',
    curso: 'corrida',
    titulo: 'Bolicho e amuletos',
    resumo: 'Gastar a pila e montar o seu jogo.',
    meta: 360,
    noBolicho: true,
    passos: [
      { tipo: 'fala', alvo: 'pila', texto: 'Entre uma mesa e outra você passa no Bolicho. A pila que ganhou nas mesas se gasta aqui.' },
      { tipo: 'fala', alvo: 'venda', texto: 'O mais importante são os amuletos. Eles ficam com você até o fim da corrida e mudam a conta da Glória em toda mão. Cabem 5.' },
      { tipo: 'abrir_item', item: 0, texto: 'Toque no Tirador para ver o que ele faz.' },
      { tipo: 'comprar', item: 0, texto: '+1 de Gana toda vez que você vence a primeira vaza. Compre!' },
      { tipo: 'fala', alvo: 'consumiveis', texto: 'Causos são de usar uma vez só e mudam as suas cartas. Benzeduras deixam um jeito de jogar mais forte até o fim da corrida.' },
      { tipo: 'fala', alvo: 'mala', texto: 'A mala traz três coisas para você escolher uma. A benfeitoria é uma melhoria que vale para a corrida toda.' },
      { tipo: 'seguir_viagem', texto: 'Pila guardada também rende juros, então não precisa gastar tudo. Toque em "Seguir viagem".' },
      { tipo: 'cartas', minhas: ['7e', '2p', '6c'], dele: ['3c', '10o', '4e'], mao: 0 },
      { tipo: 'fala', alvo: 'amuletos', texto: 'O Tirador veio com você. Toque nele quando quiser lembrar o que faz.' },
      { tipo: 'vez', lance: '7e', texto: 'Vença a primeira vaza para o amuleto agir: jogue o 7 de espadas.', seErrar: 'O Tirador só age se você vencer a primeira vaza. Jogue o 7 de espadas.' },
      { tipo: 'dele', lance: '3c' },
      { tipo: 'vez', lance: '2p', texto: 'Agora o 2.', seErrar: 'O 2 é mais forte que o 6. Jogue ele.' },
      { tipo: 'dele', lance: '10o' },
      { tipo: 'conta', gloria: 147 },
      { tipo: 'fala', alvo: 'gloria', texto: 'Sem o amuleto seriam 98; com ele, 147. Amuletos que combinam entre si são o que faz você chegar longe.' },
      { tipo: 'fala', texto: 'A corrida tem 8 pagos, com três mesas cada: Peão, Capataz e Patrão. O Patrão é o chefe e traz uma regra só dele, que você vê antes de jogar.' },
      { tipo: 'fala', texto: 'As metas sobem a cada pago, e perder uma mesa acaba a corrida. Faz parte: cada tentativa ensina um pouco. Boa sorte!' },
    ],
  },
];

export const aulasDo = (curso: Curso): Aula[] => AULAS.filter((a) => a.curso === curso);

/** Uma mesa em que as cartas são escolhidas pelo roteiro. */
class MesaDeAula extends Mesa {
  darCombinado(minhas: Carta[], dele: Carta[], mao: Jogador): Mao {
    this.proximoMao = mao;
    return this.novaMao([minhas, dele]);
  }
  /** As próximas cartas que o mate traz. */
  combinarCompra(cartas: Carta[]): void {
    this.restoJogador = [...cartas, ...this.restoJogador.filter((c) => !cartas.some((x) => mesmaCarta(x, c)))];
  }
}

/** Uma aula em andamento: em que passo está e a mesa em que ela acontece. */
export class AulaEmAndamento {
  readonly corrida = new Corrida(() => 0.5);
  private _mesa: MesaDeAula | null = null;
  private _indice = 0;
  /** Tentos do aluno nas mãos já fechadas. */
  private tentosFechados = 0;

  constructor(readonly aula: Aula) {
    if (!aula.noBolicho) return;
    const c = this.corrida;
    c.pila = 9;
    c.fase = 'bolicho';
    c.oferta = [
      { tipo: 'amuleto', id: 'tirador', preco: c.precoAmuleto('tirador') },
      { tipo: 'amuleto', id: 'cuia_do_vo', preco: c.precoAmuleto('cuia_do_vo') },
      { tipo: 'amuleto', id: 'pala_de_la', preco: c.precoAmuleto('pala_de_la') },
      { tipo: 'amuleto', id: 'bombacha_remendada', preco: c.precoAmuleto('bombacha_remendada') },
      { tipo: 'causo', id: 'ferreiro', preco: 3 },
      { tipo: 'causo', id: 'lavadeira', preco: 3 },
      { tipo: 'causo', id: 'payador', preco: 3 },
      { tipo: 'benzedura', alvo: 'envido', preco: c.precoBenzedura },
      { tipo: 'benzedura', alvo: 'truco', preco: c.precoBenzedura },
      { tipo: 'benzedura', alvo: 'flor', preco: c.precoBenzedura },
      { tipo: 'mala', mala: 'causos', preco: 4 },
    ];
    c.benfeitoriaAVenda = { id: 'poco_dagua', preco: 10 };
  }

  get indice(): number {
    return this._indice;
  }
  /** O passo de agora; `null` quando a aula acabou. */
  get passo(): PassoDaAula | null {
    return this.aula.passos[this._indice] ?? null;
  }
  get terminou(): boolean {
    return this.passo === null;
  }
  /** A mesa da aula. No Bolicho ela só começa depois de seguir viagem. */
  get mesa(): Mesa {
    return this.sentar();
  }
  get mao(): Mao | null {
    return (this._mesa?.maoAtual as Mao | null | undefined) ?? null;
  }
  /** Tentos do aluno, contando a mão em jogo. */
  get tentos(): number {
    return this.tentosFechados + (this.mao?.pontos[0] ?? 0);
  }

  private sentar(): MesaDeAula {
    if (!this._mesa) {
      const c = this.corrida;
      // No curso de truco ninguém conta Glória: a meta nunca chega.
      this._mesa = c.sentar(new MesaDeAula({ ...c.opcoesDaMesa(), metaGloria: this.aula.meta ?? Infinity }));
    }
    return this._mesa;
  }

  avancar(): void {
    this._indice++;
  }
  /** Volta um passo (o aluno fechou o item sem comprar). */
  voltar(): void {
    this._indice--;
  }

  /** Dá as cartas do passo atual e segue. */
  darCartas(): Mao {
    const p = this.exigir('cartas');
    this.fecharMao();
    const mao = this.sentar().darCombinado(p.minhas.map(cartaDaAula), p.dele.map(cartaDaAula), p.mao);
    this.avancar();
    return mao;
  }

  /** O lance é o que a aula pede agora? */
  ehOLance(acao: Acao): boolean {
    const p = this.passo;
    return (p?.tipo === 'vez' || p?.tipo === 'dele') && chaveAcao(acaoDaAula(p.lance)) === chaveAcao(acao);
  }

  /** Faz o lance do passo atual (do aluno ou do adversário) e segue. */
  fazerLance(): void {
    const p = this.passo;
    if (p?.tipo !== 'vez' && p?.tipo !== 'dele') throw new Error('Não é hora de lance.');
    if (this.mao!.quemDecide !== (p.tipo === 'vez' ? 0 : 1)) throw new Error('Não é a vez de quem o roteiro diz.');
    this.mao!.aplicar(acaoDaAula(p.lance));
    this.avancar();
  }

  /** O aluno marcou estas cartas para trocar: são as que a aula pede? */
  ehATroca(cartas: readonly Carta[]): boolean {
    const p = this.passo;
    if (p?.tipo !== 'mate') return false;
    const sai = p.sai.map(cartaDaAula);
    return sai.length === cartas.length && sai.every((s) => cartas.some((c) => mesmaCarta(c, s)));
  }

  trocar(): void {
    const p = this.exigir('mate');
    const mesa = this.sentar();
    mesa.combinarCompra(p.entra.map(cartaDaAula));
    mesa.trocarCartas(p.sai.map(cartaDaAula));
    this.avancar();
  }

  /** Fecha a mão e conta a Glória. */
  contar(): ResumoGloria {
    this.exigir('conta');
    const resumo = this.fecharMao()!;
    this.avancar();
    return resumo;
  }

  /** Fecha a mão em jogo. Uma mão que já ensinou o que tinha para ensinar é cortada no meio. */
  private fecharMao(): ResumoGloria | null {
    const mao = this.mao;
    if (!mao) return null;
    mao.interromper();
    this.tentosFechados += mao.pontos[0];
    return this._mesa!.encerrarMao();
  }

  private exigir<T extends PassoDaAula['tipo']>(tipo: T): Extract<PassoDaAula, { tipo: T }> {
    const p = this.passo;
    if (p?.tipo !== tipo) throw new Error(`O roteiro não está em "${tipo}".`);
    return p as Extract<PassoDaAula, { tipo: T }>;
  }
}
