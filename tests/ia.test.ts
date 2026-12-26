import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type Canto,
  type Carta,
  ASSOMBRACOES,
  Corrida,
  Mao,
  PATROES,
  TIPOS_MESA,
  aleatorioComSemente,
  carta,
  compararCartas,
  pontosEnvido,
  temFlor,
} from '../src/regras';
import { CHARLATAO, PERFIS, type PerfilBot, botDaMesa, criarBot } from '../src/ia/bot';
import {
  chanceNoEnvido,
  chanceNoTruco,
  forcaRelativa,
  imaginarMaos,
  lerSinais,
  resolverMao,
} from '../src/ia/leitura';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });

const ESPADAO = carta(1, 'espadas');
const PAUZAO = carta(1, 'paus');
const SETE_ESPADAS = carta(7, 'espadas');
const SETE_OUROS = carta(7, 'ouros');

/** Perfil sem acaso nenhum: nunca se distrai nem blefa. */
const atento = (p: PerfilBot): PerfilBot => ({ ...p, distracao: 0, blefe: 0, blefeEnvido: 0, malicia: 0 });

describe('Leitura do bot', () => {
  it('joga a mão de cabeça com as cartas à vista', () => {
    // O bot (1) tem as três manilhas maiores: vence de qualquer jeito.
    const m = new Mao({ cartas: [[carta(3, 'copas'), carta(2, 'copas'), carta(12, 'ouros')], [ESPADAO, PAUZAO, SETE_ESPADAS]], mao: 0 });
    expect(resolverMao(m, 1, m.cartasNaMao(0))).toBe(1);
    expect(resolverMao(m, 0, m.cartasNaMao(1))).toBe(0);
  });

  it('vê que uma carta jogada à toa perde a mão', () => {
    // Bot (1) responde a um 3. O 2 não mata e ainda desperdiça a carta que faria a terceira;
    // entregar o 4 e guardar o 7 de ouros e o 2 ganha as duas vazas seguintes.
    const m = new Mao({ cartas: [[carta(3, 'copas'), carta(4, 'paus'), carta(5, 'paus')], [SETE_OUROS, carta(2, 'espadas'), carta(4, 'copas')]], mao: 0 });
    m.aplicar(jogar(carta(3, 'copas')));
    expect(resolverMao(m, 1, m.cartasNaMao(0), SETE_OUROS)).toBe(1);
    expect(resolverMao(m, 1, m.cartasNaMao(0), carta(4, 'copas'))).toBe(1);
    expect(resolverMao(m, 1, m.cartasNaMao(0), carta(2, 'espadas'))).toBe(0);
  });

  it('a força das cartas segue a comparação da mão (lua cheia do Lobisomem)', () => {
    const normal = new Mao({ cartas: [[carta(4, 'copas'), carta(5, 'copas'), carta(6, 'copas')], [ESPADAO, PAUZAO, carta(3, 'ouros')]], mao: 0 });
    expect(forcaRelativa(normal, ESPADAO)).toBeGreaterThan(0.95);
    expect(forcaRelativa(normal, carta(4, 'paus'))).toBeLessThan(0.1);
    const lua = new Mao({
      cartas: [[ESPADAO, PAUZAO, carta(3, 'ouros')], [carta(4, 'copas'), carta(5, 'copas'), carta(6, 'copas')]],
      mao: 0,
      comparar: (a, b) => compararCartas(a, b, (c) => 15 - (compararCartas(c, carta(4, 'paus')) + 1)),
    });
    expect(forcaRelativa(lua, carta(4, 'copas'))).toBeGreaterThan(0.9);
    // Na lua cheia, o bot com 4, 5 e 6 sabe que está com a mão boa.
    const mundos = imaginarMaos(lua, 1, aleatorioComSemente(1), { quantas: 60, desconfianca: 0.5 });
    expect(chanceNoTruco(lua, 1, mundos)).toBeGreaterThan(0.8);
  });

  it('quem cantou flor tem flor em todas as mãos imaginadas', () => {
    const m = new Mao({ cartas: [[carta(1, 'copas'), carta(5, 'copas'), carta(12, 'copas')], [carta(4, 'paus'), carta(5, 'ouros'), carta(6, 'espadas')]], mao: 0 });
    m.aplicar(cantar('flor'));
    expect(lerSinais(m, 1).cantouFlor).toBe(true);
    const mundos = imaginarMaos(m, 1, aleatorioComSemente(3), { quantas: 40, desconfianca: 0.5 });
    expect(mundos.length).toBeGreaterThan(10);
    expect(mundos.every((w) => temFlor(w.iniciaisDele))).toBe(true);
  });

  it('depois do envido, só imagina mãos que batem com quem ganhou', () => {
    // Jogador (0) tem 33 e ganha o envido do bot, que tem 25.
    const m = new Mao({ cartas: [[carta(7, 'copas'), carta(6, 'copas'), carta(4, 'paus')], [carta(5, 'ouros'), carta(10, 'ouros'), carta(4, 'espadas')]], mao: 1 });
    m.aplicar(cantar('envido'));
    m.aplicar({ tipo: 'quero' });
    expect(lerSinais(m, 1).venceuEnvido).toBe(0);
    const mundos = imaginarMaos(m, 1, aleatorioComSemente(4), { quantas: 40, desconfianca: 0.5 });
    expect(mundos.every((w) => pontosEnvido(w.iniciaisDele) >= 25)).toBe(true);
  });

  it('a carta jogada conta: um 7 de copas na mesa deixa o envido do outro mais provável', () => {
    // Bot (1) tem 27 de envido. O jogador abriu com o 7 de copas.
    const m = new Mao({ cartas: [[carta(7, 'copas'), carta(6, 'copas'), carta(4, 'paus')], [carta(5, 'ouros'), carta(2, 'ouros'), carta(4, 'espadas')]], mao: 0 });
    const antes = chanceNoEnvido(m, 1, imaginarMaos(m, 1, aleatorioComSemente(5), { quantas: 400, desconfianca: 0.5 }));
    m.aplicar(jogar(carta(7, 'copas')));
    const depois = chanceNoEnvido(m, 1, imaginarMaos(m, 1, aleatorioComSemente(5), { quantas: 400, desconfianca: 0.5 }));
    expect(depois).toBeLessThan(antes);
  });
});

describe('Decisões do bot', () => {
  it('com flor, canta flor', () => {
    const bot = criarBot(atento(PERFIS.peao));
    const m = new Mao({ cartas: [[carta(4, 'paus'), carta(5, 'ouros'), carta(6, 'espadas')], [carta(1, 'copas'), carta(5, 'copas'), carta(12, 'copas')]], mao: 1 });
    expect(bot(m, aleatorioComSemente(1))).toEqual(cantar('flor'));
  });

  it('mata com a carta mais barata que vence e, se não vence, entrega a menor', () => {
    const bot = criarBot({ ...atento(PERFIS.patrao), truco: 2, retruco: 2, valeQuatro: 2 });
    const m = new Mao({ cartas: [[carta(12, 'copas'), carta(4, 'paus'), carta(5, 'paus')], [ESPADAO, carta(3, 'ouros'), carta(4, 'copas')]], mao: 0 });
    m.aplicar(jogar(carta(12, 'copas')));
    // O rei cai para o 3; o espadão fica guardado.
    expect(bot(m, aleatorioComSemente(2))).toEqual(jogar(carta(3, 'ouros')));

    const m2 = new Mao({ cartas: [[ESPADAO, carta(4, 'paus'), carta(5, 'paus')], [carta(3, 'ouros'), carta(12, 'copas'), carta(4, 'copas')]], mao: 0 });
    m2.aplicar(jogar(ESPADAO));
    expect(bot(m2, aleatorioComSemente(2))).toEqual(jogar(carta(4, 'copas')));
  });

  it('com a mão ganha aceita o truco; com a mão perdida foge', () => {
    const bot = criarBot(atento(PERFIS.patrao));
    const ganha = new Mao({ cartas: [[carta(4, 'paus'), carta(5, 'paus'), carta(6, 'ouros')], [ESPADAO, PAUZAO, carta(12, 'copas')]], mao: 0 });
    ganha.aplicar(cantar('truco'));
    expect(['quero', 'cantar']).toContain(bot(ganha, aleatorioComSemente(3)).tipo);

    const perdida = new Mao({ cartas: [[ESPADAO, PAUZAO, SETE_ESPADAS], [carta(4, 'paus'), carta(5, 'copas'), carta(6, 'ouros')]], mao: 0 });
    perdida.aplicar(cantar('truco'));
    expect(bot(perdida, aleatorioComSemente(3))).toEqual({ tipo: 'nao_quero' });
  });

  it('com as duas maiores manilhas, retruca', () => {
    const bot = criarBot(atento(PERFIS.patrao));
    const m = new Mao({ cartas: [[carta(4, 'paus'), carta(5, 'paus'), carta(6, 'ouros')], [ESPADAO, PAUZAO, SETE_ESPADAS]], mao: 0 });
    m.aplicar(cantar('truco'));
    expect(bot(m, aleatorioComSemente(4))).toEqual(cantar('retruco'));
  });

  it('o Peão nunca canta falta envido; o Patrão vai de falta quando falta pouco para fechar', () => {
    const cartas: [Carta[], Carta[]] = [[carta(4, 'paus'), carta(5, 'ouros'), carta(12, 'espadas')], [carta(7, 'copas'), carta(6, 'copas'), carta(4, 'espadas')]];
    const peao = criarBot(atento(PERFIS.peao));
    const patrao = criarBot(atento(PERFIS.patrao));
    const ctx = { tentosFaltando: 2 };
    expect(peao(new Mao({ cartas, mao: 1 }), aleatorioComSemente(5), ctx)).not.toEqual(cantar('falta_envido'));
    expect(patrao(new Mao({ cartas, mao: 1 }), aleatorioComSemente(5), ctx)).toEqual(cantar('falta_envido'));
    // No começo da mesa, a falta fecharia tudo de uma vez: o Patrão fica no real envido.
    expect(patrao(new Mao({ cartas, mao: 1 }), aleatorioComSemente(5), { tentosFaltando: 12 })).toEqual(cantar('real_envido'));
  });

  it('o Charlatão truca mesmo sem jogo e retruca o seu truco', () => {
    const bot = criarBot(CHARLATAO);
    const m = new Mao({ cartas: [[ESPADAO, PAUZAO, SETE_ESPADAS], [carta(4, 'paus'), carta(4, 'copas'), carta(5, 'ouros')]], mao: 0 });
    m.aplicar(cantar('truco'));
    expect(bot(m, () => 0.99)).toEqual(cantar('retruco'));
  });
  it('com a última carta já na mesa, não corre do retruco tendo um 7 de ouros', () => {
    // Caso do Henrique: Bolicheiro é mão, uma vaza para cada lado, e o 7 de ouros dele já está na mesa.
    for (const ultima of [carta(3, 'espadas'), ESPADAO]) {
      const m = new Mao({ cartas: [[carta(7, 'copas'), carta(11, 'espadas'), ultima], [carta(5, 'ouros'), carta(2, 'ouros'), SETE_OUROS]], mao: 1, naoSobeTruco: 1 });
      m.aplicar(jogar(carta(5, 'ouros')));
      m.aplicar(jogar(carta(7, 'copas')));
      m.aplicar(jogar(carta(11, 'espadas')));
      m.aplicar(cantar('truco'));
      m.aplicar({ tipo: 'quero' });
      m.aplicar(jogar(carta(2, 'ouros')));
      m.aplicar(jogar(SETE_OUROS));
      m.aplicar(cantar('retruco'));
      const mundos = imaginarMaos(m, 1, aleatorioComSemente(1), { quantas: 12, desconfianca: 0.4 });
      expect(chanceNoTruco(m, 1, mundos)).toBeGreaterThan(0.7);
      for (let s = 0; s < 20; s++) expect(botDaMesa('patrao', 'bolicheiro')(m, aleatorioComSemente(s))).toEqual({ tipo: 'quero' });
    }
  });
});

describe('Bots em jogo', () => {
  it('todos os adversários e chefes só escolhem ações válidas e as mesas terminam', () => {
    const rnd = aleatorioComSemente(99);
    const chefes = [null, ...PATROES, ...ASSOMBRACOES];
    for (const chefe of chefes) {
      for (const tipo of chefe ? (['patrao'] as const) : TIPOS_MESA) {
        const c = new Corrida(rnd);
        c.mesaIndice = TIPOS_MESA.indexOf(tipo);
        if (chefe) c.chefes[0] = chefe;
        const mesa = c.iniciarMesa();
        const bot = botDaMesa(tipo, chefe);
        const jogador = botDaMesa('patrao', null);
        let maos = 0;
        while (!mesa.resultado && maos < 60) {
          const m = mesa.novaMao();
          while (!m.terminada) {
            const ctx = { tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo, progressoDoJogador: mesa.gloria / mesa.metaGloria };
            const a = m.quemDecide === 1 ? bot(m, rnd, ctx) : jogador(m, rnd);
            expect(m.ehValida(a)).toBe(true);
            m.aplicar(a);
          }
          mesa.encerrarMao();
          maos++;
        }
        expect(mesa.resultado).not.toBeNull();
      }
    }
  });
});
