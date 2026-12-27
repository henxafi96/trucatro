import { AMULETOS, type AmuletoNaCorrida, type Estilo, miuda } from './amuletos';
import { type Carta, NAIPES, ehManilha } from './cartas';
import type { IdNemesis } from './chefes';
import type { Benzedura, Conquista, NiveisBenzedura } from './gloria';
import type { LeituraDaMao } from './mao';

/**
 * O nêmesis: um rival que repara na sua build e toma o lugar de um Capataz, uma vez por corrida.
 * Nenhum contra-ataque desliga amuleto nem corta Glória: ele muda o risco, não a build.
 */

/** Pago em que o nêmesis espera, no lugar do Capataz. */
export const PAGO_DO_NEMESIS = 6;
/** Quem foge dele uma vez o reencontra neste pago, e aí não dá mais para pular. */
export const PAGO_DA_VOLTA = 7;
/** Quanto a meta dele é maior que a do Capataz. */
export const FATOR_META_NEMESIS = 1.25;
/** Tentos do Capinador a cada flor sua e do Adagueiro a cada mão vencida com manilha. */
export const TENTOS_POR_FLOR = 1;
export const TENTOS_POR_MANILHA = 1;

export interface Nemesis {
  id: IdNemesis;
  /** Pago em que ele está esperando. */
  pago: number;
  /** O jogador já pulou a mesa dele uma vez. */
  fugiu?: boolean;
}

/** O que o nêmesis enxerga da corrida: tudo o que está à vista de quem olha o jogador jogar. */
export interface BuildAVista {
  amuletos: readonly AmuletoNaCorrida[];
  baralho: readonly Carta[];
  niveis: NiveisBenzedura;
  vitoriasPorCanto: Partial<Record<Conquista, number>>;
}

const ESTILOS: Record<IdNemesis, readonly Estilo[]> = {
  escrivao: ['envido'],
  capinador: ['flor', 'naipe'],
  sao_tome: ['truco'],
  adagueiro: ['manilha'],
  estancieiro: ['miudeza'],
};
/** As benzeduras que puxam para o lado de cada um. */
const BENZEDURAS_DE: Partial<Record<IdNemesis, readonly Benzedura[]>> = {
  escrivao: ['envido'],
  capinador: ['flor'],
  sao_tome: ['truco', 'blefe'],
};
const CANTOS: Partial<Record<IdNemesis, readonly Conquista[]>> = {
  escrivao: ['envido', 'real_envido', 'falta_envido'],
  capinador: ['flor', 'contraflor', 'contraflor_resto'],
  sao_tome: ['truco', 'retruco', 'vale_quatro', 'blefe'],
};
/** Quanto pesa cada amuleto: os estilos com menos amuletos no jogo dizem mais sobre a build. */
const PESO_AMULETO: Record<IdNemesis, number> = { escrivao: 2, capinador: 1.75, sao_tome: 1.75, adagueiro: 4, estancieiro: 2.5 };
/** Quanto pesa cada vitória por canto: truco se ganha em quase toda mão, flor é rara. */
const PESO_VITORIA: Partial<Record<IdNemesis, number>> = { escrivao: 0.1, capinador: 0.2, sao_tome: 0.04 };

/** Quanto a build puxa para o lado que cada nêmesis combate. */
export function forcaDaBuild(b: BuildAVista): Record<IdNemesis, number> {
  const nota = {} as Record<IdNemesis, number>;
  for (const id of Object.keys(ESTILOS) as IdNemesis[]) {
    let n = PESO_AMULETO[id] * b.amuletos.filter((a) => (AMULETOS[a.id].estilos ?? []).some((e) => ESTILOS[id].includes(e))).length;
    for (const canto of CANTOS[id] ?? []) {
      n += (PESO_VITORIA[id] ?? 0) * (b.vitoriasPorCanto[canto] ?? 0);
    }
    for (const benz of BENZEDURAS_DE[id] ?? []) n += Math.max(0, (b.niveis[benz] ?? 1) - 1);
    nota[id] = n;
  }
  // O baralho: o que passa do comum (4 manilhas, 12 miúdas, 10 cartas de cada naipe).
  const maiorNaipe = Math.max(...NAIPES.map((n) => b.baralho.filter((c) => c.naipe === n).length));
  nota.adagueiro += 1.5 * Math.max(0, b.baralho.filter(ehManilha).length - 4);
  nota.estancieiro += 0.75 * Math.max(0, b.baralho.filter(miuda).length - 12);
  nota.capinador += 0.5 * Math.max(0, maiorNaipe - 10);
  return nota;
}

/** O nêmesis desta build: o que combate o lado mais forte dela. */
export function escolherNemesis(b: BuildAVista): IdNemesis {
  const nota = forcaDaBuild(b);
  return (Object.keys(nota) as IdNemesis[]).reduce((melhor, id) => (nota[id] > nota[melhor] ? id : melhor));
}

/** Capinador: tentos que ele ganha pela flor cantada nesta mão. */
export const tentosDaFlor = (mao: Pick<LeituraDaMao, 'eventos'>): number =>
  mao.eventos.some((e) => e.tipo === 'cantou' && e.jogador === 0 && e.canto === 'flor') ? TENTOS_POR_FLOR : 0;

/** Adagueiro: tentos que ele ganha quando o jogador leva vaza com manilha nesta mão. */
export const tentosDaManilha = (mao: Pick<LeituraDaMao, 'vazas'>): number =>
  mao.vazas.some((v) => v.vencedor === 0 && v.cartas[0] && ehManilha(v.cartas[0])) ? TENTOS_POR_MANILHA : 0;
