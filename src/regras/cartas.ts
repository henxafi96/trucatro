// Baralho espanhol de 40 cartas usado no truco gaudério (sem 8, 9 e coringas).

export const NAIPES = ['espadas', 'paus', 'copas', 'ouros'] as const;
export type Naipe = (typeof NAIPES)[number];

export const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const;
export type Numero = (typeof NUMEROS)[number];

/** Marcas: melhorias gravadas em cartas do baralho do jogador. */
export const MARCAS = ['ferro', 'ouro', 'benta', 'pedra', 'coringa', 'vidro'] as const;
export type Marca = (typeof MARCAS)[number];

export interface Carta {
  readonly numero: Numero;
  readonly naipe: Naipe;
  readonly marca?: Marca;
}

export function carta(numero: Numero, naipe: Naipe, marca?: Marca): Carta {
  return marca ? { numero, naipe, marca } : { numero, naipe };
}

export function mesmaCarta(a: Carta, b: Carta): boolean {
  return a.numero === b.numero && a.naipe === b.naipe;
}

const NOMES_NUMERO: Record<Numero, string> = {
  1: 'Ás',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  10: 'Sota',
  11: 'Cavalo',
  12: 'Rei',
};

export function nomeCarta(c: Carta): string {
  if (c.numero === 1 && c.naipe === 'espadas') return 'Espadão (ás de espadas)';
  if (c.numero === 1 && c.naipe === 'paus') return 'Pauzão (ás de paus)';
  return `${NOMES_NUMERO[c.numero]} de ${c.naipe}`;
}

export function criarBaralho(): Carta[] {
  const baralho: Carta[] = [];
  for (const naipe of NAIPES) {
    for (const numero of NUMEROS) baralho.push({ numero, naipe });
  }
  return baralho;
}

/** Fonte de aleatoriedade: devolve um número em [0, 1). Permite sementes nos testes. */
export type Aleatorio = () => number;

/** Gerador com semente (mulberry32), para partidas reproduzíveis. */
export function aleatorioComSemente(semente: number): Aleatorio {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Como `aleatorioComSemente`, mas o ponto em que está pode ser salvo: comece outro com o `estado` para continuar dali. */
export interface AleatorioSalvavel extends Aleatorio {
  readonly estado: number;
}
export function aleatorioSalvavel(estado: number): AleatorioSalvavel {
  let a = estado >>> 0;
  const proximo = () => {
    const x = aleatorioComSemente(a)();
    a = (a + 0x6d2b79f5) >>> 0;
    return x;
  };
  return Object.defineProperty(proximo, 'estado', { get: () => a }) as unknown as AleatorioSalvavel;
}

export function embaralhar<T>(itens: readonly T[], aleatorio: Aleatorio = Math.random): T[] {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/**
 * Força da carta no truco: quanto maior, mais forte. Cartas com a mesma força empatam (parda).
 * Ordem: espadão, pauzão, 7 de espadas, 7 de ouros, 3, 2, ás de copas e ouros,
 * rei, cavalo, sota, 7 de copas e paus, 6, 5, 4.
 */
export function forca(c: Carta): number {
  if (c.numero === 1 && c.naipe === 'espadas') return 14;
  if (c.numero === 1 && c.naipe === 'paus') return 13;
  if (c.numero === 7 && c.naipe === 'espadas') return 12;
  if (c.numero === 7 && c.naipe === 'ouros') return 11;
  switch (c.numero) {
    case 3:
      return 10;
    case 2:
      return 9;
    case 1:
      return 8; // ás de copas e de ouros
    case 12:
      return 7;
    case 11:
      return 6;
    case 10:
      return 5;
    case 7:
      return 4; // 7 de copas e de paus
    case 6:
      return 3;
    case 5:
      return 2;
    case 4:
      return 1;
  }
}

/**
 * Compara duas cartas no truco: positivo se `a` vence, negativo se `b` vence, 0 se parda.
 * A marca Pedra faz a carta empatar (em vez de perder) com a carta logo acima dela.
 * `forcaDe` permite que amuletos mudem a força das cartas.
 */
export function compararCartas(a: Carta, b: Carta, forcaDe: (c: Carta) => number = forca): number {
  const d = forcaDe(a) - forcaDe(b);
  if (d === -1 && a.marca === 'pedra') return 0;
  if (d === 1 && b.marca === 'pedra') return 0;
  return d;
}

/** Manilhas: as 4 cartas mais fortes (espadão, pauzão, 7 de espadas e 7 de ouros). */
export function ehManilha(c: Carta): boolean {
  return forca(c) >= 11;
}

/** Próxima carta mais forte do mesmo naipe (Causo do Ferreiro). Devolve a própria se já for a maior. */
/** A carta já é a mais forte do naipe (espadão, pauzão, 7 de ouros, 3 de copas) e não tem para onde subir. */
export function noTopoDoNaipe(c: Carta): boolean {
  return subirUmDegrau(c) === c;
}

export function subirUmDegrau(c: Carta): Carta {
  const doNaipe = NUMEROS.map((n) => ({ numero: n, naipe: c.naipe }))
    .filter((x) => forca(x) > forca(c))
    .sort((x, y) => forca(x) - forca(y));
  const prox = doNaipe[0];
  return prox ? carta(prox.numero, c.naipe, c.marca) : c;
}

/** Próxima carta mais fraca do mesmo naipe (Causo do Payador). Devolve a própria se já for a menor. */
export function descerUmDegrau(c: Carta): Carta {
  const doNaipe = NUMEROS.map((n) => ({ numero: n, naipe: c.naipe }))
    .filter((x) => forca(x) < forca(c))
    .sort((x, y) => forca(y) - forca(x));
  const prox = doNaipe[0];
  return prox ? carta(prox.numero, c.naipe, c.marca) : c;
}

/** A carta já é a mais fraca do naipe (o 4) e não tem para onde descer. */
export function noFundoDoNaipe(c: Carta): boolean {
  return descerUmDegrau(c) === c;
}

/** Valor da carta no envido e na flor: brancas (ás a 7) valem o número, negras (sota, cavalo, rei) valem zero. */
export function valorEnvido(c: Carta): number {
  return c.numero <= 7 ? c.numero : 0;
}

/** Lastro: pontos de Glória que a carta dá ao vencer uma vaza (camada roguelike). */
export function lastro(c: Carta): number {
  switch (forca(c)) {
    case 14:
      return 21;
    case 13:
      return 19;
    case 12:
      return 17;
    case 11:
      return 15;
    case 10:
      return 13;
    case 9:
      return 12;
    case 8:
      return 11;
    case 7:
    case 6:
    case 5:
      return 10;
    case 4:
      return 7;
    default:
      return c.numero; // 4, 5 e 6
  }
}
