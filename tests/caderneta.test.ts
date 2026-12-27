import { describe, expect, it } from 'vitest';
import { botDaMesa, botPeao } from '../src/ia/bot';
import {
  type AmuletoNaCorrida,
  Corrida,
  type IdAmuleto,
  IDS_AMULETOS,
  MesaSolo,
  type ResumoGloria,
  aleatorioComSemente,
  linhasDaCaderneta,
} from '../src/regras';

const soma = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

/** antes + soma das linhas = depois, nas duas colunas. */
function fecha(r: ResumoGloria, limite?: number) {
  const linhas = linhasDaCaderneta(r, limite);
  const { antes, depois } = r.montes!;
  expect(soma([antes.lastro, ...linhas.map((l) => l.lastro)])).toBeCloseTo(depois.lastro, 2);
  expect(soma([antes.gana, ...linhas.map((l) => l.gana)])).toBeCloseTo(depois.gana, 2);
  if (limite) expect(linhas.length).toBeLessThanOrEqual(limite);
  return linhas;
}

/** Mãos jogadas pelos bots, com `n` amuletos sorteados. */
function* maos(n: number, sementes: number) {
  for (let semente = 1; semente <= sementes; semente++) {
    const sorte = aleatorioComSemente(semente);
    const c = new Corrida(sorte, 'normal', { doisMontes: true });
    const ids = [...IDS_AMULETOS];
    c.amuletos = Array.from({ length: n }, () => ({ id: ids.splice(Math.floor(sorte() * ids.length), 1)[0] as IdAmuleto }) as AmuletoNaCorrida);
    c.niveis = { truco: 3, carteada: 2 };
    const m = new MesaSolo(c, semente);
    (m.mesa as { metaGloria: number }).metaGloria = 1e12;
    const ele = botDaMesa('capataz', null);
    for (let k = 0; k < 8 && !m.mesa.resultado; k++) {
      m.darCartas();
      while (!m.mao.terminada) m.aplicar((m.mao.quemDecide === 0 ? botPeao : ele)(m.mao, m.sorteioDoBot()));
      yield m.encerrarMao();
    }
  }
}

describe('caderneta dos Dois montes', () => {
  it('fecha a conta em qualquer mão, com muitos amuletos e com pouco lugar', () => {
    let perdidas = 0;
    let juntadas = 0;
    for (const r of maos(9, 150)) {
      fecha(r);
      for (const limite of [8, 4]) juntadas += fecha(r, limite).filter((l) => l.rotulo.startsWith('Outr')).length;
      if (r.montes!.perdida) perdidas++;
    }
    expect(perdidas).toBeGreaterThan(5);
    expect(juntadas).toBeGreaterThan(5);
  });

  it('as cartas vão numa linha só, a causa sem mudança fica de fora e o × vai no nome', () => {
    const passo = { tentos: 0, lastro: 0, gana: 1, texto: '' };
    const r = {
      montes: { antes: { lastro: 100, gana: 4 }, depois: { lastro: 153, gana: 4.5 }, perdida: 0 },
      passos: [
        { ...passo, origem: 'carta' as const, lastro: 8 },
        { ...passo, origem: 'carta' as const, lastro: 13 },
        { ...passo, origem: 'tentos' as const, lastro: 13, tentos: 2 },
        { ...passo, origem: 'pila' as const, nome: 'Marca de Ouro', lastro: 13, tentos: 2 },
        { ...passo, origem: 'amuleto' as const, nome: 'Encantado', idAmuleto: 'x', texto: '×1,5 Gana', lastro: 13, tentos: 2, gana: 1.5 },
      ],
    };
    expect(linhasDaCaderneta(r)).toEqual([
      { rotulo: 'Cartas', lastro: 13, gana: 0 },
      { rotulo: '2 tentos', lastro: 40, gana: 0 },
      { rotulo: 'Encantado ×1,5', lastro: 0, gana: 0.5, amuleto: true },
    ]);
  });

  it('na derrota com truco querido, a parada é a última linha', () => {
    let vistas = 0;
    for (const r of maos(0, 80)) {
      if (!r.montes!.perdida) continue;
      vistas++;
      expect(fecha(r).at(-1)).toEqual({ rotulo: 'Truco querido perdido', lastro: 0, gana: -r.montes!.perdida, perda: true });
    }
    expect(vistas).toBeGreaterThan(3);
  });

  it('sem Dois montes não há caderneta', () => {
    expect(linhasDaCaderneta({ passos: [] })).toEqual([]);
  });
});
