import { describe, expect, it } from 'vitest';
import {
  type Canto, type Carta, Corrida, FATOR_META_PAGOU, Mao, METAS, aleatorioComSemente, aplicarAmuletos, calcularGloria, carta, vezesPagouParaVer,
} from '../src/regras';

const FORTE = [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')];
const FRACA = [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')];

/** Canta (e é respondido) e joga a mão até o fim, o jogador com as fortes. */
function mao(cantos: Canto[], resposta: 'quero' | 'nao_quero' = 'quero', cartas: [Carta[], Carta[]] = [FORTE, FRACA]): Mao {
  const m = new Mao({ cartas: [[...cartas[0]], [...cartas[1]]], mao: 0 });
  for (const canto of cantos) {
    m.aplicar({ tipo: 'cantar', canto });
    m.aplicar({ tipo: resposta });
  }
  while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0]! });
  return m;
}

const amuletos = (m: Mao, comPagou = true) =>
  aplicarAmuletos(calcularGloria(m, 0, {}, comPagou), { mao: m, indiceMao: 1, matesRestantes: 0, matesPorMesa: 3, amuletos: [{ id: 'cuia_do_vo' }] });

describe('Pagou para ver', () => {
  it('um canto aceito e vencido multiplica a Gana por 1,5', () => {
    for (const canto of ['truco', 'envido', 'real_envido', 'falta_envido'] as const) {
      const m = mao([canto]);
      const sem = calcularGloria(m, 0, {}, false);
      const com = calcularGloria(m, 0);
      expect(com.gana, canto).toBe(sem.gana * 1.5);
      expect(com.gloria, canto).toBe(Math.floor((com.lastro + 20 * com.tentos) * com.gana));
      expect(com.passos!.at(-1)).toMatchObject({ origem: 'pagou', nome: 'Pagou para ver', gana: com.gana });
    }
  });

  it('dois na mesma mão somam as metades: ×2, não ×2,25', () => {
    const m = mao(['envido', 'truco']);
    expect(vezesPagouParaVer(m, 0)).toBe(2);
    expect(calcularGloria(m, 0).gana).toBe(calcularGloria(m, 0, {}, false).gana * 2);
  });

  it('canto corrido, flor sem resposta e canto perdido não contam', () => {
    for (const m of [mao(['truco'], 'nao_quero'), mao(['envido'], 'nao_quero'), mao(['truco'], 'quero', [FRACA, FORTE])]) {
      expect(vezesPagouParaVer(m, 0)).toBe(1);
      expect(calcularGloria(m, 0).passos!.some((p) => p.origem === 'pagou')).toBe(false);
    }
    const flor = new Mao({ cartas: [[carta(7, 'copas'), carta(6, 'copas'), carta(5, 'copas')], [...FRACA]], mao: 0 });
    flor.aplicar({ tipo: 'cantar', canto: 'flor' });
    expect(vezesPagouParaVer(flor, 0)).toBe(1);
  });

  it('entra depois dos amuletos, num passo só', () => {
    const m = mao(['envido']);
    const sem = amuletos(m, false);
    const com = amuletos(m);
    expect(com.gana).toBe(sem.gana * 1.5);
    expect(com.gloria).toBe(Math.floor((com.lastro + 20 * com.tentos) * com.gana));
    expect(com.passos.filter((p) => p.origem === 'pagou')).toHaveLength(1);
    expect(com.passos.at(-1)).toMatchObject({ origem: 'pagou', gana: com.gana });
    expect(com.passos.at(-2)).toMatchObject({ origem: 'amuleto', gana: sem.gana });
  });

  it('metas 10% maiores, também em dupla; as contas em teste ficam como estavam', () => {
    const c = new Corrida(aleatorioComSemente(1));
    expect(c.meta).toBe(Math.round(METAS[0]![0] * FATOR_META_PAGOU));
    c.pessoas = 2;
    expect(c.meta).toBe(Math.round(METAS[0]![0] * 2 * FATOR_META_PAGOU));
    for (const conta of [{ contaNova: true }, { doisMontes: true }]) {
      const teste = new Corrida(aleatorioComSemente(1), 'normal', conta);
      expect(teste.opcoesDaMesa().contaEmTeste).toBe(true);
    }
  });

  it('na mesa de uma conta em teste a Glória não leva o ×1,5', () => {
    const glorias = [false, true].map((contaNova) => {
      const mesa = new Corrida(aleatorioComSemente(2), 'normal', { contaNova }).iniciarMesa();
      const m = mesa.novaMao();
      while (!m.terminada) {
        const a = m.acoesValidas();
        m.aplicar(a.find((x) => x.tipo === 'quero') ?? a.find((x) => x.tipo === 'cantar' && x.canto === 'truco') ?? a.find((x) => x.tipo === 'jogar')!);
      }
      const r = mesa.encerrarMao();
      return { r, vezes: vezesPagouParaVer(m, 0) };
    });
    expect(glorias[1]!.r.pagou).toBeUndefined();
    expect(!!glorias[0]!.r.pagou).toBe(glorias[0]!.vezes > 1);
  });
});
