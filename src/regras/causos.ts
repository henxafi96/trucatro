/**
 * Causos: consumíveis de uso único, usados no Bolicho. O jogador carrega no máximo 2.
 * Alguns pedem cartas do baralho (`cartas`: quantas no máximo, `minimo`: quantas no mínimo).
 */
export type IdCauso =
  | 'ferreiro'
  | 'lavadeira'
  | 'gaiteiro'
  | 'carneador'
  | 'benzedeira'
  | 'contrabandista'
  | 'peregrino'
  | 'ferrador'
  | 'payador';

export interface DefinicaoCauso {
  nome: string;
  descricao: string;
  /** Quantas cartas do baralho o causo pede (0 = nenhuma). */
  cartas: number;
  minimo: number;
}

export const CAUSOS: Record<IdCauso, DefinicaoCauso> = {
  ferreiro: {
    nome: 'Causo do Ferreiro',
    descricao: 'Até 2 cartas sobem um degrau no truco, sem trocar de naipe. A mais forte de cada naipe (espadão, pauzão, 7 de ouros e 3 de copas) não sobe.',
    cartas: 2,
    minimo: 1,
  },
  lavadeira: {
    nome: 'Causo da Lavadeira',
    descricao: 'Escolha até 3 cartas: todas ficam com o naipe da primeira escolhida.',
    cartas: 3,
    minimo: 2,
  },
  gaiteiro: {
    nome: 'Causo do Gaiteiro',
    descricao: 'Faz uma cópia de 1 carta, com marca e tudo.',
    cartas: 1,
    minimo: 1,
  },
  carneador: {
    nome: 'Causo do Carneador',
    descricao: 'Tira até 2 cartas do seu baralho.',
    cartas: 2,
    minimo: 1,
  },
  benzedeira: {
    nome: 'Causo da Benzedeira',
    descricao: '+1 nível de benzedura no canto que você mais venceu na corrida.',
    cartas: 0,
    minimo: 0,
  },
  contrabandista: {
    nome: 'Causo do Contrabandista',
    descricao: 'Dobra o seu pila (no máximo +20).',
    cartas: 0,
    minimo: 0,
  },
  peregrino: {
    nome: 'Causo do Peregrino',
    descricao: 'Ganha um amuleto Comum ao acaso (precisa de espaço).',
    cartas: 0,
    minimo: 0,
  },
  ferrador: {
    nome: 'Causo do Ferrador',
    descricao: 'Grava uma marca ao acaso em 1 carta.',
    cartas: 1,
    minimo: 1,
  },
  payador: {
    nome: 'Causo do Payador',
    descricao: 'Até 2 cartas descem um degrau no truco, sem trocar de naipe (rei vira cavalo, sota vira 7). Bom para envido e miudezas. O 4 não desce.',
    cartas: 2,
    minimo: 1,
  },
};

export const IDS_CAUSOS = Object.keys(CAUSOS) as IdCauso[];
export const MAX_CAUSOS = 2;
export const PRECO_CAUSO = 3;
/** O Carneador não deixa o baralho ficar menor que isso. */
export const BARALHO_MINIMO = 20;
