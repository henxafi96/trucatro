import { type AmuletoNaCorrida, figura, miuda } from './amuletos';
import { type Carta, criarBaralho } from './cartas';

/** Baralho de saída: com que cartas (e amuletos) a corrida começa. O jogador escolhe antes da primeira mesa. */
export type IdBaralho = 'normal' | 'florido' | 'miudo';

export interface DefinicaoBaralho {
  nome: string;
  descricao: string;
  /** Monta as cartas do começo da corrida. */
  cartas: () => Carta[];
  /** Amuletos que já vêm com o baralho. */
  amuletos?: readonly AmuletoNaCorrida[];
}

/** Cópias de verdade: cada carta em dobro precisa ser outra carta, porque a mesa reconhece a carta pelo próprio objeto. */
const copias = (cartas: readonly Carta[]): Carta[] => cartas.map((c) => ({ ...c }));

export const BARALHOS: Record<IdBaralho, DefinicaoBaralho> = {
  normal: {
    nome: 'Baralho Normal',
    descricao: 'As 40 cartas do truco, uma de cada. Serve para qualquer jogo.',
    cartas: criarBaralho,
  },
  florido: {
    nome: 'Baralho Florido',
    descricao: 'Sem espadas (nem o espadão) e com todas as copas em dobro. A flor vem muito mais.',
    cartas: () => {
      const b = criarBaralho();
      return [...b.filter((c) => c.naipe !== 'espadas'), ...copias(b.filter((c) => c.naipe === 'copas'))];
    },
  },
  miudo: {
    nome: 'Baralho Miúdo',
    descricao: 'Sem sota, cavalo e rei, e com os 4, 5 e 6 em dobro. Já vem com o amuleto Peonada, que ocupa uma vaga.',
    cartas: () => {
      const b = criarBaralho();
      return [...b.filter((c) => !figura(c)), ...copias(b.filter(miuda))];
    },
    // Ocupa vaga de propósito: de graça na vaga (Assombrada), o Miúdo vencia 80% contra 64% do Normal no simulador.
    amuletos: [{ id: 'peonada' }],
  },
};
export const IDS_BARALHOS = Object.keys(BARALHOS) as IdBaralho[];
