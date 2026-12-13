import { type Carta, ehManilha } from './cartas';
import { type OpcoesEnvido, pontosEnvido, temFlor } from './envido';

/** O que se espera de uma mão de 3 cartas tirada do baralho (para o "Ver baralho"). */
export interface EstatisticasBaralho {
  cartas: number;
  manilhas: number;
  /** Chance de a mão ter flor (0 a 1). */
  chanceFlor: number;
  /** Envido médio de uma mão. */
  mediaEnvido: number;
  /** Chance de vir pelo menos uma manilha na mão (0 a 1). */
  chanceManilha: number;
}

/**
 * Conta todas as mãos de 3 cartas possíveis do baralho (sem trocas com mate).
 * `opcoes` são as regras de envido e flor dos amuletos do jogador.
 */
export function estatisticasBaralho(baralho: readonly Carta[], opcoes: OpcoesEnvido = {}): EstatisticasBaralho {
  const n = baralho.length;
  const manilhas = baralho.filter(ehManilha).length;
  let maos = 0;
  let flores = 0;
  let envido = 0;
  let comManilha = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const mao = [baralho[i]!, baralho[j]!, baralho[k]!];
        maos++;
        if (temFlor(mao, opcoes)) flores++;
        envido += pontosEnvido(mao, opcoes);
        if (mao.some(ehManilha)) comManilha++;
      }
    }
  }
  if (!maos) return { cartas: n, manilhas, chanceFlor: 0, mediaEnvido: 0, chanceManilha: 0 };
  return { cartas: n, manilhas, chanceFlor: flores / maos, mediaEnvido: envido / maos, chanceManilha: comManilha / maos };
}
