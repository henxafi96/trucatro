import { type Aleatorio, type Carta, compararCartas, criarBaralho, mesmaCarta } from '../regras/cartas';
import { pontosEnvido, pontosFlor, temFlor } from '../regras/envido';
import { type Jogador, type Mao, indiceDaCarta, outro, vencedorPorVazas } from '../regras/mao';

/**
 * A "leitura" do bot: ele imagina várias mãos possíveis para o outro jogador, coerentes com o
 * que já viu na mesa (cartas jogadas, cantos, quem levou o envido), e joga cada uma até o fim.
 * Assim ele estima a chance de vencer a mão, o envido ou a flor, e qual carta jogar.
 *
 * O bot nunca olha as cartas escondidas do outro, a não ser a Comadre (`espiada`).
 */

/** Uma mão que o bot imagina para o outro jogador. */
export interface Mundo {
  /** Cartas que ainda estariam na mão do outro. */
  dele: Carta[];
  /** As 3 cartas com que ele começou a mão (as jogadas mais as imaginadas). */
  iniciaisDele: Carta[];
  /** A carta dele que está virada na mesa, se o bot não pode vê-la (Fantasma Tropeiro). */
  virada?: Carta;
  /** Quanto esta mão combina com o jeito que o outro cantou (1 = bem provável). */
  peso: number;
}

/** O que o outro jogador mostrou nesta mão com os cantos dele. */
export interface Sinais {
  /** Maior truco que ele cantou (0 = nenhum). */
  trucou: number;
  /** Aceitou um truco do bot. */
  quisTruco: boolean;
  cantouEnvido: boolean;
  /** Recusou um envido do bot. */
  fugiuDoEnvido: boolean;
  /** Aceitou um envido do bot. */
  quisEnvido: boolean;
  cantouFlor: boolean;
  /** Quem levou o envido, se já foi disputado. */
  venceuEnvido: Jogador | null;
}

export function lerSinais(mao: Mao, eu: Jogador): Sinais {
  const ele = outro(eu);
  const s: Sinais = {
    trucou: 0,
    quisTruco: false,
    cantouEnvido: false,
    fugiuDoEnvido: false,
    quisEnvido: false,
    cantouFlor: false,
    venceuEnvido: null,
  };
  let ultimoCanto: 'truco' | 'envido' | 'flor' | null = null;
  for (const e of mao.eventos) {
    if (e.tipo === 'cantou') {
      const tipo = e.canto.includes('flor') ? 'flor' : e.canto.includes('envido') ? 'envido' : 'truco';
      ultimoCanto = tipo;
      if (e.jogador !== ele) continue;
      if (tipo === 'flor') s.cantouFlor = true;
      else if (tipo === 'envido') s.cantouEnvido = true;
      else s.trucou = Math.max(s.trucou, e.canto === 'truco' ? 2 : e.canto === 'retruco' ? 3 : 4);
    } else if (e.tipo === 'quis' && e.jogador === ele) {
      if (ultimoCanto === 'truco') s.quisTruco = true;
      if (ultimoCanto === 'envido') s.quisEnvido = true;
    } else if (e.tipo === 'nao_quis' && e.jogador === ele) {
      if (ultimoCanto === 'envido') s.fugiuDoEnvido = true;
    } else if (e.tipo === 'pontos' && e.motivo === 'envido') {
      s.venceuEnvido = e.jogador;
    }
  }
  return s;
}

/** Cartas que `j` já jogou nesta mão, sem as que o outro ainda vê viradas. */
export function jogadasDe(mao: Mao, j: Jogador): Carta[] {
  const viradas = mao.viradasPara(outro(j));
  return mao.vazas.map((v) => v.cartas[j]).filter((c): c is Carta => c !== null && !viradas.includes(c));
}

/** A carta do outro que `eu` vê na vaza atual. */
export function cartaNaMesa(mao: Mao, eu: Jogador): Carta | null {
  const c = mao.vazaAtual.cartas[outro(eu)];
  return c && !mao.viradasPara(eu).includes(c) ? c : null;
}

/** Cartas do baralho padrão que o bot ainda não viu. */
export function cartasEscondidas(mao: Mao, eu: Jogador): Carta[] {
  const vistas = [...mao.cartasIniciais[eu], ...jogadasDe(mao, outro(eu))];
  return criarBaralho().filter((c) => !vistas.some((v) => mesmaCarta(v, c)));
}

const cacheForca = new WeakMap<Mao, Map<string, number>>();
const BARALHO = criarBaralho();

/**
 * Força da carta nesta mão, de 0 a 1: a fração do baralho que ela vence (parda conta meia).
 * Usa a comparação da própria mão, então respeita amuletos e a lua cheia do Lobisomem.
 */
export function forcaRelativa(mao: Mao, c: Carta): number {
  let cache = cacheForca.get(mao);
  if (!cache) cacheForca.set(mao, (cache = new Map()));
  const chave = `${c.numero}:${c.naipe}:${c.marca ?? ''}`;
  let f = cache.get(chave);
  if (f === undefined) {
    let soma = 0;
    for (const x of BARALHO) {
      const r = mao.comparar(c, x);
      soma += r > 0 ? 1 : r === 0 ? 0.5 : 0;
    }
    f = soma / BARALHO.length;
    cache.set(chave, f);
  }
  return f;
}

/** Quão boa uma mão "parece" para quem a segura, sem saber as cartas do outro (0 a 1). */
export function forcaAparente(mao: Mao, cartas: readonly Carta[]): number {
  const fs = cartas.map((c) => forcaRelativa(mao, c)).sort((a, b) => b - a);
  const pesos = [0.55, 0.3, 0.15];
  let soma = 0;
  let total = 0;
  fs.forEach((f, i) => {
    soma += f * pesos[i]!;
    total += pesos[i]!;
  });
  return total ? soma / total : 0;
}

export interface OpcoesLeitura {
  /** Quantas mãos imaginar. */
  quantas: number;
  /** Quanto o bot desconfia dos cantos do outro: 0 = acredita em tudo, 1 = ignora. */
  desconfianca: number;
  /**
   * Quanto o bot espia as cartas do outro (a Comadre), de 0 a 1. Com 1 ele sabe tudo; no meio,
   * a mão verdadeira pesa isso tudo no meio das mãos que ele imagina.
   */
  espiada?: number;
}

/** Imagina mãos possíveis para o outro jogador, coerentes com o que já aconteceu na mão. */
export function imaginarMaos(mao: Mao, eu: Jogador, aleatorio: Aleatorio, opcoes: OpcoesLeitura): Mundo[] {
  const ele = outro(eu);
  const espiada = opcoes.espiada ?? 0;
  const verdadeira: Mundo = { dele: [...mao.cartasNaMao(ele)], iniciaisDele: [...mao.cartasIniciais[ele]], peso: 1, virada: mao.viradasPara(eu)[0] };
  if (espiada >= 1) return [verdadeira];
  const mundos = imaginar(mao, eu, aleatorio, opcoes);
  if (espiada > 0) {
    const total = mundos.reduce((s, m) => s + m.peso, 0);
    mundos.push({ ...verdadeira, peso: (total * espiada) / (1 - espiada) });
  }
  return mundos;
}

function imaginar(mao: Mao, eu: Jogador, aleatorio: Aleatorio, opcoes: OpcoesLeitura): Mundo[] {
  const ele = outro(eu);
  const sinais = lerSinais(mao, eu);
  const jogadas = jogadasDe(mao, ele);
  const temVirada = mao.viradasPara(eu).length > 0;
  const faltam = mao.cartasNaMao(ele).length + (temVirada ? 1 : 0);
  // A primeira carta imaginada é a que está virada na mesa.
  const mundo = (cs: Carta[], peso: number): Mundo => ({
    dele: temVirada ? cs.slice(1) : cs,
    iniciaisDele: [...jogadas, ...cs],
    peso,
    virada: temVirada ? cs[0] : undefined,
  });
  const pool = cartasEscondidas(mao, eu);
  const regras = mao.regrasEnvido[ele];
  const meuEnvido = mao.pontosEnvidoDe(eu);
  const passouDaFlor = jogadas.length > 0 && !sinais.cantouFlor && !mao.semEnvido;
  const d = opcoes.desconfianca;

  // Regras duras: o que é certo pelo que aconteceu.
  const possivel = (iniciais: Carta[]): boolean => {
    if (sinais.cantouFlor && !temFlor(iniciais, regras)) return false;
    if (sinais.venceuEnvido !== null) {
      const dele = pontosEnvido(iniciais, regras);
      const eleVence = dele > meuEnvido || (dele === meuEnvido && mao.mao === ele);
      if (eleVence !== (sinais.venceuEnvido === ele)) return false;
    }
    // Sinuelo: se ele abriu a mão, saiu com a mais fraca; as outras não podem ser piores.
    if (mao.abreComAFraca === ele && mao.vazas[0]!.primeiro === ele && jogadas[0]) {
      const piso = forcaRelativa(mao, jogadas[0]);
      if (iniciais.slice(1).some((c) => forcaRelativa(mao, c) < piso)) return false;
    }
    return true;
  };
  // Regras moles: o que os cantos sugerem, pesado pela desconfiança.
  const pesar = (iniciais: Carta[]): number => {
    let peso = 1;
    const forca = forcaAparente(mao, iniciais);
    if (sinais.trucou >= 2 && forca < 0.6 + 0.05 * (sinais.trucou - 2)) peso *= d;
    if (sinais.quisTruco && forca < 0.5) peso *= 0.3 + 0.7 * d;
    const envido = pontosEnvido(iniciais, regras);
    if (sinais.cantouEnvido && envido < 26) peso *= d;
    if (sinais.fugiuDoEnvido && envido >= 28) peso *= 0.2 + 0.5 * d;
    if (sinais.quisEnvido && envido < 25) peso *= 0.3 + 0.7 * d;
    if (passouDaFlor && temFlor(iniciais, regras)) peso *= 0.15;
    return peso;
  };

  const mundos: Mundo[] = [];
  // Falta só uma carta do outro: dá para pensar em todas, sem sortear.
  if (faltam === 1) {
    for (const c of pool) {
      const iniciais = [...jogadas, c];
      if (iniciais.length === 3 && !possivel(iniciais)) continue;
      const peso = iniciais.length === 3 ? pesar(iniciais) : 1;
      if (peso > 0) mundos.push(mundo([c], peso));
    }
    return mundos.length ? mundos : pool.map((c) => mundo([c], 1));
  }
  const limite = opcoes.quantas * 40;
  const p = [...pool];
  for (let t = 0; t < limite && mundos.length < opcoes.quantas; t++) {
    // Sorteia `faltam` cartas do que o bot não viu (Fisher-Yates parcial).
    for (let i = 0; i < faltam; i++) {
      const k = i + Math.floor(aleatorio() * (p.length - i));
      [p[i], p[k]] = [p[k]!, p[i]!];
    }
    const dele = p.slice(0, faltam);
    const iniciais = [...jogadas, ...dele];
    if (iniciais.length === 3 && !possivel(iniciais)) continue;
    const peso = iniciais.length === 3 ? pesar(iniciais) : 1;
    if (peso > 0) mundos.push(mundo(dele, peso));
  }
  // Se os sinais forem contraditórios demais, imagina sem eles.
  while (mundos.length < Math.max(1, Math.floor(opcoes.quantas / 4))) {
    for (let i = 0; i < faltam; i++) {
      const k = i + Math.floor(aleatorio() * (p.length - i));
      [p[i], p[k]] = [p[k]!, p[i]!];
    }
    const dele = p.slice(0, faltam);
    mundos.push(mundo(dele, 1));
  }
  return mundos;
}

/**
 * Joga o resto da mão de cabeça, com as cartas dos dois à vista, cada um jogando o melhor
 * para si. Devolve 1 se `eu` vence a mão, 0 se perde. `primeira` força a próxima carta de quem joga e
 * `virada` é a carta imaginada no lugar da que está virada na mesa.
 */
export function resolverMao(mao: Mao, eu: Jogador, dele: readonly Carta[], primeira?: Carta, virada?: Carta): number {
  const ele = outro(eu);
  const cartas: [Carta[], Carta[]] = [[], []];
  cartas[eu] = [...mao.cartasNaMao(eu)];
  cartas[ele] = [...dele];
  const resultados = mao.vazas.slice(0, -1).map((v) => v.vencedor as Jogador | null);
  const atual = mao.vazaAtual;
  const naMesa: [Carta | null, Carta | null] = [atual.cartas[0], atual.cartas[1]];
  if (virada) naMesa[ele] = virada;
  return valor(mao, eu, resultados, atual.primeiro, naMesa, cartas, primeira);
}

function valor(
  mao: Mao,
  eu: Jogador,
  resultados: (Jogador | null)[],
  primeiro: Jogador,
  naMesa: [Carta | null, Carta | null],
  cartas: [Carta[], Carta[]],
  forcada?: Carta,
): number {
  const quem: Jogador = naMesa[primeiro] === null ? primeiro : outro(primeiro);
  const minhas = cartas[quem];
  const indices = forcada ? [indiceDaCarta(minhas, forcada)] : minhas.map((_, i) => i);
  let melhor = quem === eu ? -1 : 2;
  let presa = quem === eu && minhas.length > 1 ? mao.presaDe(eu) : null;
  // Véu da Noiva: a regra é pública, então a mais forte do outro fica para o fim também nas mãos imaginadas.
  if (quem !== eu && eu === 0 && minhas.length > 1 && mao.presaDe(quem)) presa = minhas.reduce((a, b) => (compararCartas(b, a) > 0 ? b : a));
  // Sinuelo: nas mãos imaginadas, ele também abre com a mais fraca.
  const sinuelo = quem !== eu && mao.abreComAFraca === quem && resultados.length === 0 && primeiro === quem && naMesa[quem] === null;
  const obrigada = sinuelo ? minhas.filter((c) => c !== presa).reduce((a, b) => (forcaRelativa(mao, b) < forcaRelativa(mao, a) ? b : a)) : null;
  for (const i of indices) {
    const c = minhas[i]!;
    if (c === presa || (obrigada && c !== obrigada)) continue;
    const resto = minhas.filter((_, k) => k !== i);
    const novas: [Carta[], Carta[]] = quem === 0 ? [resto, cartas[1]] : [cartas[0], resto];
    const mesa: [Carta | null, Carta | null] = [naMesa[0], naMesa[1]];
    mesa[quem] = c;
    let v: number;
    if (mesa[0] && mesa[1]) {
      const cmp = mao.comparar(mesa[0], mesa[1]);
      const vencedor: Jogador | null = cmp > 0 ? 0 : cmp < 0 ? 1 : mao.pardaPara;
      const res = [...resultados, vencedor];
      const fim = vencedorPorVazas(res, mao.mao);
      if (fim !== undefined) v = fim === eu ? 1 : 0;
      else if (novas[0].length === 0 || novas[1].length === 0) v = 0.5;
      else v = valor(mao, eu, res, vencedor ?? primeiro, [null, null], novas);
    } else {
      v = valor(mao, eu, resultados, primeiro, mesa, novas);
    }
    if (quem === eu ? v > melhor : v < melhor) melhor = v;
    // Corte: não dá para fazer melhor que vencer ou pior que perder.
    if ((quem === eu && melhor >= 1) || (quem !== eu && melhor <= 0)) break;
  }
  return melhor;
}

function media(mundos: readonly Mundo[], f: (m: Mundo) => number): number {
  let soma = 0;
  let total = 0;
  for (const m of mundos) {
    soma += m.peso * f(m);
    total += m.peso;
  }
  return total > 0 ? soma / total : 0.5;
}

/** Chance (0 a 1) de `eu` vencer a mão no truco, pelo que imagina. */
export function chanceNoTruco(mao: Mao, eu: Jogador, mundos: readonly Mundo[]): number {
  // Sem cartas na mão, a minha última já está na mesa: ainda falta ver a do outro.
  if (mao.cartasNaMao(eu).length === 0 && mao.vazaAtual.cartas[eu] === null) return 0;
  return media(mundos, (m) => resolverMao(mao, eu, m.dele, undefined, m.virada));
}

/** Chance de vencer a mão jogando cada uma das minhas cartas agora. */
export function chancePorCarta(mao: Mao, eu: Jogador, mundos: readonly Mundo[]): { carta: Carta; chance: number }[] {
  const soltas = mao.cartasNaMao(eu).filter((c) => c !== mao.presaDe(eu));
  return soltas.map((carta) => ({
    carta,
    chance: media(mundos, (m) => resolverMao(mao, eu, m.dele, carta, m.virada)),
  }));
}

/** Chance de `eu` levar o envido. Empate fica com quem é mão. */
export function chanceNoEnvido(mao: Mao, eu: Jogador, mundos: readonly Mundo[]): number {
  const meu = mao.pontosEnvidoDe(eu);
  const regras = mao.regrasEnvido[outro(eu)];
  return media(mundos, (m) => {
    const dele = pontosEnvido(m.iniciaisDele, regras);
    return meu > dele || (meu === dele && mao.mao === eu) ? 1 : 0;
  });
}

/** Chance de `eu` levar a flor contra a flor do outro. */
export function chanceNaFlor(mao: Mao, eu: Jogador, mundos: readonly Mundo[]): number {
  const minha = mao.pontosFlorDe(eu);
  const regras = mao.regrasEnvido[outro(eu)];
  const comFlor = mundos.filter((m) => temFlor(m.iniciaisDele, regras));
  return media(comFlor.length ? comFlor : mundos, (m) => {
    const dele = pontosFlor(m.iniciaisDele, regras);
    return minha > dele || (minha === dele && mao.mao === eu) ? 1 : 0;
  });
}
