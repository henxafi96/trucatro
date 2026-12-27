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
  /** Bombacha de Gala: quanto sota, cavalo e rei valem no envido (padrão 0). */
  figurasValem?: number;
  /** Sete-Léguas: o 7 conta como qualquer naipe no envido. */
  seteCoringa?: boolean;
  /** Poncho de Duas Caras: para a flor, espadas/paus e copas/ouros são um naipe só. */
  coresNaFlor?: boolean;
}

const VIZINHO: Record<Naipe, Naipe> = { espadas: 'paus', paus: 'espadas', copas: 'ouros', ouros: 'copas' };

export function servePara(c: Carta, n: Naipe, vizinhos = false): boolean {
  return c.naipe === n || c.marca === 'coringa' || (vizinhos && VIZINHO[c.naipe] === n);
}

const noEnvido = (o: OpcoesEnvido) => (c: Carta): number => (c.numero >= 10 ? (o.figurasValem ?? 0) : valorEnvido(c));
const serveNoEnvido = (c: Carta, n: Naipe, o: OpcoesEnvido) => (o.seteCoringa === true && c.numero === 7) || servePara(c, n, o.naipesVizinhos);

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
      .filter((c) => serveNoEnvido(c, naipe, opcoes))
      .map(noEnvido(opcoes))
      .sort((a, b) => b - a);
    if (valores.length >= 2) {
      melhor = Math.max(melhor, 20 + valores[0]! + valores[1]!);
    } else if (valores.length === 1) {
      melhor = Math.max(melhor, valores[0]!);
    }
  }
  for (const c of cartas) melhor = Math.max(melhor, noEnvido(opcoes)(c));
  return melhor + (opcoes.bonusEnvido ?? 0);
}

/**
 * As cartas que fazem os pontos de envido: as duas maiores do melhor naipe ou, sem par,
 * a maior carta branca. Num empate de pontos, prefere a combinação com mais cartas marcadas.
 */
export function cartasDoEnvido(cartas: readonly Carta[], opcoes: OpcoesEnvido = {}): Carta[] {
  const valor = noEnvido(opcoes);
  let melhor: { pontos: number; marcadas: number; cartas: Carta[] } | null = null;
  const considerar = (escolha: Carta[], pontos: number) => {
    const marcadas = escolha.filter((c) => c.marca).length;
    if (!melhor || pontos > melhor.pontos || (pontos === melhor.pontos && marcadas > melhor.marcadas)) {
      melhor = { pontos, marcadas, cartas: escolha };
    }
  };
  for (const naipe of NAIPES) {
    const doNaipe = cartas
      .filter((c) => serveNoEnvido(c, naipe, opcoes))
      .sort((a, b) => valor(b) - valor(a) || Number(!!b.marca) - Number(!!a.marca));
    if (doNaipe.length >= 2) considerar(doNaipe.slice(0, 2), 20 + valor(doNaipe[0]!) + valor(doNaipe[1]!));
  }
  for (const c of cartas) considerar([c], valor(c));
  return melhor ? (melhor as { cartas: Carta[] }).cartas : [];
}

/** Flor: três cartas do mesmo naipe. Três cartas iguais de naipes diferentes não são flor. */
export function temFlor(cartas: readonly Carta[], opcoes: OpcoesEnvido = {}): boolean {
  if (cartas.length !== 3) return false;
  return NAIPES.some((n) =>
    cartas.every((c) => servePara(c, n, opcoes.coresNaFlor) || (opcoes.asNaFlor === true && c.numero === 1)),
  );
}

/** Pontos da flor: 20 + soma das brancas. Zero se não houver flor. */
export function pontosFlor(cartas: readonly Carta[], opcoes: OpcoesEnvido = {}): number {
  if (!temFlor(cartas, opcoes)) return 0;
  return 20 + cartas.reduce((soma, c) => soma + valorEnvido(c), 0);
}
