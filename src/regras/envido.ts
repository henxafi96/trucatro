import { type Carta, type Naipe, NAIPES, valorEnvido } from './cartas';

/** Regras que amuletos mudam no envido e na flor. */
export interface OpcoesEnvido {
  /** Relógio de Bolso: espadas/paus e copas/ouros contam como o mesmo naipe no envido. */
  naipesVizinhos?: boolean;
  /** Laço Trançado: um ás conta como qualquer naipe para formar flor. */
  asNaFlor?: boolean;
  /** Viola de Dez Cordas: pontos a mais no envido. */
  bonusEnvido?: number;
  /** Tentos que a flor vale (padrão 3). Coxonilho e Flor do Pampa. */
  florVale?: number;
}

const VIZINHO: Record<Naipe, Naipe> = { espadas: 'paus', paus: 'espadas', copas: 'ouros', ouros: 'copas' };

function servePara(c: Carta, n: Naipe, vizinhos = false): boolean {
  return c.naipe === n || c.marca === 'coringa' || (vizinhos && VIZINHO[c.naipe] === n);
}

/**
 * Pontos de envido de uma mão de 3 cartas.
 * Duas cartas do mesmo naipe: 20 + valor das duas maiores desse naipe.
 * Sem par de naipe: o valor da maior carta branca (negras valem zero).
 * Máximo: 33 (7 e 6 do mesmo naipe). A marca Coringa conta como qualquer naipe.
 */
export function pontosEnvido(cartas: readonly Carta[], opcoes: OpcoesEnvido = {}): number {
  let melhor = 0;
  for (const naipe of NAIPES) {
    const valores = cartas
      .filter((c) => servePara(c, naipe, opcoes.naipesVizinhos))
      .map(valorEnvido)
      .sort((a, b) => b - a);
    if (valores.length >= 2) {
      melhor = Math.max(melhor, 20 + valores[0]! + valores[1]!);
    } else if (valores.length === 1) {
      melhor = Math.max(melhor, valores[0]!);
    }
  }
  for (const c of cartas) melhor = Math.max(melhor, valorEnvido(c));
  return melhor + (opcoes.bonusEnvido ?? 0);
}

/** Flor: três cartas do mesmo naipe. Três cartas iguais de naipes diferentes não são flor. */
export function temFlor(cartas: readonly Carta[], opcoes: OpcoesEnvido = {}): boolean {
  if (cartas.length !== 3) return false;
  return NAIPES.some((n) =>
    cartas.every((c) => servePara(c, n) || (opcoes.asNaFlor === true && c.numero === 1)),
  );
}

/** Pontos da flor: 20 + soma das brancas. Zero se não houver flor. */
export function pontosFlor(cartas: readonly Carta[], opcoes: OpcoesEnvido = {}): number {
  if (!temFlor(cartas, opcoes)) return 0;
  return 20 + cartas.reduce((soma, c) => soma + valorEnvido(c), 0);
}
