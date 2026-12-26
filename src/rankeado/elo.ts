/** Elo do truco normal. Contas puras: o servidor aplica, a tela só mostra. */
export const ELO_INICIAL = 1000;
export const ELO_MINIMO = 100;
/** Máximo de pontos em jogo numa partida; entre iguais, a metade. */
export const ELO_K = 32;
/** Partidas até o elo deixar de aparecer como "em avaliação". */
export const PARTIDAS_DE_AVALIACAO = 10;
/** Entre as mesmas duas pessoas, só estas primeiras partidas do dia valem elo. */
export const PARTIDAS_POR_DIA_COM_O_MESMO = 3;

/** Pontos que quem venceu ganha e quem perdeu perde (sempre pelo menos 1). */
export function pontosEmJogo(eloVencedor: number, eloPerdedor: number): number {
  const chance = 1 / (1 + 10 ** ((eloPerdedor - eloVencedor) / 400));
  return Math.max(1, Math.round(ELO_K * (1 - chance)));
}
