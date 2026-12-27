import { describe, expect, it } from 'vitest';
import {
  type AmuletoNaCorrida,
  type Carta,
  Mao,
  Mesa,
  aplicarAmuletos,
  calcularGloria,
  carta,
  comparadorComAmuletos,
} from '../src/regras';

const MAO_FORTE: [Carta[], Carta[]] = [
  [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')],
  [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
];

/** Jogador 0 é mão, ganha envido querido e retruco querido com espadão e 3 (exemplo do documento). */
function maoDoExemplo(): Mao {
  const m = new Mao({ cartas: [[...MAO_FORTE[0]], [...MAO_FORTE[1]]], mao: 0 });
  m.aplicar({ tipo: 'cantar', canto: 'envido' });
  m.aplicar({ tipo: 'quero' });
  m.aplicar({ tipo: 'cantar', canto: 'truco' });
  m.aplicar({ tipo: 'cantar', canto: 'retruco' });
  m.aplicar({ tipo: 'quero' });
  for (const c of [carta(1, 'espadas'), carta(4, 'ouros'), carta(3, 'copas'), carta(5, 'paus')]) {
    m.aplicar({ tipo: 'jogar', carta: c });
  }
  return m;
}

function pontuar(m: Mao, amuletos: AmuletoNaCorrida[], extra: Partial<{ indiceMao: number; matesRestantes: number }> = {}) {
  return aplicarAmuletos(calcularGloria(m, 0), {
    mao: m,
    amuletos,
    indiceMao: extra.indiceMao ?? 1,
    matesRestantes: extra.matesRestantes ?? 0,
    matesPorMesa: 3,
  });
}

describe('amuletos', () => {
  it('sem amuletos, a Glória é a base (1640)', () => {
    // Lastro 34 das cartas + 30 do envido vencido; envido e retruco aceitos dobram a Gana no fim.
    expect(pontuar(maoDoExemplo(), []).gloria).toBe(1640);
  });

  it('Cuia do Vô: +1 Gana com envido vencido', () => {
    const r = pontuar(maoDoExemplo(), [{ id: 'cuia_do_vo' }]);
    expect(r.gana).toBe(12);
    expect(r.gloria).toBe((64 + 100) * 12);
  });

  it('Espora Gasta: +20 de Lastro por truco vencido', () => {
    expect(pontuar(maoDoExemplo(), [{ id: 'espora_gasta' }]).lastro).toBe(84);
  });

  it('Garrucha: Gana ×3 quando o espadão vence vaza e a mão', () => {
    expect(pontuar(maoDoExemplo(), [{ id: 'garrucha' }]).gana).toBe(30);
  });

  it('a ordem importa: somar antes de multiplicar rende mais', () => {
    const antes = pontuar(maoDoExemplo(), [{ id: 'cuia_do_vo' }, { id: 'garrucha' }]).gana;
    const depois = pontuar(maoDoExemplo(), [{ id: 'garrucha' }, { id: 'cuia_do_vo' }]).gana;
    expect(antes).toBe(36);
    expect(depois).toBe(32);
  });

  it('Faca de Ponta só vale na primeira mão da mesa', () => {
    expect(pontuar(maoDoExemplo(), [{ id: 'faca_de_ponta' }], { indiceMao: 0 }).gana).toBe(15);
    expect(pontuar(maoDoExemplo(), [{ id: 'faca_de_ponta' }], { indiceMao: 2 }).gana).toBe(10);
  });

  it('Erva Nova: ×1,5 com 3 mates sobrando, e a Glória é arredondada para baixo', () => {
    const r = pontuar(maoDoExemplo(), [{ id: 'erva_nova' }], { matesRestantes: 3 });
    expect(r.gana).toBe(15);
    expect(r.gloria).toBe(Math.floor(164 * 15));
  });

  it('Galo de Briga guarda Gana a cada retruco ou vale quatro vencido', () => {
    const galo: AmuletoNaCorrida = { id: 'galo_de_briga' };
    const m = new Mao({ cartas: [[...MAO_FORTE[0]], [...MAO_FORTE[1]]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'cantar', canto: 'retruco' });
    m.aplicar({ tipo: 'cantar', canto: 'vale_quatro' });
    m.aplicar({ tipo: 'quero' });
    for (const c of [carta(1, 'espadas'), carta(4, 'ouros'), carta(3, 'copas'), carta(5, 'paus')]) {
      m.aplicar({ tipo: 'jogar', carta: c });
    }
    pontuar(m, [galo]);
    expect(galo.estado).toBe(1);
    // A mão do exemplo tem retruco vencido: guarda mais 1 e soma tudo.
    expect(pontuar(maoDoExemplo(), [galo]).gana).toBe(14);
    expect(galo.estado).toBe(2);
  });

  it('truco corrido conta como truco vencido; Chapéu de Aba Larga dá +1 Gana', () => {
    const m = new Mao({ cartas: [[...MAO_FORTE[0]], [...MAO_FORTE[1]]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    // 1 + 1 de vencer a mão + 1 do truco corrido
    expect(pontuar(m, []).gana).toBe(3);
    expect(pontuar(m, [{ id: 'chapeu_de_aba_larga' }]).gana).toBe(4);
  });

  it('Chapéu de Aba Larga: correr do vale quatro conta vale quatro vencido', () => {
    const cantar = (m: Mao) => {
      m.aplicar({ tipo: 'cantar', canto: 'truco' });
      m.aplicar({ tipo: 'cantar', canto: 'retruco' });
      m.aplicar({ tipo: 'cantar', canto: 'vale_quatro' });
      m.aplicar({ tipo: 'nao_quero' });
      return m;
    };
    const sem = cantar(new Mao({ cartas: [[...MAO_FORTE[0]], [...MAO_FORTE[1]]], mao: 0 }));
    expect(sem.cantosVencidos).toEqual([{ jogador: 0, canto: 'retruco', corrido: true }]);
    const com = cantar(new Mao({ cartas: [[...MAO_FORTE[0]], [...MAO_FORTE[1]]], mao: 0, trucoCorridoCheio: 0 }));
    expect(com.cantosVencidos).toEqual([{ jogador: 0, canto: 'vale_quatro', corrido: true }]);
  });

  it('Espora Gasta só paga o truco querido, não o corrido', () => {
    const m = new Mao({ cartas: [[...MAO_FORTE[0]], [...MAO_FORTE[1]]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(pontuar(m, [{ id: 'espora_gasta' }]).lastro).toBe(pontuar(m, []).lastro);
  });

  it('Ferradura Torta: 4 empata com 3', () => {
    const cmp = comparadorComAmuletos([{ id: 'ferradura_torta' }])!;
    expect(cmp(carta(4, 'copas'), carta(3, 'ouros'))).toBe(0);
    expect(cmp(carta(4, 'copas'), carta(2, 'ouros'))).toBeGreaterThan(0);
    expect(comparadorComAmuletos([])(carta(4, 'copas'), carta(3, 'copas'))).toBeLessThan(0);
  });
});

describe('mates', () => {
  it('trocar gasta 1 mate e muda as cartas e o envido', () => {
    const mesa = new Mesa({ metaGloria: 100, mates: 2 });
    const m = mesa.novaMao();
    const antes = [...m.cartasNaMao(0)];
    const novas = mesa.trocarCartas([antes[0]!, antes[1]!]);
    expect(mesa.mates).toBe(1);
    expect(m.cartasNaMao(0)).toContain(novas[0]);
    expect(m.cartasIniciais[0]).toContain(novas[1]);
    expect(m.cartasNaMao(0)).toContain(antes[2]);
  });

  it('não dá para trocar depois de um canto ou de jogar', () => {
    const mesa = new Mesa({ metaGloria: 100 });
    const m = mesa.novaMao();
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'quero' });
    expect(mesa.podeTrocar()).toBe(false);
  });

  it('sem mates, sem troca', () => {
    const mesa = new Mesa({ metaGloria: 100, mates: 0 });
    mesa.novaMao();
    expect(mesa.podeTrocar()).toBe(false);
  });
});
