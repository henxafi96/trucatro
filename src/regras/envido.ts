import { type Carta, NAIPES, valorEnvido } from './cartas';

/**
 * Pontos de envido de uma mão de 3 cartas.
 * Duas cartas do mesmo naipe: 20 + valor das duas maiores desse naipe.
 * Sem par de naipe: o valor da maior carta branca (negras valem zero).
 * Máximo: 33 (7 e 6 do mesmo naipe).
 */
export function pontosEnvido(cartas: readonly Carta[]): number {
  let melhor = 0;
  for (const naipe of NAIPES) {
    const valores = cartas
      .filter((c) => c.naipe === naipe)
      .map(valorEnvido)
      .sort((a, b) => b - a);
    if (valores.length >= 2) {
      melhor = Math.max(melhor, 20 + valores[0]! + valores[1]!);
    } else if (valores.length === 1) {
      melhor = Math.max(melhor, valores[0]!);
    }
  }
  return melhor;
}

/** Flor: três cartas do mesmo naipe. Três cartas iguais de naipes diferentes não são flor. */
export function temFlor(cartas: readonly Carta[]): boolean {
  if (cartas.length !== 3) return false;
  const naipe = cartas[0]!.naipe;
  return cartas.every((c) => c.naipe === naipe);
}

/** Pontos da flor: 20 + soma das brancas. Zero se não houver flor. */
export function pontosFlor(cartas: readonly Carta[]): number {
  if (!temFlor(cartas)) return 0;
  return 20 + cartas.reduce((soma, c) => soma + valorEnvido(c), 0);
}
