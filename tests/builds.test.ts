import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type AmuletoNaCorrida,
  type Carta,
  AMULETOS,
  Corrida,
  Mao,
  aleatorioComSemente,
  aplicarAmuletos,
  calcularGloria,
  carta,
  criarBaralho,
  descerUmDegrau,
  embaralhar,
  mesmaCarta,
} from '../src/regras';
import { botDaMesa } from '../src/ia/bot';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });

/** Joga as cartas na ordem dada para cada jogador até a mão terminar. */
function jogarAte(m: Mao, minhas: Carta[], dele: Carta[]) {
  const filas = [[...minhas], [...dele]];
  while (!m.terminada) m.aplicar(jogar(filas[m.quemDecide]!.shift()!));
}

function pontuar(m: Mao, amuletos: AmuletoNaCorrida[]) {
  return aplicarAmuletos(calcularGloria(m, 0), { mao: m, amuletos, indiceMao: 1, matesRestantes: 0, matesPorMesa: 3 });
}

const C7 = carta(7, 'copas');
const C6 = carta(6, 'copas');
const C5 = carta(5, 'copas');
const P4 = carta(4, 'paus');
const ESPADAO = carta(1, 'espadas');
const PAUZAO = carta(1, 'paus');
const O5 = carta(5, 'ouros');

/** Jogador vence o envido com 33 (7 e 6 de copas) e perde o truco querido para as manilhas. */
function envidoGanhoTrucoPerdido(): Mao {
  const m = new Mao({ cartas: [[C7, C6, P4], [ESPADAO, PAUZAO, O5]], mao: 0 });
  m.aplicar({ tipo: 'cantar', canto: 'envido' });
  m.aplicar({ tipo: 'quero' });
  m.aplicar({ tipo: 'cantar', canto: 'truco' });
  m.aplicar({ tipo: 'quero' });
  jogarAte(m, [P4, C6, C7], [ESPADAO, PAUZAO, O5]);
  return m;
}

/** Jogador tem flor de copas (7, 6 e 5), canta e o adversário não tem flor. */
function florGanha(): Mao {
  const m = new Mao({ cartas: [[C7, C6, C5], [ESPADAO, PAUZAO, O5]], mao: 0 });
  m.aplicar({ tipo: 'cantar', canto: 'flor' });
  jogarAte(m, [C5, C6, C7], [ESPADAO, PAUZAO, O5]);
  return m;
}

describe('Base: envido e flor dão Lastro pelos pontos', () => {
  it('envido querido vencido soma os pontos de envido ao Lastro, mesmo perdendo a mão', () => {
    const g = calcularGloria(envidoGanhoTrucoPerdido(), 0);
    expect(g.lastro).toBe(33);
    expect(g.tentos).toBe(2);
  });

  it('envido corrido também paga: Lastro pelos pontos e Gana do envido', () => {
    const m = new Mao({ cartas: [[C7, C6, P4], [ESPADAO, PAUZAO, O5]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'nao_quero' });
    jogarAte(m, [P4, C6, C7], [ESPADAO, PAUZAO, O5]);
    const g = calcularGloria(m, 0);
    expect(g.lastro).toBe(33);
    expect(g.gana).toBe(2);
    expect(g.conquistas).toEqual(['envido']);
  });

  it('flor vencida soma os pontos da flor (20 + 7 + 6 + 5 = 38)', () => {
    const g = calcularGloria(florGanha(), 0);
    expect(g.lastro).toBe(38);
    expect(g.tentos).toBe(3);
  });
});

describe('Cantador (envido)', () => {
  it('Gaita Ponteada: +3 de Lastro por ponto de envido vencido', () => {
    expect(pontuar(envidoGanhoTrucoPerdido(), [{ id: 'gaita_ponteada' }]).lastro).toBe(33 + 99);
  });

  it('Gaita de Oito Baixos: Gana ×2 com envido de 30 ou mais', () => {
    const base = calcularGloria(envidoGanhoTrucoPerdido(), 0).gana;
    expect(pontuar(envidoGanhoTrucoPerdido(), [{ id: 'gaita_de_oito_baixos' }]).gana).toBe(base * 2);
    // Envido de 29 (5 e 4 de paus) não basta.
    const m = new Mao({ cartas: [[carta(5, 'paus'), P4, carta(12, 'copas')], [ESPADAO, carta(2, 'ouros'), O5]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'quero' });
    jogarAte(m, [P4, carta(5, 'paus'), carta(12, 'copas')], [ESPADAO, carta(2, 'ouros'), O5]);
    expect(pontuar(m, [{ id: 'gaita_de_oito_baixos' }]).efeitos.some((e) => e.amuleto === 'Gaita de Oito Baixos')).toBe(false);
  });

  it('Pelego: depois de vencer o envido, o truco dá no máximo 1 tento ao adversário', () => {
    const m = envidoGanhoTrucoPerdido();
    expect(m.pontos[1]).toBe(2);
    expect(AMULETOS.pelego.tentosAdversario!(m, m.pontos[1], [])).toBe(1);
  });

  it('Causo do Payador desce a carta um degrau e não gasta o causo num 4', () => {
    expect(descerUmDegrau(carta(12, 'copas'))).toEqual(carta(11, 'copas'));
    expect(descerUmDegrau(carta(10, 'copas'))).toEqual(carta(7, 'copas'));
    expect(descerUmDegrau(carta(7, 'espadas'))).toEqual(carta(3, 'espadas'));
    const c = new Corrida(aleatorioComSemente(4));
    c.causos = ['payador'];
    const mesa = c.iniciarMesa();
    const minhas = [P4, carta(11, 'ouros'), carta(2, 'copas')].map((x) => c.baralho.find((y) => mesmaCarta(x, y))!);
    const mao = mesa.novaMao([minhas, [carta(5, 'paus'), carta(6, 'ouros'), carta(7, 'copas')]]);
    expect(c.podeUsarCauso(0, [0])).toBe(false);
    c.usarCauso(0, [1]);
    expect(mao.cartasNaMao(0)[1]).toEqual(carta(10, 'ouros'));
    expect(c.baralho.some((x) => mesmaCarta(x, carta(10, 'ouros')))).toBe(true);
    expect(c.causos).toHaveLength(0);
  });
});

describe('Florido (um naipe)', () => {
  it('Lenço Colorado: Gana ×2 quando vence a flor', () => {
    const base = calcularGloria(florGanha(), 0).gana;
    expect(pontuar(florGanha(), [{ id: 'lenco_colorado' }]).gana).toBe(base * 2);
  });

  it('Rosário de Copas: +8 por carta de copas jogada, vencendo ou não', () => {
    // As manilhas vencem as duas primeiras vazas e a terceira carta de copas nem é jogada.
    const m = florGanha();
    const jogadas = m.vazas.filter((v) => v.cartas[0]).length;
    expect(pontuar(m, [{ id: 'rosario_de_copas' }]).lastro).toBe(38 + 8 * jogadas);
  });

  it('Guaiaca: 1 pila por carta de ouros jogada', () => {
    const m = new Mao({ cartas: [[O5, carta(6, 'ouros'), P4], [ESPADAO, PAUZAO, C5]], mao: 0 });
    jogarAte(m, [O5, carta(6, 'ouros'), P4], [ESPADAO, PAUZAO, C5]);
    expect(AMULETOS.guaiaca.pilaPorMao!(m)).toBe(2);
  });
});

describe('Blefador (truco)', () => {
  it('Cara de Pau: adversário corre do truco, cada carta guardada dá +20 Lastro e +1 Gana', () => {
    const m = new Mao({ cartas: [[P4, carta(5, 'paus'), carta(6, 'ouros')], [ESPADAO, PAUZAO, C5]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    const base = calcularGloria(m, 0);
    const r = pontuar(m, [{ id: 'cara_de_pau' }]);
    expect(r.lastro).toBe(base.lastro + 60);
    expect(r.gana).toBe(base.gana + 3);
  });

  it('Rebenque: o adversário aceita menos os seus trucos', () => {
    const c = new Corrida(aleatorioComSemente(1));
    c.amuletos = [{ id: 'rebenque' }];
    expect(c.adversarioMedroso).toBe(true);
    const aceitou = (medroso: boolean) => {
      const bot = botDaMesa('capataz', null, medroso);
      const rnd = aleatorioComSemente(77);
      let n = 0;
      for (let i = 0; i < 300; i++) {
        const cartas = embaralhar(criarBaralho(), rnd);
        const m = new Mao({ cartas: [cartas.slice(0, 3), cartas.slice(3, 6)], mao: 0, semEnvido: true });
        m.aplicar({ tipo: 'cantar', canto: 'truco' });
        const resposta = bot(m, rnd);
        if (resposta.tipo !== 'nao_quero') n++;
      }
      return n;
    };
    expect(aceitou(true)).toBeLessThan(aceitou(false));
  });
});

describe('Miudeza (4, 5 e 6)', () => {
  it('Taba: 4, 5 e 6 que vencem vaza valem 30 de Lastro e +1 Gana', () => {
    const m = new Mao({ cartas: [[carta(6, 'ouros'), carta(5, 'paus'), ESPADAO], [P4, carta(4, 'copas'), C5]], mao: 0 });
    jogarAte(m, [carta(6, 'ouros'), carta(5, 'paus'), ESPADAO], [P4, carta(4, 'copas'), C5]);
    const base = calcularGloria(m, 0);
    expect(base.lastro).toBe(11);
    expect(pontuar(m, [{ id: 'taba' }]).lastro).toBe(60);
    expect(pontuar(m, [{ id: 'taba' }]).gana).toBe(base.gana + 2);
  });

  it('Chiripá: perder a primeira vaza com 4, 5 ou 6 dá +2 Gana', () => {
    const m = new Mao({ cartas: [[O5, ESPADAO, PAUZAO], [carta(3, 'copas'), P4, C5]], mao: 0 });
    jogarAte(m, [O5, ESPADAO, PAUZAO], [carta(3, 'copas'), P4, C5]);
    const base = calcularGloria(m, 0).gana;
    expect(pontuar(m, [{ id: 'chiripa' }]).gana).toBe(base + 2);
  });
});

describe('Bolicho que puxa para a sua build', () => {
  it('todo amuleto novo tem estilo, e o segundo amuleto costuma combinar com os seus', () => {
    let combina = 0;
    const N = 200;
    for (let s = 1; s <= N; s++) {
      const c = new Corrida(aleatorioComSemente(s));
      c.amuletos = [{ id: 'cuia_do_vo' }];
      c.fase = 'recompensa';
      c.irAoBolicho();
      const amuletos = c.oferta.filter((o) => o.tipo === 'amuleto');
      const segundo = amuletos[1];
      if (segundo?.tipo === 'amuleto' && AMULETOS[segundo.id].estilos?.includes('envido')) combina++;
    }
    // Sem a preferência, 4 dos 29 amuletos livres são de envido (~14%). Com ela, bem mais da metade.
    expect(combina / N).toBeGreaterThan(0.5);
  });
});
