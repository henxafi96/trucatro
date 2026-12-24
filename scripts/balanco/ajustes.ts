// Ideias em teste: só valem dentro do simulador, sem mexer no jogo.
// Se uma ideia for aprovada, ela passa para src/regras/ (com teste) e sai daqui.

import { AMULETOS, type Carta, type DefinicaoAmuleto, IDS_AMULETOS, type IdAmuleto, type Mao, criarBaralho } from '../../src/regras';

const miuda = (c: Carta) => c.numero >= 4 && c.numero <= 6;
const figura = (c: Carta) => c.numero >= 10;

/** Amuletos que ainda não existem no jogo. */
const NOVOS = {
  muda_de_flor: {
    nome: 'Muda de Flor',
    descricao: 'As cartas que entram no mate vêm do naipe mais comum entre as que você ficou.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['flor', 'naipe'],
  },
  peonada: {
    nome: 'Peonada',
    descricao: 'Seus 4, 5 e 6 vencem sota, cavalo e rei do adversário.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    vantagem: (minha, dele) => miuda(minha) && figura(dele),
  },
  formigueiro: {
    nome: 'Formigueiro',
    descricao: '+1 Gana por 4, 5 ou 6 que você jogou, vencendo a vaza ou não.',
    raridade: 'incomum',
    preco: 6,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const n = mao.vazas.filter((v) => v.cartas[0] && miuda(v.cartas[0])).length;
      if (!n) return null;
      p.gana += n;
      return `+${n} Gana`;
    },
  },
  enxame: {
    nome: 'Enxame',
    descricao: 'Gana ×1,3 por 4, 5 ou 6 que você jogou, vencendo a vaza ou não.',
    raridade: 'raro',
    preco: 9,
    estilos: ['miudeza'],
    pontuar: (p, { mao }) => {
      const n = mao.vazas.filter((v) => v.cartas[0] && miuda(v.cartas[0])).length;
      if (!n) return null;
      p.gana *= 1.3 ** n;
      return `×${(1.3 ** n).toFixed(1)} Gana`;
    },
  },
} satisfies Record<string, DefinicaoAmuleto>;

type IdNovo = keyof typeof NOVOS;

/**
 * - amuletos novos: entram no sorteio do Bolicho;
 * - tinturaria: serviço do Bolicho que troca o naipe de 1 carta (3 pila, +1 a cada uso);
 * - baralho_florido: começa sem espadas e com copas em dobro;
 * - baralho_miudo: começa sem sota, cavalo e rei, com 4, 5 e 6 em dobro.
 * - comuns_fortes: Chiripá dá +4 Gana, Rapadura +20 de Lastro por miúda e Cusco Fiel Gana ×2;
 * - jogada_miudeza: regra de base, vencer a mão tendo jogado 2 miúdas dá +3 Gana, sem amuleto.
 */
export type Ideia = IdNovo | 'jogada_miudeza' | 'comuns_fortes' | 'tinturaria' | 'baralho_florido' | 'baralho_miudo';

export const ehNovo = (i: string): i is IdNovo => i in NOVOS;
/** O id de um amuleto novo, no tipo do jogo. */
export const idNovo = (i: IdNovo) => i as unknown as IdAmuleto;

const HOJE = { chiripa: AMULETOS.chiripa, rapadura: AMULETOS.rapadura, cusco_fiel: AMULETOS.cusco_fiel };
/** Os três comuns de miudeza com efeito maior. */
const FORTES: typeof HOJE = {
  chiripa: {
    ...HOJE.chiripa,
    pontuar: (p, ctx, eu) => {
      if (!HOJE.chiripa.pontuar!(p, ctx, eu)) return null;
      p.gana += 2;
      return '+4 Gana';
    },
  },
  rapadura: {
    ...HOJE.rapadura,
    pontuar: (p, { mao }) => {
      const n = mao.vazas.filter((v) => v.cartas[0] && miuda(v.cartas[0])).length;
      if (!n) return null;
      p.lastro += 20 * n;
      return `+${20 * n} Lastro`;
    },
  },
  cusco_fiel: {
    ...HOJE.cusco_fiel,
    pontuar: (p, { mao }) => {
      if (mao.vencedor !== 0 || mao.vazas[0]?.vencedor !== 1) return null;
      p.gana *= 2;
      return '×2 Gana';
    },
  },
};

/** Põe no sorteio os amuletos novos pedidos (e tira os da corrida anterior). */
export function aplicarIdeias(ideias: readonly Ideia[] = []): void {
  for (const id of Object.keys(NOVOS) as IdNovo[]) {
    const k = IDS_AMULETOS.indexOf(idNovo(id));
    if (k >= 0) IDS_AMULETOS.splice(k, 1);
    delete (AMULETOS as Partial<typeof AMULETOS>)[idNovo(id)];
  }
  Object.assign(AMULETOS, ideias.includes('comuns_fortes') ? FORTES : HOJE);
  for (const i of ideias) {
    if (!ehNovo(i)) continue;
    AMULETOS[idNovo(i)] = NOVOS[i];
    IDS_AMULETOS.push(idNovo(i));
  }
}

/** Baralho com que a corrida começa. */
export function baralhoInicial(ideias: readonly Ideia[]): Carta[] {
  const b = criarBaralho();
  if (ideias.includes('baralho_florido')) return [...b.filter((c) => c.naipe !== 'espadas'), ...b.filter((c) => c.naipe === 'copas')];
  if (ideias.includes('baralho_miudo')) return [...b.filter((c) => !figura(c)), ...b.filter(miuda)];
  return b;
}

/** Regra de base em teste: a Gana a mais por vencer a mão com 2 ou mais miúdas jogadas. */
export function ganaDaMiudeza(mao: Mao): number {
  const n = mao.vazas.filter((v) => v.cartas[0] && miuda(v.cartas[0])).length;
  return mao.vencedor === 0 && n >= 2 ? 3 : 0;
}

export const PRECO_TINTURARIA = 3;
