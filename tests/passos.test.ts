import { describe, expect, it } from 'vitest';
import { Corrida, Mao, aleatorioComSemente, aplicarAmuletos, calcularGloria, carta } from '../src/regras';
import { botPeao } from '../src/ia/bot';

/** Exemplo do documento: espadão e 3 vencem, envido e retruco aceitos e vencidos. */
function maoExemplo(): Mao {
  const m = new Mao({
    cartas: [
      [carta(1, 'espadas', 'benta'), carta(3, 'copas'), carta(7, 'copas')],
      [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
    ],
    mao: 0,
  });
  for (const a of [
    { tipo: 'cantar', canto: 'envido' },
    { tipo: 'quero' },
    { tipo: 'cantar', canto: 'truco' },
    { tipo: 'cantar', canto: 'retruco' },
    { tipo: 'quero' },
    { tipo: 'jogar', carta: carta(1, 'espadas') },
    { tipo: 'jogar', carta: carta(4, 'ouros') },
    { tipo: 'jogar', carta: carta(3, 'copas') },
    { tipo: 'jogar', carta: carta(5, 'paus') },
  ] as const)
    m.aplicar(a);
  return m;
}

describe('Passos da pontuação', () => {
  it('seguem a ordem cartas, marcas, tentos, cantos, benzeduras, pagou para ver e terminam no total', () => {
    const g = calcularGloria(maoExemplo(), 0, { truco: 2 });
    expect(g.passos!.map((p) => p.origem)).toEqual(['carta', 'marca', 'carta', 'tentos', 'vitoria', 'canto', 'canto', 'canto', 'benzedura', 'pagou']);
    expect(g.passos![0]).toMatchObject({ vaza: 0, lastro: 21, gana: 1, tentos: 0 });
    const ultimo = g.passos!.at(-1)!;
    expect([ultimo.lastro, ultimo.gana, ultimo.tentos]).toEqual([g.lastro, g.gana, g.tentos]);
  });

  it('cada amuleto que age vira um passo, com o valor acumulado', () => {
    const base = calcularGloria(maoExemplo(), 0);
    const r = aplicarAmuletos(base, {
      mao: maoExemplo(),
      indiceMao: 0,
      matesRestantes: 3,
      matesPorMesa: 3,
      amuletos: [{ id: 'cuia_do_vo' }, { id: 'faca_de_ponta' }],
    });
    const deAmuleto = r.passos.filter((p) => p.origem === 'amuleto');
    expect(deAmuleto.map((p) => p.idAmuleto)).toEqual(['cuia_do_vo', 'faca_de_ponta']);
    const ultimo = r.passos.at(-1)!;
    expect(ultimo).toMatchObject({ origem: 'pagou', nome: 'Pagou para ver', texto: '×2 Gana' });
    expect(ultimo.gana).toBe(r.gana);
    expect(ultimo.gana).toBe(deAmuleto[1]!.gana * 2);
    expect(Math.floor((ultimo.lastro + 20 * r.tentos) * ultimo.gana)).toBe(r.gloria);
  });

  it('em mãos de verdade, o último passo sempre bate com o resumo', () => {
    const rnd = aleatorioComSemente(3);
    const c = new Corrida(rnd);
    c.amuletos = [{ id: 'pala_de_la' }, { id: 'tropilha' }, { id: 'erva_nova' }];
    const mesa = c.iniciarMesa();
    for (let i = 0; i < 30 && !mesa.resultado; i++) {
      const m = mesa.novaMao();
      while (!m.terminada) m.aplicar(botPeao(m, rnd));
      const r = mesa.encerrarMao();
      const ultimo = r.passos?.at(-1);
      if (!ultimo) {
        expect(r.gloria).toBe(0);
        continue;
      }
      expect(Math.floor((ultimo.lastro + 20 * ultimo.tentos) * ultimo.gana)).toBe(r.gloria);
    }
  });
});
