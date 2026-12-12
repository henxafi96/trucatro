import { describe, expect, it } from 'vitest';
import { Mao, Partida, aleatorioComSemente, calcularGloria, carta } from '../src/regras';
import { botPeao } from '../src/ia/bot';

describe('Glória', () => {
  it('exemplo do documento: espadão e 3, envido e retruco vencidos = 670', () => {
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
    expect(g.lastro).toBe(34);
    expect(g.tentos).toBe(5);
    expect(g.conquistas).toEqual(['envido', 'retruco', 'vaza_seca']);
    // Gana: 1 + 1 (venceu a mão) + 1 (envido) + 2 (retruco)
    expect(g.gana).toBe(5);
    expect(g.gloria).toBe((34 + 20 * 5) * 5);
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
    // lastro 34 + 2×15, tentos 2 + 1 (vaza sem truco), gana 1 + 1 (venceu a mão) + 1 (envido) + 2 (níveis)
    expect(g.lastro).toBe(64);
    expect(g.tentos).toBe(3);
    expect(g.gana).toBe(5);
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
