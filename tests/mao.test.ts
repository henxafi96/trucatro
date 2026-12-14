import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type Canto,
  type Carta,
  Mao,
  type OpcoesMao,
  aleatorioComSemente,
  carta,
  chaveAcao,
  criarBaralho,
  embaralhar,
  vencedorPorVazas,
} from '../src/regras';
import { botAleatorio, botPeao } from '../src/ia/bot';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
const QUERO: Acao = { tipo: 'quero' };
const NAO_QUERO: Acao = { tipo: 'nao_quero' };

// Mãos sem flor. Envido: jogador 0 = 5, jogador 1 = 6 (nenhum par de naipe).
const E1 = carta(1, 'espadas');
const C4 = carta(4, 'copas');
const P5 = carta(5, 'paus');
const O3 = carta(3, 'ouros');
const C2 = carta(2, 'copas');
const E6 = carta(6, 'espadas');

function novaMao(extra: Partial<OpcoesMao> = {}): Mao {
  return new Mao({ cartas: [[E1, C4, P5], [O3, C2, E6]], mao: 0, ...extra });
}
function aplicarTodas(m: Mao, acoes: Acao[]) {
  for (const a of acoes) m.aplicar(a);
}
const pode = (m: Mao, a: Acao) => m.acoesValidas().some((x) => chaveAcao(x) === chaveAcao(a));

describe('vazas', () => {
  it('ganha quem vence duas vazas; sem truco vale 1', () => {
    const m = novaMao();
    // v1: espadão x 6 -> 0; v2: 4c x 3o -> 1; v3: 1 abre 2c, 0 joga 5p -> 1
    aplicarTodas(m, [jogar(E1), jogar(E6), jogar(C4), jogar(O3), jogar(C2), jogar(P5)]);
    expect(m.terminada).toBe(true);
    expect(m.vencedor).toBe(1);
    expect(m.pontos).toEqual([0, 1]);
    expect(m.motivoFim).toBe('vazas');
  });

  it('termina cedo quando alguém vence as duas primeiras', () => {
    const m = new Mao({ cartas: [[E1, carta(1, 'paus'), P5], [O3, C2, E6]], mao: 0 });
    aplicarTodas(m, [jogar(E1), jogar(E6), jogar(carta(1, 'paus')), jogar(O3)]);
    expect(m.terminada).toBe(true);
    expect(m.vencedor).toBe(0);
  });

  it('regras de parda', () => {
    expect(vencedorPorVazas([null, 1], 0)).toBe(1);
    expect(vencedorPorVazas([0, null], 1)).toBe(0);
    expect(vencedorPorVazas([null, null], 0)).toBeUndefined();
    expect(vencedorPorVazas([null, null, 1], 0)).toBe(1);
    expect(vencedorPorVazas([null, null, null], 1)).toBe(1);
    expect(vencedorPorVazas([0, 1, null], 1)).toBe(0);
    expect(vencedorPorVazas([0, 1], 1)).toBeUndefined();
  });

  it('não deixa jogar fora da vez nem carta que não tem', () => {
    const m = novaMao();
    expect(() => m.aplicar(jogar(O3))).toThrow();
  });
});

describe('truco', () => {
  it('truco querido vale 2 para quem vence a mão', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('truco'), QUERO]);
    aplicarTodas(m, [jogar(E1), jogar(E6), jogar(C4), jogar(O3), jogar(C2), jogar(P5)]);
    expect(m.pontos).toEqual([0, 2]);
    expect(m.cantosVencidos).toContainEqual({ jogador: 1, canto: 'truco', querido: true });
  });

  it('truco não querido dá 1 a quem cantou e encerra a mão', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('truco'), NAO_QUERO]);
    expect(m.terminada).toBe(true);
    expect(m.pontos).toEqual([1, 0]);
    expect(m.motivoFim).toBe('nao_quero');
  });

  it('retruco não querido dá 2; vale quatro não querido dá 3', () => {
    const a = novaMao();
    aplicarTodas(a, [cantar('truco'), cantar('retruco'), NAO_QUERO]);
    expect(a.pontos).toEqual([0, 2]);
    const b = novaMao();
    aplicarTodas(b, [cantar('truco'), cantar('retruco'), cantar('vale_quatro'), NAO_QUERO]);
    expect(b.pontos).toEqual([3, 0]);
  });

  it('só quem aceitou pode subir o truco', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('truco'), QUERO]);
    // Vez do jogador 0, que cantou: não pode retrucar.
    expect(pode(m, cantar('retruco'))).toBe(false);
    m.aplicar(jogar(E1));
    // Vez do jogador 1, que aceitou: pode.
    expect(pode(m, cantar('retruco'))).toBe(true);
    aplicarTodas(m, [cantar('retruco'), QUERO]);
    expect(m.nivelTruco).toBe(3);
  });

  it('ir ao baralho dá 1 tento, ou o valor do truco aceito', () => {
    const a = novaMao();
    a.aplicar({ tipo: 'ir_ao_baralho' });
    expect(a.pontos).toEqual([0, 1]);
    const b = novaMao();
    aplicarTodas(b, [cantar('truco'), QUERO, { tipo: 'ir_ao_baralho' }]);
    expect(b.pontos).toEqual([0, 2]);
  });
});

describe('envido', () => {
  // Envido do jogador 0: 1e, 4c, 5p -> sem par -> 5. Jogador 1: 3o, 2c, 6e -> 6.
  it('envido querido vale 2 para o maior', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('envido'), QUERO]);
    expect(m.pontos).toEqual([0, 2]);
    expect(m.cantosVencidos).toContainEqual({ jogador: 1, canto: 'envido', querido: true });
  });

  it('envido não querido vale 1', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('envido'), NAO_QUERO]);
    expect(m.pontos).toEqual([1, 0]);
  });

  it('cadeia envido, real envido: querida 5, não querida 2', () => {
    const a = novaMao();
    aplicarTodas(a, [cantar('envido'), cantar('real_envido'), QUERO]);
    expect(a.pontos).toEqual([0, 5]);
    const b = novaMao();
    aplicarTodas(b, [cantar('envido'), cantar('real_envido'), NAO_QUERO]);
    expect(b.pontos).toEqual([0, 2]);
  });

  it('não dá para responder envido com envido (sem "envido envido")', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('envido')]);
    const cantos = m.acoesValidas().filter((a) => a.tipo === 'cantar').map((a) => (a as { canto: string }).canto);
    expect(cantos).not.toContain('envido');
    expect(cantos).toEqual(expect.arrayContaining(['real_envido', 'falta_envido']));
    expect(() => m.aplicar(cantar('envido'))).toThrow();
  });

  it('falta envido vale o que a partida disser', () => {
    const m = novaMao({ valorFalta: () => 9 });
    aplicarTodas(m, [cantar('falta_envido'), QUERO]);
    expect(m.pontos).toEqual([0, 9]);
  });

  it('empate no envido fica com o mão', () => {
    const m = new Mao({
      cartas: [[carta(7, 'copas'), carta(4, 'ouros'), carta(12, 'paus')], [carta(7, 'ouros'), carta(4, 'copas'), carta(12, 'espadas')]],
      mao: 1,
    });
    aplicarTodas(m, [cantar('envido'), QUERO]);
    expect(m.pontos).toEqual([0, 2]);
  });

  it('o envido está primeiro: responde truco com envido e depois volta ao truco', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('truco'), cantar('envido'), QUERO]);
    expect(m.pontos).toEqual([0, 2]);
    expect(m.pendente?.tipo).toBe('truco');
    expect(m.quemDecide).toBe(1);
    m.aplicar(QUERO);
    expect(m.nivelTruco).toBe(2);
  });

  it('o pé pode cantar envido antes de jogar, mas não depois', () => {
    const m = novaMao();
    m.aplicar(jogar(E1));
    expect(pode(m, cantar('envido'))).toBe(true);
    m.aplicar(jogar(E6));
    expect(pode(m, cantar('envido'))).toBe(false);
  });

  it('não pode cantar envido depois de aceitar o truco', () => {
    const m = novaMao();
    aplicarTodas(m, [cantar('truco'), QUERO]);
    expect(pode(m, cantar('envido'))).toBe(false);
  });
});

describe('flor', () => {
  const florPaus = [carta(7, 'paus'), carta(6, 'paus'), carta(12, 'paus')]; // 33
  const florCopas = [carta(5, 'copas'), carta(4, 'copas'), carta(11, 'copas')]; // 29

  it('flor sem flor do outro lado vale 3 e anula o envido', () => {
    const m = new Mao({ cartas: [florPaus, [O3, C2, E6]], mao: 1 });
    m.aplicar(cantar('envido'));
    expect(pode(m, cantar('flor'))).toBe(true);
    m.aplicar(cantar('flor'));
    expect(m.pontos).toEqual([3, 0]);
    expect(m.pendente).toBeNull();
    expect(pode(m, cantar('envido'))).toBe(false);
  });

  it('flor contra flor: aceita e a maior leva 6', () => {
    const m = new Mao({ cartas: [florCopas, florPaus], mao: 0 });
    m.aplicar(cantar('flor'));
    expect(pode(m, NAO_QUERO)).toBe(false);
    m.aplicar(QUERO);
    expect(m.pontos).toEqual([0, 6]);
  });

  it('contraflor não querida vale 4; querida vale 6; e o resto soma a falta', () => {
    const a = new Mao({ cartas: [florCopas, florPaus], mao: 0 });
    aplicarTodas(a, [cantar('flor'), cantar('contraflor'), NAO_QUERO]);
    expect(a.pontos).toEqual([0, 4]);
    const b = new Mao({ cartas: [florCopas, florPaus], mao: 0 });
    aplicarTodas(b, [cantar('flor'), cantar('contraflor'), QUERO]);
    expect(b.pontos).toEqual([0, 6]);
    const c = new Mao({ cartas: [florCopas, florPaus], mao: 0, valorFalta: () => 5 });
    aplicarTodas(c, [cantar('flor'), cantar('contraflor_resto'), QUERO]);
    expect(c.pontos).toEqual([0, 11]);
  });
});

describe('fim antecipado', () => {
  it('a mão para quando alguém fecha a partida', () => {
    const m = novaMao({ deveEncerrar: (p) => p[1] >= 2 });
    aplicarTodas(m, [cantar('envido'), QUERO]);
    expect(m.terminada).toBe(true);
    expect(m.motivoFim).toBe('alvo');
  });
});

describe('mãos aleatórias', () => {
  it('5000 mãos com jogadas ao acaso sempre terminam com pontos válidos', () => {
    const rnd = aleatorioComSemente(42);
    for (let i = 0; i < 5000; i++) {
      const b = embaralhar(criarBaralho(), rnd);
      const m = new Mao({ cartas: [b.slice(0, 3), b.slice(3, 6)], mao: (i % 2) as 0 | 1 });
      let passos = 0;
      while (!m.terminada) {
        m.aplicar(botAleatorio(m, rnd));
        if (++passos > 60) throw new Error('mão não terminou');
      }
      expect(m.pontos[0] + m.pontos[1]).toBeGreaterThan(0);
      expect(m.vencedor === null || m.pontos[m.vencedor] > 0).toBe(true);
    }
  });

  it('o bot Peão só escolhe ações válidas', () => {
    const rnd = aleatorioComSemente(7);
    for (let i = 0; i < 2000; i++) {
      const b = embaralhar(criarBaralho(), rnd);
      const m = new Mao({ cartas: [b.slice(0, 3), b.slice(3, 6)], mao: (i % 2) as 0 | 1 });
      while (!m.terminada) m.aplicar(botPeao(m, rnd));
    }
  });
});

describe('canto corrido conta como vencido no nível já aceito', () => {
  const nova = () =>
    new Mao({
      cartas: [
        [carta(7, 'copas'), carta(6, 'copas'), carta(4, 'paus')],
        [carta(1, 'espadas'), carta(1, 'paus'), carta(5, 'ouros')],
      ],
      mao: 0,
    });

  it('envido corrido vale envido para quem cantou', () => {
    const m = nova();
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(m.cantosVencidos).toEqual([{ jogador: 0, canto: 'envido', corrido: true }]);
  });

  it('real envido corrido em cima de envido paga só o envido', () => {
    const m = nova();
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'cantar', canto: 'real_envido' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(m.cantosVencidos).toEqual([{ jogador: 1, canto: 'envido', corrido: true }]);
  });

  it('real envido corrido de saída vale envido', () => {
    const m = nova();
    m.aplicar({ tipo: 'cantar', canto: 'real_envido' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(m.cantosVencidos).toEqual([{ jogador: 0, canto: 'envido', corrido: true }]);
  });

  it('truco corrido vale truco; vale quatro corrido vale retruco', () => {
    const m = nova();
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(m.cantosVencidos).toEqual([{ jogador: 0, canto: 'truco', corrido: true }]);

    const n = nova();
    n.aplicar({ tipo: 'cantar', canto: 'truco' });
    n.aplicar({ tipo: 'cantar', canto: 'retruco' });
    n.aplicar({ tipo: 'cantar', canto: 'vale_quatro' });
    n.aplicar({ tipo: 'nao_quero' });
    expect(n.cantosVencidos).toEqual([{ jogador: 0, canto: 'retruco', corrido: true }]);
  });

  it('ir ao baralho com truco aceito conta o truco para quem ficou', () => {
    const m = nova();
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'quero' });
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(m.cantosVencidos).toEqual([{ jogador: 1, canto: 'truco', corrido: true }]);
  });
});
