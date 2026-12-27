import { describe, expect, it } from 'vitest';
import { type Carta, Corrida, FAMA_MAXIMA, MAOS_DA_FAMA, Mao, Mesa, RAIVA_MAXIMA, aleatorioComSemente, carta, criarBaralho, embaralhar, famaDeTrucador } from '../src/regras';
import { botCapataz, botPeao } from '../src/ia/bot';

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
    // Cartas guardadas (21 + 13 + 7), o tento do truco não querido, a mão vencida e o truco corrido: (41 + 20) × 3
    expect(r.gloria).toBe(183);
    expect(mesa.gloria).toBe(183);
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
      const mesa = new Mesa({ metaGloria: 420, aleatorio: rnd });
      while (!mesa.resultado) {
        const m = mesa.novaMao();
        while (!m.terminada) m.aplicar(botPeao(m, rnd));
        mesa.encerrarMao();
      }
      if (mesa.resultado === 'vitoria') vitorias++;
    }
    // Com dois bots iguais, a meta de 420 não deve ser trivial nem impossível.
    expect(vitorias).toBeGreaterThan(30);
    expect(vitorias).toBeLessThan(290);
    console.log(`Peão x Peão, meta 420: ${vitorias}/300 vitórias do jogador`);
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

describe('Raiva do adversário', () => {
  const nova = () => new Mesa({ metaGloria: 1e9, aleatorio: aleatorioComSemente(3) });

  it('sobe quando ele corre do seu canto, desce quando quer e para em 3', () => {
    const mesa = nova();
    expect(mesa.raiva).toBe(0);
    for (let i = 0; i < 4; i++) {
      const m = mesa.novaMao();
      if (m.quemDecide !== 0) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(1)[0]! });
      m.aplicar({ tipo: 'cantar', canto: 'truco' });
      m.aplicar({ tipo: 'nao_quero' });
      mesa.encerrarMao();
      expect(mesa.raiva).toBe(Math.min(i + 1, RAIVA_MAXIMA));
    }
    const m = mesa.novaMao();
    if (m.quemDecide !== 0) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(1)[0]! });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'quero' });
    expect(mesa.raiva).toBe(RAIVA_MAXIMA - 1);
  });

  it('com raiva, o bot quer envido com menos chance de ganhar', () => {
    const rnd = aleatorioComSemente(11);
    let calmo = 0;
    let brabo = 0;
    for (let i = 0; i < 300; i++) {
      const b = embaralhar(criarBaralho(), rnd);
      const cartas: [Carta[], Carta[]] = [b.slice(0, 3), b.slice(3, 6)];
      const m = new Mao({ cartas, mao: 0 });
      m.aplicar({ tipo: 'cantar', canto: 'envido' });
      if (botCapataz(m, aleatorioComSemente(i)).tipo === 'quero') calmo++;
      if (botCapataz(m, aleatorioComSemente(i), { raiva: RAIVA_MAXIMA }).tipo === 'quero') brabo++;
    }
    expect(brabo).toBeGreaterThan(calmo * 1.5);
  });

  it('com uma carta só no resto do baralho, a troca é de no máximo 1', () => {
    const cartas = criarBaralho();
    const mesa = new Mesa({
      metaGloria: 1e9,
      aleatorio: aleatorioComSemente(1),
      baralhoJogador: cartas.slice(0, 4),
      baralhoAdversario: cartas.slice(20),
    });
    const mao = mesa.novaMao().cartasNaMao(0);
    expect(mesa.limiteTroca).toBe(1);
    mesa.trocarCartas(mao.slice(0, 1));
    expect(mesa.podeTrocar()).toBe(false);
  });
});

describe('Fama de trucador', () => {
  const maos = (trucadas: number, quietas: number) => [...Array<boolean>(quietas).fill(false), ...Array<boolean>(trucadas).fill(true)];

  it('só aparece para quem truca quase toda mão', () => {
    expect(famaDeTrucador([])).toBe(0);
    expect([17, 18, 19, 20].map((n) => famaDeTrucador(maos(n, 20 - n)))).toEqual([0, 1, 2, FAMA_MAXIMA]);
  });

  it('no começo da corrida, demora 5 mãos seguidas para aparecer', () => {
    expect([1, 2, 3, 4, 5].map((n) => famaDeTrucador(maos(n, 0)))).toEqual([0, 0, 0, 0, 1]);
  });

  it('esquece as mãos antigas: quem para de trucar perde a fama', () => {
    expect(famaDeTrucador([...maos(40, 0), ...maos(0, 4)])).toBe(0);
    expect(famaDeTrucador([...maos(0, 40), ...maos(MAOS_DA_FAMA, 0)])).toBe(FAMA_MAXIMA);
  });

  it('a mesa conta as mãos de antes e as dela, e só muda quando a mão termina', () => {
    const mesa = new Mesa({ metaGloria: 1e9, aleatorio: aleatorioComSemente(3), trucosAnteriores: maos(8, 0) });
    const antes = mesa.fama;
    expect(antes).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) {
      const m = mesa.novaMao();
      m.aplicar({ tipo: 'ir_ao_baralho' });
      if (!i) expect(mesa.fama).toBe(antes);
      mesa.encerrarMao();
    }
    expect(mesa.fama).toBe(0);
    expect(mesa.trucos.slice(-4)).toEqual([false, false, false, false]);
  });

  it('atravessa as mesas e vai no save; save antigo começa sem fama', () => {
    const c = new Corrida(aleatorioComSemente(5));
    c.trucosRecentes = maos(20, 0);
    expect(c.iniciarMesa(1).fama).toBe(FAMA_MAXIMA);
    const dados = c.paraDados();
    expect(Corrida.deDados(dados).iniciarMesa(1).fama).toBe(FAMA_MAXIMA);
    delete dados.trucosRecentes;
    expect(Corrida.deDados(dados).iniciarMesa(1).fama).toBe(0);
  });

  it('contra quem tem fama, o bot corre menos do truco', () => {
    const rnd = aleatorioComSemente(11);
    const correu = [0, 0];
    for (let i = 0; i < 300; i++) {
      const b = embaralhar(criarBaralho(), rnd);
      const m = new Mao({ cartas: [b.slice(0, 3), b.slice(3, 6)], mao: 0 });
      m.aplicar({ tipo: 'cantar', canto: 'truco' });
      [0, FAMA_MAXIMA].forEach((fama, k) => {
        if (botCapataz(m, aleatorioComSemente(i), { fama }).tipo === 'nao_quero') correu[k]!++;
      });
    }
    expect(correu[1]!).toBeLessThan(correu[0]! * 0.95);
  });
});
