import { describe, expect, it } from 'vitest';
import { type Lance, type Registro, conferir } from '../scripts/duplas/arbitro';
import { atacarRede } from '../scripts/duplas/rede';
import { atacar, contagemVazia } from '../scripts/duplas/sincronia';
import { botAleatorio } from '../src/ia/bot';
import { type Assento, type Carta, Mao, MaoDupla, MesaDupla, type Testa, aleatorioComSemente, carta, criarBaralho, embaralhar } from '../src/regras';

/** Traduz uma mão do motor (1 contra 1 ou em dupla) para o árbitro. */
function registroDaMao(m: Mao | MaoDupla, valorFalta: number, valorResto?: number): Registro {
  const lances = (m.eventos as MaoDupla['eventos']).flatMap((e): Lance[] => {
    switch (e.tipo) {
      case 'jogou': return [{ tipo: 'jogou', lugar: e.assento ?? e.jogador, carta: e.carta }];
      case 'cantou': return [{ tipo: 'cantou', lugar: e.assento ?? e.jogador, canto: e.canto }];
      case 'quis':
      case 'nao_quis':
      case 'foi_ao_baralho': return [{ tipo: e.tipo, lugar: e.assento ?? e.jogador }];
      case 'pontos': return [{ tipo: 'pontos', equipe: e.jogador, pontos: e.pontos }];
      case 'vaza': return [{ tipo: 'vaza', vencedora: e.vencedor }];
      case 'fim': return [{ tipo: 'fim', vencedora: e.vencedor, porAlvo: e.motivo === 'alvo' }];
      default: return [];
    }
  });
  return { cartas: m.cartasIniciais, mao: m.mao, valorFalta, valorResto, lances };
}

/** Cópia da lista com uma posição trocada. */
const trocar = <T,>(xs: readonly T[], i: number, x: T): T[] => xs.map((y, k) => (k === i ? x : y));

const joga = (lugar: number, c: Carta): Lance => ({ tipo: 'jogou', lugar, carta: c });

describe('árbitro contra o motor 1 contra 1', () => {
  const rnd = aleatorioComSemente(22);
  const registros = Array.from({ length: 4000 }, (_, i) => {
    // Metade das mãos sai de um naipe e meio, para dar bastante flor contra flor.
    const todas = criarBaralho();
    const b = embaralhar(i % 2 ? todas : todas.filter((c) => c.naipe === 'copas' || c.naipe === 'ouros'), rnd);
    const m = new Mao({ cartas: [b.slice(0, 3), b.slice(3, 6)], mao: (i % 4 > 1 ? 1 : 0), valorFalta: () => 7 });
    while (!m.terminada) m.aplicar(botAleatorio(m, rnd));
    return registroDaMao(m, 7);
  });

  it('concorda em 4000 mãos ao acaso', () => {
    expect(registros.flatMap((r) => conferir(r))).toEqual([]);
  });

  it('percebe quando os pontos, a vaza ou o vencedor estão errados', () => {
    for (const r of registros) {
      r.lances.forEach((x, i) => {
        const errado: Lance | null =
          x.tipo === 'pontos' ? { ...x, pontos: x.pontos + 1 }
          : x.tipo === 'vaza' ? { ...x, vencedora: x.vencedora === 0 ? 1 : 0 }
          : x.tipo === 'fim' ? { ...x, vencedora: 1 - x.vencedora! }
          : null;
        if (errado) expect(conferir({ ...r, lances: trocar(r.lances, i, errado) })).not.toEqual([]);
      });
    }
  });
});

describe('árbitro em duplas', () => {
  // Lugares na roda: 0 e 2 contra 1 e 3.
  const cartas = [
    [carta(3, 'copas'), carta(4, 'paus'), carta(5, 'espadas')],
    [carta(2, 'copas'), carta(4, 'ouros'), carta(10, 'paus')],
    [carta(3, 'ouros'), carta(6, 'copas'), carta(11, 'espadas')],
    [carta(2, 'paus'), carta(5, 'ouros'), carta(10, 'copas')],
  ];
  const vaza1 = [0, 1, 2, 3].map((l) => joga(l, cartas[l]![0]!));

  it('empate entre parceiros não é parda: a dupla leva e abre quem jogou primeiro a maior', () => {
    const lances: Lance[] = [
      ...vaza1, { tipo: 'vaza', vencedora: 0 },
      joga(0, cartas[0]![1]!), joga(1, cartas[1]![1]!), joga(2, cartas[2]![2]!), joga(3, cartas[3]![1]!),
      { tipo: 'vaza', vencedora: 0 }, { tipo: 'pontos', equipe: 0, pontos: 1 }, { tipo: 'fim', vencedora: 0, porAlvo: false },
    ];
    expect(conferir({ cartas, mao: 0, valorFalta: 12, lances })).toEqual([]);
    expect(conferir({ cartas, mao: 0, valorFalta: 12, lances: trocar<Lance>(lances, 4, { tipo: 'vaza', vencedora: null }) })).not.toEqual([]);
  });

  it('empate entre adversários é parda e abre de novo quem abriu', () => {
    const cs = trocar(
      trocar(cartas, 1, [carta(3, 'paus'), carta(4, 'ouros'), carta(10, 'paus')]),
      2, [carta(6, 'copas'), carta(12, 'ouros'), carta(11, 'espadas')],
    );
    const lances: Lance[] = [
      joga(0, cs[0]![0]!), joga(1, cs[1]![0]!), joga(2, cs[2]![0]!), joga(3, cs[3]![0]!), { tipo: 'vaza', vencedora: null },
      joga(0, cs[0]![1]!), joga(1, cs[1]![1]!), joga(2, cs[2]![1]!), joga(3, cs[3]![1]!), { tipo: 'vaza', vencedora: 0 },
      { tipo: 'pontos', equipe: 0, pontos: 1 }, { tipo: 'fim', vencedora: 0, porAlvo: false },
    ];
    expect(conferir({ cartas: cs, mao: 0, valorFalta: 12, lances })).toEqual([]);
  });

  it('empate no envido fica com quem está mais perto do mão, e o parceiro não responde ao próprio canto', () => {
    // Lugar 1 e lugar 2 têm 27; o mão é o 2, então leva a dupla 0.
    const cs = [
      [carta(3, 'copas'), carta(4, 'paus'), carta(5, 'espadas')],
      [carta(7, 'copas'), carta(10, 'copas'), carta(4, 'ouros')],
      [carta(7, 'ouros'), carta(11, 'ouros'), carta(1, 'paus')],
      [carta(2, 'paus'), carta(6, 'espadas'), carta(12, 'copas')],
    ];
    const jogo = (quer: number, leva: number, mao: number) =>
      conferir({ cartas: cs, mao, valorFalta: 12, lances: [
        { tipo: 'cantou', lugar: mao, canto: 'envido' }, { tipo: 'quis', lugar: quer },
        { tipo: 'pontos', equipe: leva, pontos: 2 }, { tipo: 'foi_ao_baralho', lugar: mao },
        { tipo: 'pontos', equipe: 1 - (mao % 2), pontos: 1 }, { tipo: 'fim', vencedora: 1 - (mao % 2), porAlvo: false },
      ] });
    expect(jogo(3, 0, 2)).toEqual([]);
    expect(jogo(2, 1, 1)).toEqual([]);
    expect(jogo(3, 1, 2)).not.toEqual([]);
    expect(jogo(0, 0, 2).join()).toContain('próprio canto');
  });
});

describe('motor em duplas', () => {
  it('o árbitro concorda em 8000 mãos ao acaso, um terço delas com muita flor', () => {
    const rnd = aleatorioComSemente(99);
    for (let i = 0; i < 8000; i++) {
      const b = embaralhar(criarBaralho(), rnd);
      const cartas: [Carta[], Carta[], Carta[], Carta[]] = [[], [], [], []];
      if (i % 3 === 0) {
        for (const [l, naipe] of [[0, 'copas'], [1 + (i % 2) * 2, 'ouros'], [2, 'espadas']] as const) {
          if (rnd() < 0.7) for (const c of b.filter((x) => x.naipe === naipe).slice(0, 3)) cartas[l]!.push(b.splice(b.indexOf(c), 1)[0]!);
        }
      }
      for (const cs of cartas) while (cs.length < 3) cs.push(b.pop()!);
      const m = new MaoDupla({ cartas, mao: (i % 4) as Assento, valorFalta: () => 7 });
      while (!m.terminada) {
        const lugar = m.decidem[Math.floor(rnd() * m.decidem.length)]!;
        const todas = m.acoesValidas(lugar);
        const cartasSo = todas.filter((a) => a.tipo === 'jogar');
        const acoes = cartasSo.length && rnd() < 0.5 ? cartasSo : todas;
        m.aplicar(lugar, acoes[Math.floor(rnd() * acoes.length)]!);
      }
      expect(conferir(registroDaMao(m, 7))).toEqual([]);
    }
  });

  it('anfitrião, convidado e quem caiu e voltou ficam iguais, e lance recusado não muda nada', () => {
    const conta = contagemVazia();
    for (let s = 1; s <= 25; s++) expect(atacar(s, conta)).toBeNull();
    expect(conta.invalidos).toBeGreaterThan(50);
    expect(conta.retomadas).toBeGreaterThan(20);
  }, 30000);
});

describe('motor em trios', () => {
  /** Joga ao acaso até o fim; metade das vezes só cartas, para as mãos chegarem à terceira vaza. */
  const jogarAoAcaso = (m: MaoDupla | Testa, rnd: () => number) => {
    while (!m.terminada) {
      const lugar = m.decidem[Math.floor(rnd() * m.decidem.length)]!;
      const todas = m.acoesValidas(lugar);
      const cartasSo = todas.filter((a) => a.tipo === 'jogar');
      const acoes = cartasSo.length && rnd() < 0.5 ? cartasSo : todas;
      m.aplicar(lugar, acoes[Math.floor(rnd() * acoes.length)]!);
    }
  };
  /** Seis mãos; `flor` põe flor em vários lugares. */
  const seisMaos = (rnd: () => number, flor: boolean) => {
    const b = embaralhar(criarBaralho(), rnd);
    const cartas: Carta[][] = [[], [], [], [], [], []];
    if (flor) {
      for (const [k, naipe] of (['copas', 'ouros', 'espadas', 'paus'] as const).entries()) {
        const l = (k * 5 + Math.floor(rnd() * 3)) % 6;
        if (rnd() < 0.7 && !cartas[l]!.length) for (const c of b.filter((x) => x.naipe === naipe).slice(0, 3)) cartas[l]!.push(b.splice(b.indexOf(c), 1)[0]!);
      }
    }
    for (const cs of cartas) while (cs.length < 3) cs.push(b.pop()!);
    return cartas as [Carta[], Carta[], Carta[], Carta[], Carta[], Carta[]];
  };

  it('o árbitro concorda em 6000 mãos de seis ao acaso', () => {
    const rnd = aleatorioComSemente(66);
    for (let i = 0; i < 6000; i++) {
      const m = new MaoDupla({ cartas: seisMaos(rnd, i % 2 === 0), mao: (i % 6) as Assento, valorFalta: () => 7 });
      jogarAoAcaso(m, rnd);
      expect(conferir(registroDaMao(m, 7))).toEqual([]);
    }
  });

  it('o árbitro concorda em 3000 testas: três duelos com quem está na frente, falta e resto valendo 6, até 10 tentos', () => {
    const rnd = aleatorioComSemente(67);
    for (let i = 0; i < 3000; i++) {
      const cartas = seisMaos(rnd, i % 2 === 0);
      const primeiroMao = (i % 6) as Assento;
      const opcoes = { metaGloria: 1e9, alvoAdversario: 1000 };
      const t = new MesaDupla({ jogadores: [opcoes, opcoes, opcoes], aleatorio: rnd, primeiroMao }).novaTesta(cartas);
      jogarAoAcaso(t, rnd);
      t.duelos.forEach((d, k) => {
        const [eu, dele] = [k * 2, (k * 2 + 3) % 6];
        expect(d.cartasIniciais).toEqual([cartas[eu], cartas[dele]]);
        const vezDe = (l: number) => (l - primeiroMao + 6) % 6;
        expect(d.mao).toBe(vezDe(eu) < vezDe(dele) ? 0 : 1);
        expect(conferir(registroDaMao(d, 6, 6))).toEqual([]);
        expect(d.pontos[0] + d.pontos[1]).toBeLessThanOrEqual(10);
      });
    }
  });

  it('três aparelhos ficam iguais, com quem caiu e voltou, amuletos, causos e chefes', () => {
    const conta = contagemVazia();
    for (let s = 1; s <= 12; s++) expect(atacar(s, conta, 3)).toBeNull();
    expect(conta.testas).toBeGreaterThan(20);
    expect(conta.retomadas).toBeGreaterThan(10);
  }, 30000);
});

describe('sessão entre dois aparelhos', () => {
  it('com telas em ritmos diferentes, a dupla chega ao fim e fica igual', () => {
    const conta = {};
    for (let s = 1; s <= 8; s++) expect(atacarRede(s, { quedas: false, toqueDuplo: false }, conta)).toEqual([]);
  }, 30000);
});
