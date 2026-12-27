import { describe, expect, it } from 'vitest';
import { type Carta, Mao, X_TRINCA, aplicarAmuletos, calcularGloria, carta, temTrinca } from '../src/regras';

const TRINCA = [carta(3, 'espadas'), carta(3, 'copas'), carta(3, 'ouros')];
const IGUAIS = [carta(7, 'espadas'), carta(7, 'espadas'), carta(7, 'espadas')];
const PAR = [carta(3, 'espadas'), carta(3, 'copas'), carta(2, 'ouros')];
const FRACA = [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')];

/** Joga a mão até o fim só baixando cartas. */
function mao(minhas: Carta[], dele: Carta[] = FRACA): Mao {
  const m = new Mao({ cartas: [[...minhas], [...dele]], mao: 0 });
  while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0]! });
  return m;
}

const comAmuletos = (m: Mao) =>
  aplicarAmuletos(calcularGloria(m, 0), { mao: m, indiceMao: 1, matesRestantes: 0, matesPorMesa: 3, amuletos: [{ id: 'cuia_do_vo' }] });

describe('Trinca', () => {
  it('são três cartas do mesmo número, iguais ou não', () => {
    expect(temTrinca(TRINCA)).toBe(true);
    expect(temTrinca(IGUAIS)).toBe(true);
    expect(temTrinca(PAR)).toBe(false);
  });

  it('mão vencida com trinca multiplica a Gana', () => {
    for (const cartas of [TRINCA, IGUAIS]) {
      const r = calcularGloria(mao(cartas), 0);
      expect(r.gana).toBe(2 * X_TRINCA);
      expect(r.gloria).toBe(Math.floor((r.lastro + 20 * r.tentos) * r.gana));
      expect(r.passos!.at(-1)).toMatchObject({ origem: 'trinca', nome: 'Trinca', gana: r.gana });
    }
    expect(calcularGloria(mao(PAR), 0).trinca).toBeUndefined();
  });

  it('mão perdida não ganha nada, nem indo ao baralho', () => {
    expect(calcularGloria(mao(FRACA, TRINCA), 0).trinca).toBeUndefined();
    const m = new Mao({ cartas: [[...TRINCA], [...FRACA]], mao: 0 });
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(calcularGloria(m, 0).gana).toBe(1);
  });

  it('entra depois dos amuletos e antes do Pagou para ver', () => {
    const m = new Mao({ cartas: [[...TRINCA], [...FRACA]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'quero' });
    while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0]! });
    const base = calcularGloria(m, 0);
    const r = comAmuletos(m);
    const semOsDoFim = base.gana / X_TRINCA / 1.5;
    expect(r.passos.slice(-2).map((p) => p.origem)).toEqual(['trinca', 'pagou']);
    expect(r.passos.at(-3)!.gana).toBeGreaterThanOrEqual(semOsDoFim);
    expect(r.gana).toBeCloseTo(r.passos.at(-3)!.gana * X_TRINCA * 1.5);
    expect(r.gloria).toBe(Math.floor((r.lastro + 20 * r.tentos) * r.gana));
  });
});
