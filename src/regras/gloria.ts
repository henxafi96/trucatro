import { lastro as lastroDaCarta } from './cartas';
import type { Canto, Jogador, Mao } from './mao';

/** Jogadas sem canto que também podem ser benzidas (ganhar nível). */
export type JogadaEspecial = 'vaza_seca' | 'parda_vencida';
export type Benzivel = Canto | JogadaEspecial;

export const BENZIVEIS: Benzivel[] = [
  'envido',
  'real_envido',
  'falta_envido',
  'flor',
  'contraflor',
  'truco',
  'retruco',
  'vale_quatro',
  'vaza_seca',
  'parda_vencida',
];

/** Quanto cada canto vencido soma ao multiplicador (Gana). */
export const GANA_POR_CANTO: Record<Canto, number> = {
  envido: 1,
  truco: 1,
  real_envido: 2,
  retruco: 2,
  flor: 2,
  falta_envido: 3,
  contraflor: 3,
  contraflor_resto: 3,
  vale_quatro: 3,
};

/** Níveis de benzedura por canto/jogada. Ausente = nível 1. */
export type NiveisBenzedura = Partial<Record<Benzivel, number>>;

export interface ResumoGloria {
  lastro: number;
  tentos: number;
  gana: number;
  /** (lastro + 10 × tentos) × gana */
  gloria: number;
  /** Cantos e jogadas que contaram, para mostrar na tela. */
  conquistas: Benzivel[];
  /** O que cada amuleto fez nesta mão (quando há amuletos). */
  efeitos?: { amuleto: string; texto: string }[];
}

export const LASTRO_POR_NIVEL = 15;
/** Marcas nas cartas, ao vencer uma vaza. */
export const LASTRO_FERRO = 20;
export const GANA_BENTA = 2;

/**
 * Glória que `jogador` marcou numa mão terminada:
 * Glória = (Lastro + 10 × Tentos) × Gana.
 */
export function calcularGloria(
  mao: Mao,
  jogador: Jogador,
  niveis: NiveisBenzedura = {},
): ResumoGloria {
  let lastro = 0;
  let ganaMarcas = 0;
  let vidros = 0;
  const efeitos: { amuleto: string; texto: string }[] = [];
  for (const vaza of mao.vazas) {
    const c = vaza.cartas[jogador];
    if (vaza.vencedor !== jogador || !c) continue;
    lastro += lastroDaCarta(c);
    if (c.marca === 'ferro') {
      lastro += LASTRO_FERRO;
      efeitos.push({ amuleto: 'Marca de Ferro', texto: `+${LASTRO_FERRO} Lastro` });
    } else if (c.marca === 'benta') {
      ganaMarcas += GANA_BENTA;
      efeitos.push({ amuleto: 'Marca Benta', texto: `+${GANA_BENTA} Gana` });
    } else if (c.marca === 'vidro') {
      vidros++;
      efeitos.push({ amuleto: 'Marca de Vidro', texto: '×2 Gana' });
    }
  }
  const tentos = mao.pontos[jogador];
  let gana = 1 + ganaMarcas;
  const conquistas: Benzivel[] = [];

  for (const cv of mao.cantosVencidos) {
    if (cv.jogador !== jogador) continue;
    gana += GANA_POR_CANTO[cv.canto];
    conquistas.push(cv.canto);
  }

  if (mao.vencedor === jogador) {
    const resultados = mao.vazas.map((v) => v.vencedor);
    if (resultados.length === 2 && resultados.every((r) => r === jogador)) {
      conquistas.push('vaza_seca');
    }
    if (resultados.some((r) => r === null)) conquistas.push('parda_vencida');
  }

  for (const c of conquistas) {
    const extra = Math.max(0, (niveis[c] ?? 1) - 1);
    lastro += extra * LASTRO_POR_NIVEL;
    gana += extra;
  }

  gana *= 2 ** vidros;
  const resumo: ResumoGloria = { lastro, tentos, gana, gloria: (lastro + 10 * tentos) * gana, conquistas };
  if (efeitos.length) resumo.efeitos = efeitos;
  return resumo;
}
