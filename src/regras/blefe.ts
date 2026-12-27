import { type Jogador, type LeituraDaMao, Mao } from './mao';
import { VistaDaDupla, equipeDe, rodaDesde } from './mao-dupla';
import { resolverMao, resolverMaoDupla } from './resolver';

/** Onde o blefe deu certo. */
export type TipoBlefe = 'envido' | 'truco';

/** O lado de `jogador` perderia a mão, com as cartas abertas e todos jogando o melhor possível? */
function perderiaNasCartas(mao: LeituraDaMao, jogador: Jogador): boolean {
  if (mao instanceof VistaDaDupla) {
    const m = mao.dupla;
    return resolverMaoDupla(m, m.assentos.map((a) => m.cartasNaMao(a))) === (jogador === 0 ? 0 : 1);
  }
  return mao instanceof Mao && resolverMao(mao, jogador, mao.cartasNaMao(jogador === 0 ? 1 : 0)) === 0;
}

/** O outro lado tinha o envido melhor? No empate, leva quem é mão (ou quem está mais perto dele na roda). */
function perderiaNoEnvido(mao: LeituraDaMao, jogador: Jogador): boolean {
  if (mao instanceof VistaDaDupla) {
    const m = mao.dupla;
    let melhor = -1;
    let dono: Jogador = 0;
    for (const a of rodaDesde(m.mao, m.n)) {
      const p = m.pontosEnvidoDe(a);
      if (p > melhor) {
        melhor = p;
        dono = equipeDe(a);
      }
    }
    return dono !== jogador;
  }
  const meus = mao.pontosEnvidoDe(jogador);
  const deles = mao.pontosEnvidoDe(jogador === 0 ? 1 : 0);
  return deles > meus || (deles === meus && mao.mao !== jogador);
}

const vistos = new WeakMap<LeituraDaMao, Partial<Record<Jogador, readonly TipoBlefe[]>>>();

/**
 * Os blefes de `jogador` que deram certo: o outro correu do envido ou do truco dele, mas ganharia se
 * pagasse para ver. Flor não entra, porque é sempre cantada quando existe. Só responde com a mão
 * terminada: antes disso, contar o blefe entregaria o que o outro tem.
 */
export function blefesDe(mao: LeituraDaMao, jogador: Jogador): readonly TipoBlefe[] {
  if (!mao.terminada) return [];
  const guardado = vistos.get(mao)?.[jogador];
  if (guardado) return guardado;
  const blefes: TipoBlefe[] = [];
  const correu = (motivo: 'envido_nao_querido' | 'truco_nao_querido') =>
    mao.eventos.some((e) => e.tipo === 'pontos' && e.jogador === jogador && e.motivo === motivo);
  if (correu('envido_nao_querido') && perderiaNoEnvido(mao, jogador)) blefes.push('envido');
  if (correu('truco_nao_querido') && perderiaNasCartas(mao, jogador)) blefes.push('truco');
  vistos.set(mao, { ...vistos.get(mao), [jogador]: blefes });
  return blefes;
}
