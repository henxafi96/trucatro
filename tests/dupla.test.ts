import { describe, expect, it } from 'vitest';
import { botDaMesaDupla, criarBotDupla } from '../src/ia/dupla';
import { PERFIS } from '../src/ia/bot';
import {
  type Acao,
  type Assento,
  type Canto,
  type Carta,
  CorridaDupla,
  type LanceDupla,
  MaoDupla,
  MesaDupla,
  type OpcoesMaoDupla,
  aleatorioComSemente,
  aleatorioSalvavel,
  calcularGloria,
  carta,
  criarBaralho,
  embaralhar,
  equipeDe,
  lastro,
} from '../src/regras';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
const QUERO: Acao = { tipo: 'quero' };
const NAO: Acao = { tipo: 'nao_quero' };

const E1 = carta(1, 'espadas');
const P1 = carta(1, 'paus');
// Ninguém tem flor. Envido: lugar 0 = 5; lugar 1 = 29; lugar 2 = 4; lugar 3 = 7.
const CARTAS: OpcoesMaoDupla['cartas'] = [
  [E1, carta(4, 'copas'), carta(5, 'paus')],
  [carta(3, 'ouros'), carta(6, 'ouros'), carta(10, 'espadas')],
  [carta(3, 'copas'), carta(4, 'ouros'), carta(3, 'espadas')],
  [carta(2, 'copas'), carta(7, 'paus'), carta(12, 'espadas')],
];
const nova = (extra: Partial<OpcoesMaoDupla> = {}) => new MaoDupla({ cartas: CARTAS, mao: 0, ...extra });
const fazer = (m: MaoDupla, ...l: [Assento, Acao][]) => l.forEach(([a, x]) => m.aplicar(a, x));

describe('mão em dupla: vazas', () => {
  it('joga na ordem da roda e a carta mais forte leva a vaza para a dupla', () => {
    const m = nova();
    fazer(m, [0, jogar(carta(4, 'copas'))], [1, jogar(carta(6, 'ouros'))], [2, jogar(carta(3, 'copas'))], [3, jogar(carta(2, 'copas'))]);
    expect(m.vazas[0]!.vencedor).toBe(0);
    expect(m.vazas[0]!.ganhou).toBe(2);
    expect(m.decidem).toEqual([2]);
  });
  it('recusa lance do lugar errado', () => {
    const m = nova();
    expect(() => m.aplicar(1, jogar(carta(3, 'ouros')))).toThrow();
    expect(() => m.aplicar(2, cantar('truco'))).toThrow();
  });
  it('empate entre duplas é parda e abre de novo quem abriu', () => {
    const m = nova();
    fazer(m, [0, jogar(carta(4, 'copas'))], [1, jogar(carta(3, 'ouros'))], [2, jogar(carta(3, 'copas'))], [3, jogar(carta(2, 'copas'))]);
    expect(m.vazas[0]!.vencedor).toBeNull();
    expect(m.vazas[0]!.parda).toBe(true);
    expect(m.decidem).toEqual([0]);
  });
  it('empate entre parceiros não é parda: abre quem jogou primeiro a maior', () => {
    const m = nova({
      cartas: [[carta(3, 'copas'), carta(4, 'copas'), carta(5, 'paus')], CARTAS[1], [carta(3, 'espadas'), carta(4, 'ouros'), carta(6, 'copas')], CARTAS[3]],
    });
    fazer(m, [0, jogar(carta(3, 'copas'))], [1, jogar(carta(6, 'ouros'))], [2, jogar(carta(3, 'espadas'))], [3, jogar(carta(2, 'copas'))]);
    expect(m.vazas[0]!.vencedor).toBe(0);
    expect(m.decidem).toEqual([0]);
  });
  it('cada jogador compara com os próprios amuletos', () => {
    // Para o lugar 2, os 4 vencem tudo; para o lugar 0, a ordem é a de sempre.
    const m = nova({ comparar: [undefined, (a) => (a.numero === 4 ? 1 : -1)] });
    fazer(m, [0, jogar(carta(4, 'copas'))], [1, jogar(carta(3, 'ouros'))], [2, jogar(carta(4, 'ouros'))], [3, jogar(carta(2, 'copas'))]);
    expect(m.vazas[0]!.ganhou).toBe(2);
  });
  it('Pala Invisível: um adversário abre toda vaza', () => {
    const m = nova({ adversarioPrimeiro: true });
    expect(m.decidem).toEqual([1]);
  });
  it('Pito do Saci salva a vaza da dupla com a menor carta que vence', () => {
    const m = nova({ saci: [0] });
    fazer(m, [0, jogar(carta(4, 'copas'))], [1, jogar(carta(3, 'ouros'))], [2, jogar(carta(4, 'ouros'))], [3, jogar(carta(2, 'copas'))]);
    expect(m.vazas[0]!.cartas[0]).toEqual(E1);
    expect(m.vazas[0]!.vencedor).toBe(0);
    expect(m.cartasNaMao(0)).toContainEqual(carta(4, 'copas'));
  });
});

describe('mão em dupla: cantos', () => {
  it('qualquer um da outra dupla responde, e o parceiro de quem cantou não', () => {
    const m = nova();
    m.aplicar(0, cantar('truco'));
    expect([...m.decidem].sort()).toEqual([1, 3]);
    expect(() => m.aplicar(2, QUERO)).toThrow();
    m.aplicar(3, QUERO);
    expect(m.nivelTruco).toBe(2);
    expect(m.decidem).toEqual([0]);
    // Quem aceitou pode subir, seja qual for dos dois.
    m.aplicar(0, jogar(E1));
    expect(m.ehValida(1, cantar('retruco'))).toBe(true);
  });
  it('envido vale o maior da dupla', () => {
    const m = nova();
    fazer(m, [0, cantar('envido')], [1, QUERO]);
    expect(m.pontos).toEqual([0, 2]);
    expect(m.melhorDaEquipe(1, 'envido')).toEqual({ assento: 1, pontos: 29 });
  });
  it('empate no envido fica com quem está mais perto do mão', () => {
    const iguais: OpcoesMaoDupla['cartas'] = [
      [carta(7, 'paus'), carta(6, 'paus'), E1],
      [carta(7, 'copas'), carta(6, 'copas'), carta(4, 'ouros')],
      [carta(4, 'copas'), carta(5, 'ouros'), carta(12, 'paus')],
      [carta(4, 'paus'), carta(5, 'copas'), carta(12, 'ouros')],
    ];
    for (const [mao, vence] of [[0, 0], [1, 1], [2, 0], [3, 0]] as const) {
      const m = nova({ cartas: iguais, mao });
      fazer(m, [mao, cantar('envido')], [((mao + 1) % 4) as Assento, QUERO]);
      expect(m.pontos[vence]).toBe(2);
    }
  });
  it('envido está primeiro: responde ao truco com envido e o truco volta', () => {
    const m = nova();
    fazer(m, [0, cantar('truco')], [3, cantar('envido')], [2, NAO]);
    expect(m.pontos).toEqual([0, 1]);
    expect(m.pendente?.tipo).toBe('truco');
    expect([...m.decidem].sort()).toEqual([1, 3]);
  });
  it('quem já jogou não canta envido, mas o parceiro que não jogou canta', () => {
    const m = nova();
    m.aplicar(0, jogar(E1));
    m.aplicar(1, cantar('truco'));
    expect(m.ehValida(0, cantar('envido'))).toBe(false);
    expect(m.ehValida(2, cantar('envido'))).toBe(true);
  });
  it('flor contra flor: vale a maior das duas duplas', () => {
    const flores: OpcoesMaoDupla['cartas'] = [
      [carta(7, 'ouros'), carta(6, 'ouros'), carta(5, 'ouros')],
      [carta(4, 'copas'), carta(5, 'copas'), carta(1, 'copas')],
      CARTAS[2].filter((c) => c.naipe !== 'copas' && c.naipe !== 'ouros').concat(carta(4, 'paus'), carta(12, 'copas')),
      CARTAS[3],
    ];
    const m = nova({ cartas: flores });
    fazer(m, [0, cantar('flor')]);
    // Só quem tem flor responde: o parceiro dele não pode querer nem subir.
    expect(m.decidem).toEqual([1]);
    m.aplicar(1, QUERO);
    expect(m.pontos).toEqual([6, 0]);
    expect(m.vista(2).pontosFlorDe(0)).toBe(0);
  });
  describe('flor vem primeiro', () => {
    const FLOR2: OpcoesMaoDupla['cartas'] = [CARTAS[0], CARTAS[1], [carta(7, 'copas'), carta(5, 'copas'), carta(1, 'copas')], CARTAS[3]];
    it('o parceiro de quem tem flor não canta envido, mas canta truco', () => {
      const m = nova({ cartas: FLOR2 });
      expect(m.parceiroTemFlorACantar(0)).toBe(true);
      expect(m.ehValida(0, cantar('envido'))).toBe(false);
      expect(m.ehValida(0, cantar('truco'))).toBe(true);
    });
    it('responde quem tem flor, e não o parceiro', () => {
      const m = nova({ cartas: FLOR2, mao: 1 });
      m.aplicar(1, cantar('envido'));
      expect(m.decidem).toEqual([2]);
      m.aplicar(2, cantar('flor'));
      expect(m.pontos).toEqual([3, 0]);
      expect(m.pendente).toBeNull();
    });
    it('vale mesmo depois do truco aceito, até ele jogar a primeira carta', () => {
      const m = nova({ cartas: FLOR2 });
      fazer(m, [0, cantar('truco')], [1, QUERO], [0, jogar(E1)], [1, jogar(carta(6, 'ouros'))]);
      expect(m.ehValida(2, cantar('envido'))).toBe(false);
      m.aplicar(2, cantar('flor'));
      expect(m.pontos).toEqual([3, 0]);
      expect(m.decidem).toEqual([2]);
      m.aplicar(2, jogar(carta(5, 'copas')));
      expect(m.parceiroTemFlorACantar(0)).toBe(false);
    });
  });
  it('ir ao baralho entrega a mão da dupla', () => {
    const m = nova();
    m.aplicar(0, { tipo: 'ir_ao_baralho' });
    expect(m.vencedor).toBe(1);
    expect(m.pontos).toEqual([0, 1]);
  });
});

describe('Glória em dupla', () => {
  it('a vaza da dupla pontua a carta de cada um para cada um', () => {
    const m = nova();
    fazer(m, [0, jogar(E1)], [1, jogar(carta(6, 'ouros'))], [2, jogar(carta(4, 'ouros'))], [3, jogar(carta(7, 'paus'))]);
    fazer(m, [0, jogar(carta(4, 'copas'))], [1, jogar(carta(10, 'espadas'))], [2, jogar(carta(3, 'copas'))], [3, jogar(carta(2, 'copas'))]);
    expect(m.vencedor).toBe(0);
    expect(calcularGloria(m.vista(0), 0).lastro).toBe(lastro(E1) + lastro(carta(4, 'copas')));
    expect(calcularGloria(m.vista(2), 0).lastro).toBe(lastro(carta(4, 'ouros')) + lastro(carta(3, 'copas')));
  });
});

const todas = (m: MaoDupla) => m.cartasIniciais.flat().map((c) => `${c.numero}${c.naipe}`);

describe('mesa em dupla', () => {
  const opcoes = (extra = {}) => ({ metaGloria: 1e9, alvoAdversario: 12, ...extra });
  it('nunca repete carta na mesa, nem depois dos mates', () => {
    const rnd = aleatorioComSemente(5);
    const mesa = new MesaDupla({ jogadores: [opcoes({ mates: 99 }), opcoes({ mates: 99 })], aleatorio: rnd });
    for (let i = 0; i < 300 && !mesa.resultado; i++) {
      const m = mesa.novaMao();
      for (const l of mesa.lugares) {
        for (let k = 0; k < 2 && l.podeTrocar(); k++) l.trocarCartas(l.maoAtual!.cartasNaMao(0).slice(0, 2));
      }
      expect(new Set(todas(m)).size).toBe(12);
      m.aplicar(m.decidem[0]!, { tipo: 'ir_ao_baralho' });
      mesa.encerrarMao();
    }
  });
  it('cartas repetidas de um baralho não somem porque o parceiro tem uma igual', () => {
    const quinze = Array.from({ length: 15 }, () => carta(1, 'espadas'));
    const mesa = new MesaDupla({ jogadores: [opcoes({ baralhoJogador: quinze }), opcoes({ baralhoJogador: quinze })], aleatorio: aleatorioComSemente(1) });
    const m = mesa.novaMao();
    expect([...m.cartasIniciais[0], ...m.cartasIniciais[2]].every((c) => c.numero === 1)).toBe(true);
    expect([...m.cartasIniciais[1], ...m.cartasIniciais[3]].some((c) => c.numero === 1 && c.naipe === 'espadas')).toBe(false);
  });
  it('soma a Glória dos dois na mesma meta', () => {
    const mesa = new MesaDupla({ jogadores: [opcoes(), opcoes()], aleatorio: aleatorioComSemente(2) });
    const m = mesa.novaMao(CARTAS.map((c) => [...c]) as [Carta[], Carta[], Carta[], Carta[]]);
    fazer(m, [0, cantar('truco')], [1, NAO]);
    const [a, b] = mesa.encerrarMao();
    expect(mesa.gloria).toBe(a.gloria + b.gloria);
    expect(mesa.lugares[1].gloria).toBe(mesa.gloria);
  });
});

/** Joga a corrida com bots nos quatro lugares e devolve os lances. */
function jogarMesa(c: CorridaDupla, rnd: () => number, aoLance: (l: LanceDupla) => void = () => {}) {
  const fazerLance = (l: LanceDupla) => {
    c.lance(l);
    aoLance(l);
  };
  fazerLance({ tipo: 'sentar' });
  const eles = botDaMesaDupla(c.corridas[0].tipoMesa, c.corridas[0].chefeAtual);
  const nos = criarBotDupla({ ...PERFIS.capataz, leitura: 3 });
  const mesa = c.mesa!;
  while (!mesa.resultado) {
    fazerLance({ tipo: 'dar' });
    const m = mesa.maoAtual!;
    for (const [i, lugar] of ([0, 2] as const).entries()) {
      if (mesa.lugares[i]!.podeTrocar()) fazerLance({ tipo: 'mate', lugar, cartas: [0, 2] });
    }
    while (!m.terminada) {
      const lugar = m.decidem[Math.floor(rnd() * m.decidem.length)]!;
      const acao = (equipeDe(lugar) === 0 ? nos : eles)(m, lugar, rnd);
      fazerLance(
        acao.tipo === 'jogar'
          ? { tipo: 'jogar', lugar, k: m.cartasNaMao(lugar).indexOf(acao.carta) }
          : { tipo: 'falar', lugar, acao },
      );
    }
    fazerLance({ tipo: 'encerrar' });
  }
  fazerLance({ tipo: 'concluir' });
}

describe('corrida em dupla', () => {
  it('os dois aparelhos ficam iguais trocando só os lances e as compras', () => {
    for (let semente = 1; semente <= 6; semente++) {
      const a = new CorridaDupla(semente, ['florido', 'miudo']);
      const b = CorridaDupla.deDados(JSON.parse(JSON.stringify(a.paraDados())));
      const rnd = aleatorioComSemente(semente);
      for (let n = 0; n < 6 && !a.fim; n++) {
        for (const c of a.corridas) c.amuletos.push({ id: 'pito_do_saci' });
        b.receberCorrida(0, a.dadosDe(0));
        b.receberCorrida(2, a.dadosDe(2));
        jogarMesa(a, rnd, (l) => {
          b.lance(JSON.parse(JSON.stringify(l)));
          expect(b.mesa?.gloria).toBe(a.mesa?.gloria);
          expect(b.mesa?.maoAtual?.cartasIniciais).toEqual(a.mesa?.maoAtual?.cartasIniciais);
        });
        expect(b.paraDados()).toEqual(a.paraDados());
        if (a.fim) break;
        for (const lugar of [0, 2] as const) {
          const c = a.corridaDe(lugar);
          c.irAoBolicho();
          c.oferta.forEach((_, i) => c.podeComprar(i) && !c.malaAberta && c.comprar(i));
          c.seguir();
        }
      }
    }
  });
  it('continua do meio da mão depois de salvar', () => {
    const a = new CorridaDupla(9);
    a.lance({ tipo: 'sentar' });
    a.lance({ tipo: 'dar' });
    a.lance({ tipo: 'jogar', lugar: 0, k: 1 });
    const b = CorridaDupla.deDados(JSON.parse(JSON.stringify(a.paraDados())));
    expect(b.mesa!.maoAtual!.eventos).toEqual(a.mesa!.maoAtual!.eventos);
    expect(b.mesa!.maoAtual!.cartasIniciais).toEqual(a.mesa!.maoAtual!.cartasIniciais);
  });
  it('os dois enfrentam os mesmos chefes e têm lojas diferentes', () => {
    const c = new CorridaDupla(3);
    expect(c.corridas[0].chefes).toEqual(c.corridas[1].chefes);
    jogarMesa(c, aleatorioComSemente(1));
    if (c.fim) return;
    c.corridas.forEach((x) => x.irAoBolicho());
    expect(c.corridas[0].oferta).not.toEqual(c.corridas[1].oferta);
  });
  it('mate e causo só no lugar de um dos jogadores', () => {
    const c = new CorridaDupla(3);
    c.lance({ tipo: 'sentar' });
    c.lance({ tipo: 'dar' });
    for (const lugar of [1, 3] as unknown as 0[]) {
      expect(() => c.lance({ tipo: 'mate', lugar, cartas: [0] })).toThrow();
      expect(() => c.lance({ tipo: 'causo', lugar, i: 0, cartas: [] })).toThrow();
      expect(() => c.lance({ tipo: 'descartar', lugar, i: 0 })).toThrow();
    }
    expect(c.quantosLances).toBe(2);
  });
  it('descartar um causo é um lance: só mexe em quem descartou e volta ao reabrir', () => {
    const c = new CorridaDupla(3);
    for (const x of c.corridas) x.causos = ['ferreiro', 'romaria'];
    c.lance({ tipo: 'sentar' });
    c.lance({ tipo: 'dar' });
    expect(c.lance({ tipo: 'descartar', lugar: 2, i: 0 }).texto).toBe('Descartou: Causo do Ferreiro.');
    const volta = CorridaDupla.deDados(JSON.parse(JSON.stringify(c.paraDados())));
    for (const d of [c, volta]) {
      expect(d.corridas[0].causos).toEqual(['ferreiro', 'romaria']);
      expect(d.corridas[1].causos).toEqual(['romaria']);
    }
  });
  it('não senta enquanto um ainda está no Bolicho', () => {
    const c = new CorridaDupla(3);
    c.corridas[1].fase = 'bolicho';
    expect(() => c.lance({ tipo: 'sentar' })).toThrow();
  });
});

it('o sorteio salvável continua de onde parou', () => {
  const a = aleatorioSalvavel(7);
  const igual = aleatorioComSemente(7);
  for (let i = 0; i < 5; i++) expect(a()).toBe(igual());
  const b = aleatorioSalvavel(a.estado);
  expect(b()).toBe(a());
});

it('bots só fazem lances válidos em mãos ao acaso', () => {
  const rnd = aleatorioComSemente(11);
  const bot = criarBotDupla({ ...PERFIS.patrao, leitura: 3 });
  for (let i = 0; i < 60; i++) {
    const b = embaralhar(criarBaralho(), rnd);
    const m = nova({ cartas: [b.slice(0, 3), b.slice(3, 6), b.slice(6, 9), b.slice(9, 12)], mao: (i % 4) as Assento });
    while (!m.terminada) {
      const a = m.decidem[0]!;
      m.aplicar(a, bot(m, a, rnd));
    }
    expect(m.pontos[0] + m.pontos[1]).toBeGreaterThan(0);
  }
});
