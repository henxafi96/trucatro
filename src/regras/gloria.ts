import { blefesDe } from './blefe';
import { type Carta, compararCartas, lastro as lastroDaCarta, nomeCarta } from './cartas';
import type { Canto, Jogador, LeituraDaMao } from './mao';

/** O que o jogador vence numa mão e fica contado na corrida: um canto ou um blefe que deu certo. */
export type Conquista = Canto | 'blefe';

export const CONQUISTAS: Conquista[] = [
  'envido',
  'real_envido',
  'falta_envido',
  'flor',
  'contraflor',
  'contraflor_resto',
  'truco',
  'retruco',
  'vale_quatro',
  'blefe',
];

/** As benzeduras: uma por jeito de jogar. */
export type Benzedura = 'truco' | 'envido' | 'flor' | 'blefe' | 'carteada';
export const BENZEDURAS: Benzedura[] = ['truco', 'envido', 'flor', 'blefe', 'carteada'];

/** Que benzedura cada canto usa. */
export const BENZEDURA_DO_CANTO: Record<Canto, Benzedura> = {
  envido: 'envido',
  real_envido: 'envido',
  falta_envido: 'envido',
  flor: 'flor',
  contraflor: 'flor',
  contraflor_resto: 'flor',
  truco: 'truco',
  retruco: 'truco',
  vale_quatro: 'truco',
};

/**
 * Quanto cada jogada pesa na sua benzedura: cada nível acima do 1 soma `peso × LASTRO_POR_NIVEL`
 * de Lastro e `peso` de Gana. Subir o canto paga mais.
 */
export const PESO_DO_CANTO: Record<Canto, number> = {
  envido: 1,
  real_envido: 2,
  falta_envido: 3,
  flor: 1,
  contraflor: 3,
  contraflor_resto: 3,
  truco: 1,
  retruco: 2,
  vale_quatro: 3,
};
/** Flor disputada (flor contra flor ou contraflor, aceita ou corrida). */
export const PESO_FLOR_DISPUTADA = 3;
export const PESO_DO_BLEFE = 4;
/** Carteada: vencer a mão nas cartas, sem ninguém correr. */
export const PESO_DA_CARTEADA = 2;

/** Nomes das benzeduras antigas (uma por canto), para saves antigos. */
const BENZEDURA_ANTIGA: Record<string, Benzedura> = { ...BENZEDURA_DO_CANTO, blefe: 'blefe', carteada: 'carteada', vaza_seca: 'carteada', parda_vencida: 'carteada' };

/** A benzedura de hoje para um nome de save antigo (ou de hoje). */
export const benzeduraDe = (nome: string): Benzedura | null => BENZEDURA_ANTIGA[nome] ?? null;

/** Níveis de um save antigo: cada benzedura herda o maior nível das que ela junta. */
export function niveisAtuais(niveis: Record<string, number | undefined> = {}): NiveisBenzedura {
  const saida: NiveisBenzedura = {};
  for (const [nome, n] of Object.entries(niveis)) {
    const b = benzeduraDe(nome);
    if (b && n !== undefined) saida[b] = Math.max(saida[b] ?? 1, n);
  }
  return saida;
}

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

/** Nível de cada benzedura. Ausente = nível 1. */
export type NiveisBenzedura = Partial<Record<Benzedura, number>>;

export interface ResumoGloria {
  lastro: number;
  tentos: number;
  gana: number;
  /** (lastro + GLORIA_POR_TENTO × tentos) × gana */
  gloria: number;
  /** Cantos e blefes que contaram, para mostrar na tela. */
  conquistas: Conquista[];
  /** O que cada amuleto fez nesta mão (quando há amuletos). */
  efeitos?: { amuleto: string; texto: string }[];
  /** Cada passo da conta, em ordem, para animar. */
  passos?: PassoPontuacao[];
  /** A mão foi vencida com trinca: por quanto a Gana foi multiplicada. */
  trinca?: number;
  /** Algum canto aceito e vencido multiplicou a Gana: por quanto, e a Gana antes disso. */
  pagou?: { vezes: number; ganaAntes: number };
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

/** A Glória da mesa na conta Dois montes: um monte vezes o outro. O monte de Gana começa em 1. */
export const gloriaDosMontes = (m: Montes): number => Math.floor(duasCasas(m.lastro * m.gana));

/** Quanto da Gana se perde com o truco querido neste nível (0 se ninguém quis truco): 20%, 40% ou 60%. */
export const parteDaParada = (nivelTruco: number): number => PARADA_POR_NIVEL * Math.max(0, nivelTruco - 1);

/**
 * Quanto a parada tira de um monte com esta Gana (já contando a da mão): a parte do nível de truco
 * sobre o monte inteiro, sem nunca deixar o monte abaixo de 1.
 */
export const ganaDaParada = (gana: number, nivelTruco: number): number =>
  duasCasas(Math.max(0, Math.min(gana * parteDaParada(nivelTruco), gana - 1)));

/**
 * Conta Dois montes: o Lastro da mão (com 20 por tento) e a Gana que ela rendeu (sem o 1 com que toda
 * mão começa) vão para os montes da mesa. Perdeu a mão com truco querido, a parada leva parte da Gana.
 */
export function somarNosMontes<T extends ResumoGloria>(antes: Montes, mao: Pick<LeituraDaMao, 'vencedor' | 'nivelTruco'>, r: T): T & { montes: ContaDosMontes } {
  const cheia = Math.max(1, antes.gana + r.gana - 1);
  const perdida = mao.vencedor === 1 ? ganaDaParada(cheia, mao.nivelTruco) : 0;
  const depois = { lastro: antes.lastro + r.lastro + GLORIA_POR_TENTO * r.tentos, gana: duasCasas(cheia - perdida) };
  return { ...r, gloria: gloriaDosMontes(depois) - gloriaDosMontes(antes), montes: { antes, depois, perdida } };
}

/**
 * "Pagou para ver": cada canto aceito (querido) e vencido soma esta metade ao × da Gana
 * (um: ×1,5; dois na mesma mão: ×2). Canto corrido e flor sem resposta não contam.
 * Não vale nas contas em teste (conta nova e Dois montes).
 */
export const PARTE_PAGOU_PARA_VER = 0.5;
export const NOME_PAGOU_PARA_VER = 'Pagou para ver';
/** Quanto as metas da corrida sobem por causa do Pagou para ver. */
export const FATOR_META_PAGOU = 1.1;

/** Por quanto a Gana de `jogador` é multiplicada nesta mão pelos cantos aceitos e vencidos (1 = nada). */
export const vezesPagouParaVer = (mao: Pick<LeituraDaMao, 'cantosVencidos'>, jogador: Jogador): number =>
  1 + PARTE_PAGOU_PARA_VER * mao.cantosVencidos.filter((c) => c.jogador === jogador && c.querido).length;

/** Trinca: vencer a mão tendo recebido três cartas do mesmo número multiplica a Gana. */
export const X_TRINCA = 1.5;
export const NOME_TRINCA = 'Trinca';
/** Três cartas do mesmo número (os naipes podem ser iguais). */
export const temTrinca = (cartas: readonly Carta[]): boolean => cartas.length === 3 && cartas.every((c) => c.numero === cartas[0]!.numero);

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
/** Marca de Pedra: cada empate da carta numa vaza. */
export const GANA_PEDRA = 2;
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
 * O que, numa mão, usa cada benzedura, com o peso de cada vez. Flor disputada (aceita ou corrida)
 * pesa mais que a flor que ninguém respondeu.
 */
export function jogadasBenzidas(mao: LeituraDaMao, jogador: Jogador): { benzedura: Benzedura; peso: number }[] {
  const saida: { benzedura: Benzedura; peso: number }[] = [];
  for (const cv of mao.cantosVencidos) {
    if (cv.jogador !== jogador) continue;
    const disputada = cv.canto === 'flor' && (cv.querido || cv.corrido);
    saida.push({ benzedura: BENZEDURA_DO_CANTO[cv.canto], peso: disputada ? PESO_FLOR_DISPUTADA : PESO_DO_CANTO[cv.canto] });
  }
  for (const _ of blefesDe(mao, jogador)) saida.push({ benzedura: 'blefe', peso: PESO_DO_BLEFE });
  if (mao.vencedor === jogador && mao.motivoFim === 'vazas') saida.push({ benzedura: 'carteada', peso: PESO_DA_CARTEADA });
  return saida;
}

/**
 * Um passo da pontuação, na ordem em que acontece, para a tela animar.
 * `lastro`, `gana` e `tentos` são os valores depois do passo.
 */
export interface PassoPontuacao {
  origem: 'carta' | 'marca' | 'tentos' | 'vitoria' | 'canto' | 'benzedura' | 'trinca' | 'pagou' | 'chefe' | 'amuleto' | 'pila' | 'causo' | 'conta';
  /** O que mudou, em texto curto: "+17 Lastro", "×2 Gana". */
  texto: string;
  /** Nome de quem agiu (amuleto, marca, chefe). */
  nome?: string;
  /** Vaza da carta que pontuou (cartas e marcas). */
  vaza?: number;
  canto?: Conquista;
  benzedura?: Benzedura;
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

const NOME_MARCA_PASSO = { ferro: 'Marca de Ferro', benta: 'Marca Benta', vidro: 'Marca de Vidro', pedra: 'Marca de Pedra' } as const;

/**
 * Glória que `jogador` marcou numa mão terminada:
 * Glória = (Lastro + 20 × Tentos) × Gana. Vencer a mão dá +1 de Gana,
 * e cada blefe que deu certo também.
 * Envido e flor vencidos somam os pontos feitos ao Lastro.
 * Também devolve os passos, na ordem: cartas (e suas marcas), tentos, cantos (e as marcas das
 * cartas do envido ou da flor vencidos), blefes, benzeduras, vidros e a trinca. A marca de Pedra conta em
 * toda vaza que a carta empatou. Por último, o Pagou para ver multiplica a Gana (`pagaParaVer`
 * desligado nas contas em teste); os amuletos entram antes dele (`aplicarAmuletos`).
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
  pagaParaVer = true,
): ResumoGloria {
  let lastro = 0;
  let gana = 1;
  let tentos = 0;
  const efeitos: { amuleto: string; texto: string }[] = [];
  const passos: PassoPontuacao[] = [];
  const passo = (p: Omit<PassoPontuacao, 'lastro' | 'gana' | 'tentos'>) => passos.push({ ...p, lastro, gana, tentos });

  mao.vazas.forEach((vaza, i) => {
    const c = vaza.cartas[jogador];
    const outra = vaza.cartas[jogador === 0 ? 1 : 0];
    // Empate da própria carta, com as regras da mão (vale também quando uma regra entrega a parda a alguém).
    const comparadas = c && outra ? (jogador === 0 ? (mao.comparar?.(c, outra) ?? compararCartas(c, outra)) : (mao.comparar?.(outra, c) ?? compararCartas(outra, c))) : null;
    if (c?.marca === 'pedra' && vaza.vencedor !== undefined && comparadas === 0) {
      gana += GANA_PEDRA;
      efeitos.push({ amuleto: NOME_MARCA_PASSO.pedra, texto: `+${GANA_PEDRA} Gana` });
      passo({ origem: 'marca', nome: NOME_MARCA_PASSO.pedra, texto: `+${GANA_PEDRA} Gana`, vaza: i });
    }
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
  // A que já venceu vaza não dá o Lastro de novo.
  const venceram = mao.vazas.flatMap((v) => (v.vencedor === jogador ? (v.cartas[jogador] ?? []) : []));
  for (const c of guardadas.filter((x) => !venceram.includes(x))) {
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

  const conquistas: Conquista[] = [];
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

  // O outro correu com jogo para ganhar. No envido e no truco da mesma mão, conta duas vezes.
  for (const _ of blefesDe(mao, jogador)) {
    gana += GANA_BLEFE;
    conquistas.push('blefe');
    passo({ origem: 'canto', canto: 'blefe', texto: `+${GANA_BLEFE} Gana` });
  }

  for (const { benzedura, peso } of jogadasBenzidas(mao, jogador)) {
    const extra = Math.max(0, (niveis[benzedura] ?? 1) - 1) * peso;
    if (!extra) continue;
    lastro += extra * LASTRO_POR_NIVEL;
    gana += extra;
    passo({ origem: 'benzedura', benzedura, texto: `+${extra * LASTRO_POR_NIVEL} Lastro, +${extra} Gana` });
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

  // Os dois vêm depois dos amuletos (`aplicarAmuletos` tira daqui e põe no fim).
  const vezesTrinca = mao.vencedor === jogador && temTrinca(mao.cartasIniciais[jogador]) ? X_TRINCA : 1;
  if (vezesTrinca > 1) {
    gana *= vezesTrinca;
    passo({ origem: 'trinca', nome: NOME_TRINCA, texto: `×${String(vezesTrinca).replace('.', ',')} Gana` });
  }

  const vezesPagou = pagaParaVer ? vezesPagouParaVer(mao, jogador) : 1;
  const ganaAntes = gana;
  if (vezesPagou > 1) {
    gana *= vezesPagou;
    passo({ origem: 'pagou', nome: NOME_PAGOU_PARA_VER, texto: `×${String(vezesPagou).replace('.', ',')} Gana` });
  }

  const resumo: ResumoGloria = { lastro, tentos, gana, gloria: Math.floor((lastro + GLORIA_POR_TENTO * tentos) * gana), conquistas, passos };
  if (vezesTrinca > 1) resumo.trinca = vezesTrinca;
  if (vezesPagou > 1) resumo.pagou = { vezes: vezesPagou, ganaAntes };
  if (efeitos.length) resumo.efeitos = efeitos;
  return resumo;
}

// ---------- Caderneta dos Dois montes ----------

/** Uma causa da caderneta: quanto ela somou a cada monte. */
export interface LinhaCaderneta {
  rotulo: string;
  lastro: number;
  gana: number;
  /** A parada: o que o truco querido perdido levou. */
  perda?: boolean;
  /** Só amuletos: são os primeiros a se juntar quando falta lugar. */
  amuleto?: boolean;
}

const NOME_DA_BENZEDURA: Record<Benzedura, string> = { truco: 'truco', envido: 'envido', flor: 'flor', blefe: 'blefe', carteada: 'carteada' };

/** O nome curto da causa de um passo da conta. */
export function causaDoPasso(p: PassoPontuacao): string {
  switch (p.origem) {
    case 'carta':
      return 'Cartas';
    case 'tentos':
      return `${p.tentos} tento${p.tentos > 1 ? 's' : ''}`;
    case 'vitoria':
      return 'Mão vencida';
    case 'canto':
      if (p.nome) return p.nome;
      if (p.canto === 'blefe') return 'Blefe';
      return `${NOME_CANTO[p.canto!]} ${p.canto === 'flor' || p.canto === 'contraflor' ? 'vencida' : 'vencido'}`;
    case 'benzedura':
      return `Benzedura de ${NOME_DA_BENZEDURA[p.benzedura!]}`;
    default:
      return p.nome ?? 'Outros';
  }
}

/**
 * As linhas da caderneta, na ordem em que aconteceram: cada causa com o que somou ao Lastro (20 por
 * tento) e à Gana da mesa. Causa que não mexeu nos montes fica de fora, e o multiplicador vai no nome.
 * Passando do `limite`, os amuletos do fim se juntam numa linha só. Sempre vale
 * `antes + soma das linhas = depois`, nas duas colunas.
 */
export function linhasDaCaderneta(resumo: Pick<ResumoGloria, 'passos' | 'montes'>, limite = Infinity): LinhaCaderneta[] {
  const { montes } = resumo;
  if (!montes) return [];
  const linhas: (LinhaCaderneta & { chave: string; vezes: string[] })[] = [];
  let antes = { lastro: 0, gana: 1 };
  for (const p of resumo.passos ?? []) {
    const agora = { lastro: p.lastro + GLORIA_POR_TENTO * p.tentos, gana: p.gana };
    const lastro = duasCasas(agora.lastro - antes.lastro);
    const gana = duasCasas(agora.gana - antes.gana);
    antes = agora;
    if (!lastro && !gana) continue;
    const rotulo = causaDoPasso(p);
    const chave = p.idAmuleto ?? rotulo;
    let linha = linhas.find((l) => l.chave === chave);
    if (!linha) linhas.push((linha = { chave, rotulo, lastro: 0, gana: 0, vezes: [], ...(p.origem === 'amuleto' ? { amuleto: true } : {}) }));
    linha.lastro = duasCasas(linha.lastro + lastro);
    linha.gana = duasCasas(linha.gana + gana);
    if (p.origem === 'amuleto' || p.origem === 'marca' || p.origem === 'chefe' || p.origem === 'causo') {
      linha.vezes.push(...(p.texto.match(/×\d+(,\d+)?/g) ?? []));
    }
  }
  let saida: LinhaCaderneta[] = linhas.map(({ chave: _, vezes, ...l }) => (vezes.length ? { ...l, rotulo: `${l.rotulo} ${vezes.join(' ')}` } : l));
  const soma = (ls: LinhaCaderneta[], rotulo: string): LinhaCaderneta => ({
    rotulo,
    lastro: duasCasas(ls.reduce((t, l) => t + l.lastro, 0)),
    gana: duasCasas(ls.reduce((t, l) => t + l.gana, 0)),
  });
  // O que a conta não mostrou passo a passo ainda precisa fechar.
  const somado = soma(saida, '');
  const sobra = {
    rotulo: 'Outros',
    lastro: duasCasas(montes.depois.lastro - montes.antes.lastro - somado.lastro),
    gana: duasCasas(montes.depois.gana + montes.perdida - montes.antes.gana - somado.gana),
  };
  if (sobra.lastro || sobra.gana) saida.push(sobra);
  const fim: LinhaCaderneta[] = montes.perdida ? [{ rotulo: 'Truco querido perdido', lastro: 0, gana: -montes.perdida, perda: true }] : [];
  const cabem = Math.max(1, limite - fim.length);
  if (saida.length > cabem) {
    const amuletos = saida.filter((l) => l.amuleto);
    // Juntar um só não poupa linha: são pelo menos dois.
    const n = Math.min(amuletos.length, saida.length - cabem + 1);
    if (n >= 2) {
      const juntos = amuletos.slice(-n);
      const onde = saida.indexOf(juntos[0]!);
      saida = saida.filter((l) => !juntos.includes(l));
      saida.splice(onde, 0, soma(juntos, `Outros amuletos (${n})`));
    }
    if (saida.length > cabem) {
      const resto = saida.slice(cabem - 1);
      saida = [...saida.slice(0, cabem - 1), soma(resto, `Outras causas (${resto.length})`)];
    }
  }
  return [...saida, ...fim];
}
