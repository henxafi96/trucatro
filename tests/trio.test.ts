import { describe, expect, it } from 'vitest';
import { PERFIS, botDaMesa, criarBot } from '../src/ia/bot';
import { botDaMesaDupla, criarBotDupla } from '../src/ia/dupla';
import {
  type Acao,
  type Assento,
  type Carta,
  Corrida,
  CorridaDupla,
  FALTA_NA_TESTA,
  type IdChefe,
  type LanceDupla,
  Mao,
  MaoDupla,
  MesaDupla,
  type OpcoesMesa,
  Testa,
  aleatorioComSemente,
  carta,
  equipeDe,
  testaDe,
} from '../src/regras';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const TRUCO: Acao = { tipo: 'cantar', canto: 'truco' };
const QUERO: Acao = { tipo: 'quero' };
const NAO: Acao = { tipo: 'nao_quero' };

// Ninguém tem flor. O lugar 4 tem o espadão.
const CARTAS = [
  [carta(4, 'copas'), carta(5, 'paus'), carta(6, 'ouros')],
  [carta(3, 'ouros'), carta(6, 'copas'), carta(10, 'espadas')],
  [carta(4, 'ouros'), carta(5, 'espadas'), carta(3, 'copas')],
  [carta(2, 'copas'), carta(7, 'paus'), carta(12, 'espadas')],
  [carta(1, 'espadas'), carta(4, 'paus'), carta(5, 'copas')],
  [carta(2, 'ouros'), carta(11, 'paus'), carta(6, 'espadas')],
] as const satisfies readonly (readonly Carta[])[];
const copiaDasCartas = () => CARTAS.map((c) => [...c]);
const opcoes = (extra: Partial<OpcoesMesa> = {}): OpcoesMesa => ({ metaGloria: 1e9, ...extra });
const mesaDeTrio = (extra: Partial<OpcoesMesa>[] = [{}, {}, {}], semente = 1) =>
  new MesaDupla({ jogadores: extra.map((e) => opcoes(e)) as [OpcoesMesa, OpcoesMesa, OpcoesMesa], aleatorio: aleatorioComSemente(semente) });

describe('mão de seis', () => {
  it('joga na ordem da roda e a mais forte das seis leva a vaza', () => {
    const m = new MaoDupla({ cartas: CARTAS, mao: 0 });
    for (const a of m.assentos) {
      expect(m.decidem).toEqual([a]);
      m.aplicar(a, jogar(CARTAS[a][0]));
    }
    expect(m.vazas[0]!.vencedor).toBe(0);
    expect(m.vazas[0]!.ganhou).toBe(4);
    expect(m.decidem).toEqual([4]);
  });
  it('qualquer um dos três responde ao canto do outro lado', () => {
    const m = new MaoDupla({ cartas: CARTAS, mao: 0 });
    m.aplicar(0, TRUCO);
    expect(m.decidem).toEqual([1, 3, 5]);
    m.aplicar(5, QUERO);
    expect(m.nivelTruco).toBe(2);
    expect(m.decidem).toEqual([0]);
  });
  it('quem tem flor fala antes dos dois parceiros', () => {
    const cartas = [...CARTAS.slice(0, 5), [carta(2, 'ouros'), carta(5, 'ouros'), carta(7, 'ouros')]] as unknown as typeof CARTAS;
    const m = new MaoDupla({ cartas, mao: 0 });
    m.aplicar(0, TRUCO);
    expect(m.decidem).toEqual([5]);
  });
  it('o envido vale o maior dos três', () => {
    const m = new MaoDupla({ cartas: CARTAS, mao: 0 });
    const maior = Math.max(...[1, 3, 5].map((a) => m.pontosEnvidoDe(a as Assento)));
    expect(m.melhorDaEquipe(1, 'envido').pontos).toBe(maior);
  });
});

describe('testa', () => {
  it('cada um joga contra quem está na frente, sem esperar os outros', () => {
    expect(([0, 2, 4] as const).map(testaDe)).toEqual([3, 5, 1]);
    const t = mesaDeTrio().novaTesta(copiaDasCartas());
    // O lugar 0 é mão: nos duelos, é mão quem vem antes na roda (0, 1 e 2).
    expect(t.decidem).toEqual([0, 2, 1]);
    t.aplicar(2, jogar(CARTAS[2][0]));
    t.aplicar(5, jogar(CARTAS[5][0]));
    expect(t.dueloDe(2).vazas[0]!.vencedor).toBe(1);
    expect(t.dueloDe(5)).toBe(t.dueloDe(2));
    expect(t.dueloDe(0).eventos).toEqual([]);
    expect(() => t.aplicar(3, jogar(CARTAS[3][0]))).toThrow();
  });
  it('correr num duelo não acaba os outros', () => {
    const t = mesaDeTrio().novaTesta(copiaDasCartas());
    t.aplicar(0, TRUCO);
    t.aplicar(3, NAO);
    expect(t.dueloDe(0).terminada).toBe(true);
    expect(t.terminada).toBe(false);
    expect(t.decidem).toEqual([2, 1]);
  });
  it('a falta envido e a contraflor e o resto valem 6', () => {
    const t = mesaDeTrio().novaTesta(copiaDasCartas());
    t.aplicar(0, { tipo: 'cantar', canto: 'falta_envido' });
    t.aplicar(3, QUERO);
    expect(t.pontos[0] + t.pontos[1]).toBe(FALTA_NA_TESTA);

    const comFlor = copiaDasCartas();
    comFlor[0] = [carta(4, 'copas'), carta(5, 'copas'), carta(6, 'copas')];
    comFlor[3] = [carta(2, 'ouros'), carta(4, 'ouros'), carta(5, 'ouros')];
    comFlor[1] = [carta(3, 'ouros'), carta(7, 'copas'), carta(10, 'espadas')];
    const f = mesaDeTrio().novaTesta(comFlor);
    f.aplicar(0, { tipo: 'cantar', canto: 'flor' });
    f.aplicar(3, { tipo: 'cantar', canto: 'contraflor_resto' });
    f.aplicar(0, QUERO);
    expect(f.pontos[0] + f.pontos[1]).toBe(FALTA_NA_TESTA);
  });
  it('os tentos dos três duelos somam, e fechar a mesa corta o que falta', () => {
    const mesa = mesaDeTrio([{ alvoAdversario: 2 }, {}, {}]);
    const t = mesa.novaTesta(copiaDasCartas());
    t.aplicar(0, { tipo: 'ir_ao_baralho' });
    expect(mesa.tentosAdversarioAoVivo).toBe(1);
    expect(t.terminada).toBe(false);
    t.aplicar(2, { tipo: 'ir_ao_baralho' });
    expect(t.terminada).toBe(true);
    expect(t.dueloDe(4).motivoFim).toBe('alvo');
    mesa.encerrarMao();
    expect(mesa.resultado).toBe('derrota');
  });
  it('o amuleto que tira tentos vale só no duelo do dono', () => {
    const mesa = mesaDeTrio([{ tentosAdversarioDaMao: () => 0 }, {}, {}]);
    const t = mesa.novaTesta(copiaDasCartas());
    t.aplicar(0, { tipo: 'ir_ao_baralho' });
    expect(mesa.tentosAdversarioAoVivo).toBe(0);
    t.aplicar(2, { tipo: 'ir_ao_baralho' });
    expect(mesa.tentosAdversarioAoVivo).toBe(1);
  });
});

describe('mesa de trio', () => {
  const entregar = (mesa: MesaDupla) => {
    const m = (mesa.maoAtual ?? mesa.testaAtual)!;
    // Cada um corre do próprio jogo: 1 tento por mão de seis, até 3 por testa.
    while (!m.terminada) m.aplicar(m.decidem[0]!, { tipo: 'ir_ao_baralho' });
    mesa.encerrarMao();
  };
  it('alterna testa e mão de seis, e a testa para na metade do placar', () => {
    const mesa = mesaDeTrio();
    const ordem: string[] = [];
    while (!mesa.resultado && ordem.length < 60) {
      const metade = mesa.tentosAdversario >= 6;
      mesa.dar();
      const testa = !!mesa.testaAtual;
      if (metade) expect(testa).toBe(false);
      ordem.push(testa ? 'testa' : 'seis');
      entregar(mesa);
    }
    expect(ordem.slice(0, 3)).toEqual(['testa', 'seis', 'testa']);
    expect(mesa.resultado).toBe('derrota');
  });
  it('ninguém recebe uma carta que está com outro', () => {
    for (let s = 1; s <= 30; s++) {
      const mesa = mesaDeTrio([{}, {}, {}], s);
      for (let i = 0; i < 2; i++) {
        mesa.dar();
        const todas = [...mesa.cartasIniciais].flat().map((c) => `${c.numero}${c.naipe}`);
        expect(new Set(todas).size).toBe(18);
        entregar(mesa);
      }
    }
  });
  it('na dupla nunca há testa', () => {
    const mesa = new MesaDupla({ jogadores: [opcoes(), opcoes()], aleatorio: aleatorioComSemente(1) });
    mesa.dar();
    expect(mesa.testaAtual).toBeNull();
    expect(() => mesa.novaTesta()).toThrow();
  });
});

/** Joga uma mesa inteira com bots nos seis lugares. */
function jogarMesa(c: CorridaDupla, rnd: () => number, aoLance: (l: LanceDupla) => void) {
  const fazer = (l: LanceDupla) => {
    c.lance(l);
    aoLance(l);
  };
  fazer({ tipo: 'sentar' });
  const { tipoMesa, chefeAtual } = c.corridas[0];
  const perfil = { ...PERFIS.capataz, leitura: 3 };
  const [nos, eles] = [criarBotDupla(perfil), botDaMesaDupla(tipoMesa, chefeAtual)];
  const [euNaTesta, eleNaTesta] = [criarBot(perfil), botDaMesa(tipoMesa, chefeAtual)];
  const mesa = c.mesa!;
  while (!mesa.resultado) {
    fazer({ tipo: 'dar' });
    for (const [i, lugar] of c.lugares.entries()) if (mesa.lugares[i]!.podeTrocar()) fazer({ tipo: 'mate', lugar, cartas: [0, 2] });
    const m = (mesa.maoAtual ?? mesa.testaAtual)!;
    while (!m.terminada) {
      const lugar = m.decidem[Math.floor(rnd() * m.decidem.length)]!;
      const nosso = equipeDe(lugar) === 0;
      const acao = m instanceof Testa ? (nosso ? euNaTesta : eleNaTesta)(m.dueloDe(lugar), rnd) : (nosso ? nos : eles)(m, lugar, rnd);
      fazer(acao.tipo === 'jogar' ? { tipo: 'jogar', lugar, k: mesa.cartasNaMao(lugar).indexOf(acao.carta) } : { tipo: 'falar', lugar, acao });
    }
    fazer({ tipo: 'encerrar' });
  }
  fazer({ tipo: 'concluir' });
}

describe('corrida em trio', () => {
  it('a meta é o triplo e os três enfrentam os mesmos chefes', () => {
    const c = new CorridaDupla(3, ['normal', 'florido', 'miudo']);
    expect(c.corridas.map((x) => x.chefes)).toEqual([c.corridas[0].chefes, c.corridas[0].chefes, c.corridas[0].chefes]);
    c.lance({ tipo: 'sentar' });
    const dupla = new CorridaDupla(3);
    dupla.lance({ tipo: 'sentar' });
    expect(c.mesa!.metaGloria * 2).toBe(dupla.mesa!.metaGloria * 3);
  });
  it('os três aparelhos ficam iguais trocando só os lances, e voltam do meio da testa', () => {
    let testas = 0;
    for (let semente = 1; semente <= 5; semente++) {
      const a = new CorridaDupla(semente, ['normal', 'florido', 'miudo']);
      const copia = () => CorridaDupla.deDados(JSON.parse(JSON.stringify(a.paraDados())));
      const outros = [copia(), copia()];
      const rnd = aleatorioComSemente(semente);
      for (let n = 0; n < 5 && !a.fim; n++) {
        for (const o of outros) for (const l of a.lugares) o.receberCorrida(l, a.dadosDe(l));
        jogarMesa(a, rnd, (l) => {
          for (const o of outros) o.lance(JSON.parse(JSON.stringify(l)));
          if (l.tipo === 'jogar' && a.mesa?.testaAtual && a.quantosLances % 5 === 0) {
            testas++;
            const volta = copia();
            expect(volta.mesa!.testaAtual!.eventos).toEqual(a.mesa.testaAtual.eventos);
            expect(volta.mesa!.cartasIniciais).toEqual(a.mesa.cartasIniciais);
          }
        });
        for (const o of outros) expect(o.paraDados()).toEqual(a.paraDados());
        if (a.fim) break;
        for (const c of a.corridas) {
          c.irAoBolicho();
          c.oferta.forEach((_, i) => c.podeComprar(i) && !c.malaAberta && c.comprar(i));
          c.seguir();
        }
      }
    }
    expect(testas).toBeGreaterThan(5);
  });
  it('na testa cada jogador vê uma mão de 1 contra 1', () => {
    const c = new CorridaDupla(2, ['normal', 'normal', 'normal']);
    c.lance({ tipo: 'sentar' });
    c.lance({ tipo: 'dar' });
    expect(c.mesa!.lugares.every((l) => l.maoAtual instanceof Mao)).toBe(true);
    expect(() => c.lance({ tipo: 'mate', lugar: 1 as unknown as 0, cartas: [0] })).toThrow();
    c.lance({ tipo: 'mate', lugar: 4, cartas: [0] });
    expect(c.mesa!.lugares.map((l) => l.mates)).toEqual([3, 3, 2]);
  });
});

describe('chefes no trio', () => {
  const daCorrida = (chefe: IdChefe) => {
    const c = new Corrida(aleatorioComSemente(3));
    c.pessoas = 3;
    c.pago = 8;
    c.mesaIndice = 2;
    c.chefes[7] = chefe;
    return c.opcoesDaMesa();
  };
  const ateOFimDaTesta = (t: Testa, ordem: number[]) => {
    for (const i of ordem) {
      const d = t.duelos[i]!;
      const lugar = (i * 2) as 0 | 2 | 4;
      while (!d.terminada) {
        const a = d.quemDecide === 0 ? lugar : testaDe(lugar);
        t.aplicar(a, jogar(d.cartasNaMao(d.quemDecide)[0]!));
      }
    }
  };

  it('Porca: os leitões dos três duelos caem numa conta só, seja qual for a ordem em que acabam', () => {
    for (const ordem of [[0, 1, 2], [2, 0, 1], [1, 2, 0]]) {
      const o = daCorrida('porca_dos_sete_leitoes');
      const mesa = mesaDeTrio([o, o, o].map((x) => ({ ...x, metaGloria: 1e9 })));
      const t = mesa.novaTesta(copiaDasCartas());
      ateOFimDaTesta(t, ordem);
      const perdidas = t.duelos.reduce((s, d) => s + d.vazas.filter((v) => v.vencedor === 1).length, 0);
      expect(perdidas).toBeGreaterThanOrEqual(3);
      const daPorca = Math.floor((4 + perdidas) / 7) * 2;
      const dosDuelos = t.pontos[1];
      // Os três veem a mesma conta.
      expect(mesa.lugares.map((l) => l.maosDoChefe.length)).toEqual([3, 3, 3]);
      mesa.encerrarMao();
      expect(mesa.tentosAdversario).toBe(dosDuelos + daPorca);
      expect(mesa.lugares.map((l) => l.tentosAdversario)).toEqual(Array(3).fill(mesa.tentosAdversario));
    }
  });

  it('Fantasma: a primeira carta dos três adversários vem virada', () => {
    const m = new MaoDupla({ cartas: CARTAS, mao: 1, primeiraVirada: true });
    const viradas: Carta[] = [];
    for (const a of [1, 2, 3, 4, 5] as const) {
      if (a % 2 === 1) viradas.push(CARTAS[a][0]);
      m.aplicar(a, jogar(CARTAS[a][0]));
      expect(m.viradasPara(0)).toEqual(viradas);
    }
  });
});
