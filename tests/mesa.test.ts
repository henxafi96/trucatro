import { describe, expect, it } from 'vitest';
import { Mesa, aleatorioComSemente, carta } from '../src/regras';
import { botPeao } from '../src/ia/bot';

describe('Mesa', () => {
  it('tentos do jogador viram Glória; os do adversário vão para o placar dele', () => {
    const mesa = new Mesa({ metaGloria: 150 });
    const m = mesa.novaMao([
      [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')],
      [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
    ]);
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    const r = mesa.encerrarMao();
    // Cartas guardadas (21 + 13 + 7), o tento do truco não querido e a mão vencida: (41 + 20) × 2
    expect(r.gloria).toBe(122);
    expect(mesa.gloria).toBe(122);
    expect(mesa.tentosAdversario).toBe(0);
  });

  it('o adversário vence ao chegar a 12 tentos, mesmo no meio da mão', () => {
    const mesa = new Mesa({ metaGloria: 10_000 });
    mesa.tentosAdversario = 11;
    const m = mesa.novaMao([
      [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
      [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')],
    ]);
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'quero' });
    expect(m.terminada).toBe(true);
    mesa.encerrarMao();
    expect(mesa.resultado).toBe('derrota');
  });

  it('falta envido vale o que falta para o adversário fechar', () => {
    const mesa = new Mesa({ metaGloria: 100 });
    mesa.tentosAdversario = 4;
    expect(mesa.valorFalta()).toBe(8);
  });

  it('mesas completas entre bots sempre terminam', () => {
    const rnd = aleatorioComSemente(5);
    let vitorias = 0;
    for (let i = 0; i < 300; i++) {
      const mesa = new Mesa({ metaGloria: 300, aleatorio: rnd });
      while (!mesa.resultado) {
        const m = mesa.novaMao();
        while (!m.terminada) m.aplicar(botPeao(m, rnd));
        mesa.encerrarMao();
      }
      if (mesa.resultado === 'vitoria') vitorias++;
    }
    // Com dois bots iguais, a meta de 300 não deve ser trivial nem impossível.
    expect(vitorias).toBeGreaterThan(30);
    expect(vitorias).toBeLessThan(290);
    console.log(`Peão x Peão, meta 300: ${vitorias}/300 vitórias do jogador`);
  });
});

describe('cartas únicas na mesa', () => {
  it('nenhuma carta aparece duas vezes, nem depois de trocar com mate', async () => {
    const { mesmaCarta } = await import('../src/regras');
    const rnd = aleatorioComSemente(77);
    for (let i = 0; i < 2000; i++) {
      const mesa = new Mesa({ metaGloria: 1e9, aleatorio: rnd, mates: 1 });
      const m = mesa.novaMao();
      mesa.trocarCartas([m.cartasNaMao(0)[0]!, m.cartasNaMao(0)[1]!]);
      const todas = [...m.cartasNaMao(0), ...m.cartasNaMao(1)];
      for (let a = 0; a < todas.length; a++) {
        for (let b = a + 1; b < todas.length; b++) expect(mesmaCarta(todas[a]!, todas[b]!)).toBe(false);
      }
    }
  });
});
