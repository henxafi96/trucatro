import { describe, expect, it } from 'vitest';
import { Mao, Partida, aleatorioComSemente, calcularGloria, carta } from '../src/regras';
import { botPeao } from '../src/ia/bot';

describe('Glória', () => {
  it('exemplo do documento: espadão e 3, envido e retruco vencidos = 1640', () => {
    const m = new Mao({
      cartas: [
        [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')], // envido 30 (3 e 7 de copas)
        [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')], // envido 6
      ],
      mao: 0,
    });
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'quero' });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'cantar', canto: 'retruco' });
    m.aplicar({ tipo: 'quero' });
    m.aplicar({ tipo: 'jogar', carta: carta(1, 'espadas') });
    m.aplicar({ tipo: 'jogar', carta: carta(4, 'ouros') });
    m.aplicar({ tipo: 'jogar', carta: carta(3, 'copas') });
    m.aplicar({ tipo: 'jogar', carta: carta(5, 'paus') });
    expect(m.terminada).toBe(true);
    // Retruco foi cantado pelo jogador 1 e aceito pelo 0, que venceu: conta retruco.
    const g = calcularGloria(m, 0);
    // 34 das cartas + 30 do envido vencido
    expect(g.lastro).toBe(64);
    expect(g.tentos).toBe(5);
    expect(g.conquistas).toEqual(['envido', 'retruco']);
    // Gana: 1 + 1 (venceu a mão) + 1 (envido) + 2 (retruco), e os dois cantos aceitos a dobram.
    expect(g.gana).toBe(10);
    expect(g.gloria).toBe((64 + 20 * 5) * 10);
  });

  it('benzeduras somam 15 de lastro e 1 de gana por nível', () => {
    const m = new Mao({
      cartas: [
        [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')],
        [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
      ],
      mao: 0,
    });
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'quero' });
    for (const c of [carta(1, 'espadas'), carta(4, 'ouros'), carta(3, 'copas'), carta(5, 'paus')]) {
      m.aplicar({ tipo: 'jogar', carta: c });
    }
    const g = calcularGloria(m, 0, { envido: 3 });
    // lastro 34 + 30 (envido) + 2×15, tentos 2 + 1 (vaza sem truco), gana 1 + 1 (venceu a mão) + 1 (envido) + 2 (níveis), vezes 1,5 do envido aceito
    expect(g.lastro).toBe(94);
    expect(g.tentos).toBe(3);
    expect(g.gana).toBe(7.5);
  });
});

describe('Partida', () => {
  it('bots jogam partidas completas até 12 tentos', () => {
    const rnd = aleatorioComSemente(123);
    for (let i = 0; i < 300; i++) {
      const p = new Partida({ aleatorio: rnd });
      while (!p.terminada) {
        const m = p.novaMao();
        while (!m.terminada) m.aplicar(botPeao(m, rnd));
        p.encerrarMao();
      }
      expect(Math.max(...p.placar)).toBeGreaterThanOrEqual(12);
      expect(p.vencedor).not.toBeNull();
    }
  });

  it('falta envido vale o que falta para o líder', () => {
    const p = new Partida();
    p.placar[0] = 5;
    p.placar[1] = 9;
    expect(p.valorFalta()).toBe(3);
  });
});

describe('Cartas guardadas', () => {
  const nova = () =>
    new Mao({
      cartas: [
        [carta(1, 'espadas'), carta(3, 'copas', 'ferro'), carta(7, 'copas')],
        [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
      ],
      mao: 0,
    });

  it('truco não querido: as cartas que ficaram na mão contam o lastro e as marcas', () => {
    const m = nova();
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    const r = calcularGloria(m, 0);
    // 21 + 13 + 7 + 20 (ferro) = 61 de lastro, 1 tento, Gana 3 (mão vencida e truco corrido)
    expect(r.lastro).toBe(61);
    expect(r.gloria).toBe((61 + 20) * 3);
    expect(r.passos?.filter((p) => p.nome?.includes('guardada'))).toHaveLength(3);
  });

  it('adversário indo ao baralho também conta as guardadas, inclusive a jogada antes', () => {
    const m = nova();
    m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(0)[0]! }); // espadão
    m.aplicar({ tipo: 'ir_ao_baralho' });
    const r = calcularGloria(m, 0);
    // A vaza não terminou, então o espadão (já na mesa) não conta; ficam 3 de copas com ferro e 7 de copas.
    expect(r.lastro).toBe(13 + 20 + 7);
  });

  it('quem perde a mão não ganha nada pelas guardadas', () => {
    const m = nova();
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(calcularGloria(m, 0).lastro).toBe(0);
    // Quem ganhou com o baralho do outro leva as suas: 4 + 5 + 6.
    expect(calcularGloria(m, 1).lastro).toBe(15);
  });
});
