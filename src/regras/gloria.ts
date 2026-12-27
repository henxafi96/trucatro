import { blefesDe } from './blefe';
import { type Carta, lastro as lastroDaCarta, nomeCarta } from './cartas';
import type { Canto, Jogador, LeituraDaMao } from './mao';

/** Jogadas sem canto que também podem ser benzidas (ganhar nível). */
export type JogadaEspecial = 'vaza_seca' | 'parda_vencida' | 'blefe';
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
  'blefe',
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
  /** (lastro + GLORIA_POR_TENTO × tentos) × gana */
  gloria: number;
  /** Cantos e jogadas que contaram, para mostrar na tela. */
  conquistas: Benzivel[];
  /** O que cada amuleto fez nesta mão (quando há amuletos). */
  efeitos?: { amuleto: string; texto: string }[];
  /** Cada passo da conta, em ordem, para animar. */
  passos?: PassoPontuacao[];
  /** Só na conta Dois montes: `gloria` é quanto a Glória da mesa mudou, e pode ser negativa. */
  montes?: ContaDosMontes;
}

/** Conta Dois montes (em teste): o Lastro e a Gana juntados na mesa toda. */
export interface Montes {
  lastro: number;
  gana: number;
}

/** Como a mão mexeu nos montes. */
export interface ContaDosMontes {
  antes: Montes;
  depois: Montes;
  /** Gana que a parada levou: o truco foi querido e você perdeu a mão. */
  perdida: number;
}

/** Parte do monte de Gana que vai embora por nível de truco querido e perdido. */
export const PARADA_POR_NIVEL = 0.2;

const duasCasas = (x: number) => Math.round(x * 100) / 100;

/** A Glória da mesa na conta Dois montes: um monte vezes o outro (a Gana vale pelo menos 1). */
export const gloriaDosMontes = (m: Montes): number => Math.floor(duasCasas(m.lastro * Math.max(1, m.gana)));

/** Quanto da Gana se perde com o truco querido neste nível (0 se ninguém quis truco): 20%, 40% ou 60%. */
export const parteDaParada = (nivelTruco: number): number => PARADA_POR_NIVEL * Math.max(0, nivelTruco - 1);

/**
 * Conta Dois montes: o Lastro da mão (com 20 por tento) e a Gana que ela rendeu (sem o 1 com que toda
 * mão começa) vão para os montes da mesa. Perdeu a mão com truco querido, a parada leva parte da Gana.
 */
export function somarNosMontes<T extends ResumoGloria>(antes: Montes, mao: Pick<LeituraDaMao, 'vencedor' | 'nivelTruco'>, r: T): T & { montes: ContaDosMontes } {
  const cheia = antes.gana + r.gana - 1;
  const perdida = mao.vencedor === 1 ? duasCasas(cheia * parteDaParada(mao.nivelTruco)) : 0;
  const depois = { lastro: antes.lastro + r.lastro + GLORIA_POR_TENTO * r.tentos, gana: duasCasas(cheia - perdida) };
  return { ...r, gloria: gloriaDosMontes(depois) - gloriaDosMontes(antes), montes: { antes, depois, perdida } };
}

export const LASTRO_POR_NIVEL = 15;
/** Quanto cada tento vale na Glória. */
export const GLORIA_POR_TENTO = 20;
/** Gana extra por vencer a mão. */
export const GANA_MAO_VENCIDA = 1;
/** Gana extra por blefe que deu certo: o outro correu, mas ganharia se pagasse para ver. */
export const GANA_BLEFE = 1;
/** Marcas nas cartas, ao vencer uma vaza. */
export const LASTRO_FERRO = 20;
export const GANA_BENTA = 2;
/** Lastro por ponto de envido (ou de flor) quando você vence o envido (ou a flor). */
export const LASTRO_POR_PONTO = 1;

const CANTOS_ENVIDO: readonly Canto[] = ['envido', 'real_envido', 'falta_envido'];
const CANTOS_FLOR: readonly Canto[] = ['flor', 'contraflor', 'contraflor_resto'];

/** Pontos de envido de `jogador` se ele venceu um envido nesta mão (querido ou corrido); senão 0. */
export function envidoVencido(mao: LeituraDaMao, jogador: Jogador): number {
  const venceu = mao.cantosVencidos.some((c) => c.jogador === jogador && CANTOS_ENVIDO.includes(c.canto));
  return venceu ? mao.pontosEnvidoDe(jogador) : 0;
}

/** Pontos de flor de `jogador` se ele venceu a flor nesta mão (inclusive corrida); senão 0. */
export function florVencida(mao: LeituraDaMao, jogador: Jogador): number {
  const venceu = mao.cantosVencidos.some((c) => c.jogador === jogador && CANTOS_FLOR.includes(c.canto));
  return venceu ? mao.pontosFlorDe(jogador) : 0;
}

/**
 * Cartas de `jogador` cujas marcas também disparam pelo canto: as três da flor vencida,
 * ou as que fizeram os pontos do envido vencido (querido). Senão, nenhuma.
 */
export function cartasDoCantoVencido(mao: LeituraDaMao, jogador: Jogador): readonly Carta[] {
  const vencidos = mao.cantosVencidos.filter((c) => c.jogador === jogador && !c.corrido);
  if (vencidos.some((c) => CANTOS_FLOR.includes(c.canto))) {
    // Em dupla, a flor pode ser só do parceiro.
    return mao.temFlorDe(jogador) ? mao.cartasIniciais[jogador] : [];
  }
  if (vencidos.some((c) => CANTOS_ENVIDO.includes(c.canto))) return mao.cartasEnvidoDe(jogador);
  return [];
}

/**
 * Um passo da pontuação, na ordem em que acontece, para a tela animar.
 * `lastro`, `gana` e `tentos` são os valores depois do passo.
 */
export interface PassoPontuacao {
  origem: 'carta' | 'marca' | 'tentos' | 'vitoria' | 'canto' | 'benzedura' | 'chefe' | 'amuleto' | 'pila' | 'causo' | 'conta';
  /** O que mudou, em texto curto: "+17 Lastro", "×2 Gana". */
  texto: string;
  /** Nome de quem agiu (amuleto, marca, chefe). */
  nome?: string;
  /** Vaza da carta que pontuou (cartas e marcas). */
  vaza?: number;
  canto?: Benzivel;
  idAmuleto?: string;
  /** Carta que a Mãe-d'Água afundou. */
  afundou?: Carta;
  /** Carta de Vidro que quebrou e saiu do baralho. */
  quebrou?: Carta;
  lastro: number;
  gana: number;
  tentos: number;
}

const NOME_CANTO: Record<Canto, string> = {
  envido: 'Envido',
  real_envido: 'Real envido',
  falta_envido: 'Falta envido',
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflor_resto: 'Contraflor ao resto',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_quatro: 'Vale quatro',
};

const NOME_MARCA_PASSO = { ferro: 'Marca de Ferro', benta: 'Marca Benta', vidro: 'Marca de Vidro' } as const;

/**
 * Glória que `jogador` marcou numa mão terminada:
 * Glória = (Lastro + 20 × Tentos) × Gana. Vencer a mão dá +1 de Gana,
 * e cada blefe que deu certo também.
 * Envido e flor vencidos somam os pontos feitos ao Lastro.
 * Também devolve os passos, na ordem: cartas (e suas marcas), tentos, cantos (e as marcas das
 * cartas do envido ou da flor vencidos), blefes, benzeduras e vidros.
 */
/** Cartas que ficaram na mão de quem venceu por "não quero" ou porque o outro foi ao baralho. */
export function cartasGuardadas(mao: LeituraDaMao, jogador: Jogador): readonly Carta[] {
  if (mao.vencedor !== jogador) return [];
  if (mao.motivoFim !== 'nao_quero' && mao.motivoFim !== 'baralho') return [];
  return mao.cartasNaMao(jogador);
}

export function calcularGloria(
  mao: LeituraDaMao,
  jogador: Jogador,
  niveis: NiveisBenzedura = {},
): ResumoGloria {
  let lastro = 0;
  let gana = 1;
  let tentos = 0;
  const efeitos: { amuleto: string; texto: string }[] = [];
  const passos: PassoPontuacao[] = [];
  const passo = (p: Omit<PassoPontuacao, 'lastro' | 'gana' | 'tentos'>) => passos.push({ ...p, lastro, gana, tentos });

  mao.vazas.forEach((vaza, i) => {
    const c = vaza.cartas[jogador];
    if (vaza.vencedor !== jogador || !c) return;
    const l = lastroDaCarta(c);
    lastro += l;
    passo({ origem: 'carta', texto: `+${l} Lastro`, vaza: i });
    if (c.marca === 'ferro') {
      lastro += LASTRO_FERRO;
      efeitos.push({ amuleto: NOME_MARCA_PASSO.ferro, texto: `+${LASTRO_FERRO} Lastro` });
      passo({ origem: 'marca', nome: NOME_MARCA_PASSO.ferro, texto: `+${LASTRO_FERRO} Lastro`, vaza: i });
    } else if (c.marca === 'benta') {
      gana += GANA_BENTA;
      efeitos.push({ amuleto: NOME_MARCA_PASSO.benta, texto: `+${GANA_BENTA} Gana` });
      passo({ origem: 'marca', nome: NOME_MARCA_PASSO.benta, texto: `+${GANA_BENTA} Gana`, vaza: i });
    } else if (c.marca === 'vidro') {
      efeitos.push({ amuleto: NOME_MARCA_PASSO.vidro, texto: '×2 Gana' });
    }
  });

  // Mão ganha no "não quero" (ou com o adversário indo ao baralho): as cartas que você
  // ainda tinha também contam, como se tivessem vencido vaza. Assim pedir truco com
  // mão forte não faz perder o lastro dela.
  const guardadas = cartasGuardadas(mao, jogador);
  for (const c of guardadas) {
    const l = lastroDaCarta(c);
    lastro += l;
    passo({ origem: 'carta', nome: `${nomeCarta(c)} (guardada)`, texto: `+${l} Lastro` });
    if (c.marca === 'ferro') {
      lastro += LASTRO_FERRO;
      efeitos.push({ amuleto: NOME_MARCA_PASSO.ferro, texto: `+${LASTRO_FERRO} Lastro` });
      passo({ origem: 'marca', nome: NOME_MARCA_PASSO.ferro, texto: `+${LASTRO_FERRO} Lastro` });
    } else if (c.marca === 'benta') {
      gana += GANA_BENTA;
      efeitos.push({ amuleto: NOME_MARCA_PASSO.benta, texto: `+${GANA_BENTA} Gana` });
      passo({ origem: 'marca', nome: NOME_MARCA_PASSO.benta, texto: `+${GANA_BENTA} Gana` });
    } else if (c.marca === 'vidro') {
      efeitos.push({ amuleto: NOME_MARCA_PASSO.vidro, texto: '×2 Gana' });
    }
  }

  tentos = mao.pontos[jogador];
  if (tentos > 0) passo({ origem: 'tentos', texto: `+${tentos} tento${tentos > 1 ? 's' : ''} (×${GLORIA_POR_TENTO})` });

  if (mao.vencedor === jogador) {
    gana += GANA_MAO_VENCIDA;
    passo({ origem: 'vitoria', texto: `+${GANA_MAO_VENCIDA} Gana` });
  }

  const conquistas: Benzivel[] = [];
  for (const cv of mao.cantosVencidos) {
    if (cv.jogador !== jogador) continue;
    gana += GANA_POR_CANTO[cv.canto];
    conquistas.push(cv.canto);
    passo({
      origem: 'canto',
      canto: cv.canto,
      nome: cv.corrido ? `${NOME_CANTO[cv.canto]} corrido` : undefined,
      texto: `+${GANA_POR_CANTO[cv.canto]} Gana`,
    });
  }

  // Envido e flor vencidos também dão Lastro pelos pontos feitos: cartas fracas no
  // truco (7, 6 e 5 do mesmo naipe) passam a render alguma coisa.
  const pEnvido = envidoVencido(mao, jogador);
  if (pEnvido > 0) {
    lastro += pEnvido * LASTRO_POR_PONTO;
    passo({ origem: 'canto', canto: 'envido', nome: `Envido de ${pEnvido}`, texto: `+${pEnvido * LASTRO_POR_PONTO} Lastro` });
  }
  const pFlor = florVencida(mao, jogador);
  if (pFlor > 0) {
    lastro += pFlor * LASTRO_POR_PONTO;
    passo({ origem: 'canto', canto: 'flor', nome: `Flor de ${pFlor}`, texto: `+${pFlor * LASTRO_POR_PONTO} Lastro` });
  }

  // As marcas das cartas que fizeram o envido (ou a flor) vencido também disparam.
  const doCanto = cartasDoCantoVencido(mao, jogador);
  const noCanto = pFlor > 0 ? 'na flor' : 'no envido';
  for (const c of doCanto) {
    if (c.marca === 'ferro') {
      lastro += LASTRO_FERRO;
      efeitos.push({ amuleto: `${NOME_MARCA_PASSO.ferro} ${noCanto}`, texto: `+${LASTRO_FERRO} Lastro` });
      passo({ origem: 'marca', nome: `${NOME_MARCA_PASSO.ferro} ${noCanto}`, texto: `+${LASTRO_FERRO} Lastro` });
    } else if (c.marca === 'benta') {
      gana += GANA_BENTA;
      efeitos.push({ amuleto: `${NOME_MARCA_PASSO.benta} ${noCanto}`, texto: `+${GANA_BENTA} Gana` });
      passo({ origem: 'marca', nome: `${NOME_MARCA_PASSO.benta} ${noCanto}`, texto: `+${GANA_BENTA} Gana` });
    } else if (c.marca === 'vidro') {
      efeitos.push({ amuleto: `${NOME_MARCA_PASSO.vidro} ${noCanto}`, texto: '×2 Gana' });
    }
  }

  if (mao.vencedor === jogador) {
    const resultados = mao.vazas.map((v) => v.vencedor);
    if (resultados.length === 2 && resultados.every((r) => r === jogador)) {
      conquistas.push('vaza_seca');
      passo({ origem: 'canto', canto: 'vaza_seca', texto: 'Vaza seca' });
    }
    if (resultados.some((r) => r === null)) {
      conquistas.push('parda_vencida');
      passo({ origem: 'canto', canto: 'parda_vencida', texto: 'Parda vencida' });
    }
  }

  // O outro correu com jogo para ganhar. No envido e no truco da mesma mão, conta duas vezes.
  for (const _ of blefesDe(mao, jogador)) {
    gana += GANA_BLEFE;
    conquistas.push('blefe');
    passo({ origem: 'canto', canto: 'blefe', texto: `+${GANA_BLEFE} Gana` });
  }

  for (const c of conquistas) {
    const extra = Math.max(0, (niveis[c] ?? 1) - 1);
    if (!extra) continue;
    lastro += extra * LASTRO_POR_NIVEL;
    gana += extra;
    passo({ origem: 'benzedura', canto: c, texto: `+${extra * LASTRO_POR_NIVEL} Lastro, +${extra} Gana` });
  }

  mao.vazas.forEach((vaza, i) => {
    const c = vaza.cartas[jogador];
    if (vaza.vencedor !== jogador || c?.marca !== 'vidro') return;
    gana *= 2;
    passo({ origem: 'marca', nome: NOME_MARCA_PASSO.vidro, texto: '×2 Gana', vaza: i });
  });
  for (const c of guardadas) {
    if (c.marca !== 'vidro') continue;
    gana *= 2;
    passo({ origem: 'marca', nome: NOME_MARCA_PASSO.vidro, texto: '×2 Gana' });
  }
  for (const c of doCanto) {
    if (c.marca !== 'vidro') continue;
    gana *= 2;
    passo({ origem: 'marca', nome: `${NOME_MARCA_PASSO.vidro} ${noCanto}`, texto: '×2 Gana' });
  }

  const resumo: ResumoGloria = { lastro, tentos, gana, gloria: (lastro + GLORIA_POR_TENTO * tentos) * gana, conquistas, passos };
  if (efeitos.length) resumo.efeitos = efeitos;
  return resumo;
}
