// Resolve uma mão com as cartas abertas: quem venceria se todos jogassem o melhor possível dali em diante.
// Os bots usam com as mãos que imaginam; a Glória usa com as cartas de verdade, para saber se foi blefe.

import { type Carta, compararCartas, forca } from './cartas';
import { type Jogador, type Mao, indiceDaCarta, outro, vencedorPorVazas } from './mao';
import { type Assento, type AssentoJogador, type MaoDupla, equipeDe, proximoAssento } from './mao-dupla';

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
  const obrigada = sinuelo ? minhas.filter((c) => c !== presa).reduce((a, b) => (compararCartas(b, a) < 0 ? b : a)) : null;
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

/**
 * Joga o resto da mão de cabeça, com todas as cartas à vista e cada dupla jogando o melhor
 * para si. Devolve 1 se a equipe 0 vence. `primeira` força a próxima carta de quem está na vez.
 */
export function resolverMaoDupla(mao: MaoDupla, maos: readonly (readonly Carta[])[], primeira?: Carta): number {
  // Duelos já calculados: resultado de cada carta de jogador contra cada carta de adversário.
  const cartas: Carta[] = [];
  const guardar = (c: Carta) => cartas.push(c) - 1;
  const naMao = maos.map((m) => m.map(guardar));
  const mesaInicial = mao.vazaAtual.cartas.map((c) => (c ? guardar(c) : -1));
  const n = cartas.length;
  const lugares = mao.n;
  const duelo = new Int8Array(n * n * 3);
  const mede = (a: AssentoJogador, c: number, x: number) => {
    const k = (c * n + x) * 3 + a / 2;
    if (!duelo[k]) duelo[k] = Math.sign(mao.comparar(a, cartas[c]!, cartas[x]!)) + 2;
    return duelo[k]! - 2;
  };
  /** Lugar que vence a vaza completa, ou -1 na parda. */
  const quemVence = (m: readonly number[], primeiro: Assento): number => {
    let ganhou = -1;
    for (let i = 0; i < lugares; i++) {
      const a = ((primeiro + i) % lugares) as Assento;
      let vence = true;
      for (let b = 1 - (a % 2); b < lugares && vence; b += 2) {
        vence = a % 2 === 0 ? mede(a as AssentoJogador, m[a]!, m[b]!) > 0 : mede(b as AssentoJogador, m[b]!, m[a]!) < 0;
      }
      if (vence && (ganhou < 0 || forca(cartas[m[a]!]!) > forca(cartas[m[ganhou]!]!))) ganhou = a;
    }
    return ganhou;
  };
  const vazia = () => new Array<number>(lugares).fill(-1);
  const equipeMao = equipeDe(mao.mao);
  const jogar = (resultados: (Jogador | null)[], primeiro: Assento, mesa: number[], quem: Assento, forcada: number): number => {
    const minha = naMao[quem]!;
    const maximiza = quem % 2 === 0;
    let melhor = maximiza ? -1 : 2;
    for (let i = 0; i < minha.length; i++) {
      const c = minha[i]!;
      if (forcada >= 0 && c !== forcada) continue;
      minha.splice(i, 1);
      mesa[quem] = c;
      const prox = proximoAssento(quem, mao.n);
      let v: number;
      if (mesa[prox]! < 0) v = jogar(resultados, primeiro, mesa, prox, -1);
      else {
        const g = quemVence(mesa, primeiro);
        const vencedor = g < 0 ? mao.pardaPara : equipeDe(g as Assento);
        const res = [...resultados, vencedor];
        const fim = vencedorPorVazas(res, equipeMao);
        if (fim !== undefined) v = fim === 0 ? 1 : 0;
        else {
          const abre = mao.abreDepois(primeiro, vencedor, g < 0 ? null : (g as Assento));
          v = jogar(res, abre, vazia(), abre, -1);
        }
      }
      mesa[quem] = -1;
      minha.splice(i, 0, c);
      if (maximiza ? v > melhor : v < melhor) melhor = v;
      if (melhor === (maximiza ? 1 : 0)) break;
    }
    return melhor;
  };
  const vez = mao.assentoDaVez;
  const forcada = primeira ? naMao[vez]![maos[vez]!.indexOf(primeira)]! : -1;
  const resultados = mao.vazas.slice(0, -1).map((v) => v.vencedor as Jogador | null);
  return jogar(resultados, mao.vazaAtual.primeiro, mesaInicial, vez, forcada);
}
