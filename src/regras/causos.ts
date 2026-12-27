/**
 * Causos: consumíveis de uso único. O jogador carrega no máximo 2 (3 com a Mala de Garupa).
 * - uso 'mao': na mesa, no começo de uma mão (enquanto dá para tomar mate), sobre cartas
 *   da sua mão. A carta muda na hora e fica assim no baralho.
 * - uso 'mesa': só durante uma mesa; vale para a mão ou a mesa em que é usado.
 * - uso 'livre': na mesa ou no Bolicho.
 * Visagens são causos raros e muito fortes, quase sempre com um preço; só saem da Mala de Causos.
 */
export type IdCauso =
  | 'ferreiro'
  | 'payador'
  | 'lavadeira'
  | 'gaiteiro'
  | 'ferrador'
  | 'garimpeiro'
  | 'padre'
  | 'pedreiro'
  | 'vidraceiro'
  | 'mascarado'
  | 'compadre'
  | 'casamenteira'
  | 'aparte'
  | 'boiada'
  | 'guasqueiro'
  | 'benzedeira'
  | 'contrabandista'
  | 'tropeiro'
  | 'contador'
  | 'andarilho'
  | 'bombeiro'
  | 'carreira'
  | 'romaria'
  | 'corpo_seco'
  | 'boiuna'
  | 'caipora'
  | 'curupira'
  | 'pisadeira'
  | 'anhanga'
  | 'caa_yari'
  | 'angoera'
  | 'ao_ao';

export type UsoCauso = 'mao' | 'mesa' | 'livre';

export interface DefinicaoCauso {
  nome: string;
  descricao: string;
  uso: UsoCauso;
  /** Quantas cartas da mão o causo pede (0 = nenhuma). */
  cartas: number;
  minimo: number;
  /** Como escolher as cartas (aparece na mesa enquanto você escolhe). */
  dica?: string;
  /** Visagem: rara, forte, só na Mala de Causos. */
  visagem?: boolean;
}

const naMao = (cartas: number, minimo: number, dica: string) => ({ uso: 'mao' as const, cartas, minimo, dica });
const livre = { uso: 'livre' as const, cartas: 0, minimo: 0 };
const naMesa = { uso: 'mesa' as const, cartas: 0, minimo: 0 };

export const CAUSOS: Record<IdCauso, DefinicaoCauso> = {
  ferreiro: {
    nome: 'Causo do Ferreiro',
    descricao: 'Até 2 cartas da mão sobem um degrau no truco, sem trocar de naipe. A mais forte de cada naipe não sobe.',
    ...naMao(2, 1, 'Escolha até 2 cartas para subir'),
  },
  payador: {
    nome: 'Causo do Payador',
    descricao: 'Até 2 cartas negras da mão (sota, cavalo ou rei) viram 7, sem trocar de naipe.',
    ...naMao(2, 1, 'Escolha até 2 sotas, cavalos ou reis'),
  },
  lavadeira: {
    nome: 'Causo da Lavadeira',
    descricao: 'Escolha 2 ou 3 cartas da mão: todas ficam com o naipe da primeira escolhida.',
    ...naMao(3, 2, 'Primeiro a carta do naipe que fica, depois as que mudam'),
  },
  gaiteiro: {
    nome: 'Causo do Gaiteiro',
    descricao: 'Põe no baralho uma cópia de 1 carta da mão, com marca e tudo.',
    ...naMao(1, 1, 'Escolha a carta para copiar'),
  },
  ferrador: { nome: 'Causo do Ferrador', descricao: 'Marca de Ferro em até 2 cartas da mão.', ...naMao(2, 1, 'Escolha até 2 cartas') },
  garimpeiro: {
    nome: 'Causo do Garimpeiro',
    descricao: 'Marca de Ouro em até 2 cartas da mão. Ouro: 3 pila quando a carta vem na sua mão, uma vez por mão.',
    ...naMao(2, 1, 'Escolha até 2 cartas'),
  },
  padre: { nome: 'Causo do Padre', descricao: 'Marca Benta em 1 carta da mão.', ...naMao(1, 1, 'Escolha 1 carta') },
  pedreiro: {
    nome: 'Causo do Pedreiro',
    descricao: 'Marca de Pedra em até 2 cartas da mão. Pedra: empata com as cartas até 3 degraus acima, e cada empate dá +2 de Gana.',
    ...naMao(2, 1, 'Escolha até 2 cartas'),
  },
  vidraceiro: { nome: 'Causo do Vidraceiro', descricao: 'Marca de Vidro em 1 carta da mão.', ...naMao(1, 1, 'Escolha 1 carta') },
  mascarado: { nome: 'Causo do Mascarado', descricao: 'Marca Coringa em 1 carta da mão.', ...naMao(1, 1, 'Escolha 1 carta') },
  compadre: {
    nome: 'Causo do Compadre',
    descricao: 'Escolha 2 cartas da mão: a segunda fica com o número da primeira, sem trocar de naipe.',
    ...naMao(2, 2, 'Primeiro o número que fica, depois a carta que muda'),
  },
  casamenteira: {
    nome: 'Causo da Casamenteira',
    descricao: 'Escolha 2 cartas da mão, de naipes diferentes: a primeira fica com o naipe da segunda, e a segunda sai do baralho depois desta mão.',
    ...naMao(2, 2, 'Primeiro a carta que muda, depois a que sai'),
  },
  aparte: {
    nome: 'Causo do Aparte',
    descricao: 'Até 2 cartas da mão saem do baralho depois desta mão (ele não fica com menos de 20).',
    ...naMao(2, 1, 'Escolha até 2 cartas para apartar'),
  },
  boiada: {
    nome: 'Causo da Boiada',
    descricao: 'Entram no baralho 3 cartas ao acaso do naipe da carta que você escolher.',
    ...naMao(1, 1, 'Escolha a carta do naipe'),
  },
  guasqueiro: {
    nome: 'Causo do Guasqueiro',
    descricao: 'Escolha 2 cartas da mão: a marca da primeira vai também para a segunda.',
    ...naMao(2, 2, 'Primeiro a carta com marca, depois a que ganha'),
  },
  benzedeira: {
    nome: 'Causo da Benzedeira',
    descricao: '+1 nível na sua benzedura mais alta.',
    ...livre,
  },
  contrabandista: { nome: 'Causo do Contrabandista', descricao: 'Dobra o seu pila (no máximo +20).', ...livre },
  tropeiro: { nome: 'Causo do Tropeiro', descricao: 'Ganha o preço de venda de todos os seus amuletos somado (no máximo 20 pila).', ...livre },
  contador: { nome: 'Causo do Contador de Causos', descricao: 'Ganha 2 causos ao acaso (se tiver vaga).', ...livre },
  andarilho: { nome: 'Causo do Andarilho', descricao: 'Ganha um amuleto Incomum ao acaso (precisa de vaga).', ...livre },
  bombeiro: { nome: 'Causo do Bombeiro', descricao: 'Mostra as 3 cartas do adversário nesta mão. Bombear é espiar.', ...naMesa },
  carreira: { nome: 'Causo da Carreira', descricao: 'O Lastro desta mão vale em dobro.', ...naMesa },
  romaria: { nome: 'Causo da Romaria', descricao: 'Gana ×1,5 nesta mão.', ...naMesa },
  corpo_seco: {
    nome: 'Corpo-Seco',
    descricao: '1 carta da mão vira espadão (com a marca que tinha). Uma carta ao acaso do baralho é destruída.',
    ...naMao(1, 1, 'Escolha a carta que vira espadão'),
    visagem: true,
  },
  boiuna: {
    nome: 'Boiúna',
    descricao: 'Destrói 1 carta da mão no baralho e põe 2 cópias de outra carta da mão.',
    ...naMao(2, 2, 'Primeiro a carta que some, depois a que ganha 2 cópias'),
    visagem: true,
  },
  caipora: {
    nome: 'Caipora',
    descricao: 'O amuleto mais à direita ganha um acabamento ao acaso (Prateado, Dourado ou Encantado). O mais à esquerda é destruído.',
    ...livre,
    visagem: true,
  },
  curupira: {
    nome: 'Curupira',
    descricao: 'As 3 cartas da mão viram cópias da que você escolher. Você perde todo o pila.',
    ...naMao(1, 1, 'Escolha a carta que vai ser copiada'),
    visagem: true,
  },
  pisadeira: {
    nome: 'Pisadeira',
    descricao: '1 amuleto ao acaso fica Assombrado (não ocupa vaga). Você perde 1 mate por mesa até o fim da corrida.',
    ...livre,
    visagem: true,
  },
  anhanga: { nome: 'Anhangá', descricao: 'As 5 benzeduras sobem 1 nível.', ...livre, visagem: true },
  caa_yari: {
    nome: 'Caá-Yari',
    descricao: 'Escolha 2 cartas de naipes diferentes: 5 cartas ao acaso do baralho com o naipe da primeira passam para o naipe da segunda.',
    ...naMao(2, 2, 'Primeiro o naipe que muda, depois o que fica'),
    visagem: true,
  },
  angoera: {
    nome: 'Angoera',
    descricao: 'Escolha 2 cartas: todas as cartas do baralho com o número da primeira ficam com o número da segunda. Você perde metade do pila.',
    ...naMao(2, 2, 'Primeiro o número que muda, depois o que fica'),
    visagem: true,
  },
  ao_ao: {
    nome: 'Ao Ao',
    descricao: 'Escolha 1 carta: todas as do mesmo número somem do baralho (ele não fica com menos de 20).',
    ...naMao(1, 1, 'Escolha o número que vai sumir'),
    visagem: true,
  },
};

export const TODOS_OS_CAUSOS = Object.keys(CAUSOS) as IdCauso[];
/** Causos comuns (os que aparecem no Bolicho). */
export const IDS_CAUSOS = TODOS_OS_CAUSOS.filter((id) => !CAUSOS[id].visagem);
export const IDS_VISAGENS = TODOS_OS_CAUSOS.filter((id) => CAUSOS[id].visagem);
/** Chance de cada opção da Mala de Causos ser uma visagem. */
export const CHANCE_VISAGEM = 0.2;
export const MAX_CAUSOS = 2;
export const PRECO_CAUSO = 3;

/** Quanto o Bolicho paga por um causo guardado: 1 pila, ou 2 por uma visagem. */
export function precoVendaCauso(id: IdCauso): number {
  return CAUSOS[id].visagem ? 2 : Math.floor(PRECO_CAUSO / 2);
}
/** O baralho não fica menor que isso (serviço de tirar carta, causos que tiram cartas). */
export const BARALHO_MINIMO = 20;
