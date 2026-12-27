import { describe, expect, it } from 'vitest';
import { cartaNaMesa, imaginarMaos } from '../src/ia/leitura';
import {
  type Acao,
  type Carta,
  Corrida,
  CorridaDupla,
  type IdAssombracao,
  type LugarNaDupla,
  Mao,
  MaoDupla,
  type Mesa,
  MesaDupla,
  aleatorioComSemente,
  carta,
  mesmaCarta,
} from '../src/regras';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const BARALHO: Acao = { tipo: 'ir_ao_baralho' };

const ESPADAO = carta(1, 'espadas');
const PAUZAO = carta(1, 'paus');
const C4 = carta(4, 'copas');
const FRACAS = [C4, carta(5, 'paus'), carta(6, 'ouros')];
const DELE = [carta(3, 'ouros'), carta(2, 'copas'), carta(6, 'espadas')];

function mesaCom(chefe: IdAssombracao, semente = 1): Mesa {
  const c = new Corrida(aleatorioComSemente(semente));
  c.chefes[0] = chefe;
  c.mesaIndice = 2;
  return c.iniciarMesa();
}

/** Joga a mão até o fim, cada um com as cartas na ordem dada. */
function jogarNaOrdem(m: Mao, minhas: Carta[], dele: Carta[]) {
  const filas = [[...minhas], [...dele]];
  while (!m.terminada) m.aplicar(jogar(filas[m.quemDecide]!.shift()!));
}

describe('Noiva da Serra', () => {
  it('a carta mais forte só sai na última vaza', () => {
    const mesa = mesaCom('noiva_da_serra');
    const m = mesa.novaMao([[PAUZAO, ESPADAO, C4], DELE]);
    expect(mesa.avisoDaMao).toContain('Espadão');
    expect(m.cartaPresa).toBe(ESPADAO);
    expect(m.acoesValidas().some((a) => a.tipo === 'jogar' && a.carta === ESPADAO)).toBe(false);
    expect(() => m.aplicar(jogar(ESPADAO))).toThrow();
    // Perde a primeira e leva a segunda: na terceira, a Noiva desce.
    m.aplicar(jogar(C4));
    m.aplicar(jogar(DELE[0]!));
    m.aplicar(jogar(DELE[2]!));
    m.aplicar(jogar(PAUZAO));
    expect(m.cartaPresa).toBeNull();
    m.aplicar(jogar(ESPADAO));
    m.aplicar(jogar(DELE[1]!));
    expect(m.vencedor).toBe(0);
  });

  it('no mate, a carona passa para a carta que entrou', () => {
    const m = new Mao({ cartas: [[PAUZAO, ESPADAO, C4], DELE], mao: 0, presa: 1 });
    const nova = carta(7, 'copas');
    m.trocarCartas(0, [ESPADAO], [nova]);
    expect(m.cartaPresa).toBe(nova);
    m.trocarCartas(0, [C4], [carta(5, 'copas')]);
    expect(m.cartaPresa).toBe(nova);
  });

  it('com carta repetida, prende só uma das duas', () => {
    const outro = carta(1, 'espadas');
    const m = new Mao({ cartas: [[outro, ESPADAO, C4], DELE], mao: 0, presa: 1 });
    expect(m.ehValida(jogar(ESPADAO))).toBe(false);
    m.aplicar(jogar(outro));
    expect(m.cartasNaMao(0)).toContain(ESPADAO);
  });

  it('o Pito do Saci não solta a carta presa', () => {
    const m = new Mao({ cartas: [[C4, ESPADAO, carta(5, 'paus')], DELE], mao: 0, presa: 1, saci: 0 });
    m.aplicar(jogar(C4));
    m.aplicar(jogar(DELE[0]!));
    expect(m.vazas[0]!.vencedor).toBe(1);
  });
});

describe('Fantasma Tropeiro', () => {
  it('começa com 2 tentos e a primeira carta dele fica virada até você jogar', () => {
    const mesa = mesaCom('fantasma_tropeiro');
    expect(mesa.tentosAdversario).toBe(2);
    mesa.novaMao([FRACAS, DELE]).acoesValidas();
    (mesa.maoAtual as Mao).aplicar(BARALHO);
    mesa.encerrarMao();
    const m = mesa.novaMao([FRACAS, DELE]);
    m.aplicar(jogar(DELE[0]!));
    expect(m.cartasViradas).toEqual([DELE[0]]);
    m.aplicar(jogar(C4));
    expect(m.cartasViradas).toEqual([]);
    // Ele levou a primeira e abre a segunda, já à vista.
    m.aplicar(jogar(DELE[1]!));
    expect(m.cartasViradas).toEqual([]);
  });

  it('a mão que acaba antes de você jogar mostra a carta', () => {
    const m = new Mao({ cartas: [FRACAS, DELE], mao: 1, primeiraVirada: true });
    m.aplicar(jogar(DELE[0]!));
    m.aplicar(BARALHO);
    expect(m.cartasViradas).toEqual([]);
  });

  it('o jogador virtual também não enxerga a carta virada', () => {
    const m = new Mao({ cartas: [FRACAS, DELE], mao: 1, primeiraVirada: true });
    m.aplicar(jogar(DELE[0]!));
    expect(cartaNaMesa(m, 0)).toBeNull();
    const mundos = imaginarMaos(m, 0, aleatorioComSemente(3), { quantas: 60, desconfianca: 0.5 });
    expect(mundos.every((x) => x.dele.length === 2 && x.iniciaisDele.length === 3 && !!x.virada)).toBe(true);
    expect(new Set(mundos.map((x) => `${x.virada!.numero}${x.virada!.naipe}`)).size).toBeGreaterThan(10);
  });
});

describe('Baile dos Enforcados', () => {
  it('troca uma carta de cada um nas mãos pares', () => {
    const mesa = mesaCom('baile_dos_enforcados');
    const primeira = mesa.novaMao([FRACAS, DELE]);
    expect(mesa.avisoDaMao).toBeNull();
    expect(primeira.cartasNaMao(0)).toEqual(FRACAS);
    primeira.aplicar(BARALHO);
    mesa.encerrarMao();
    const segunda = mesa.novaMao([FRACAS, DELE]);
    expect(mesa.avisoDaMao).toContain('Troca de pares');
    // A tela faz o par dançar: a dada tem de estar com ele e a recebida comigo.
    expect(mesa.maoAtual!.cartasNaMao(0)).toContain(mesa.permuta!.recebida);
    expect(mesa.maoAtual!.cartasNaMao(1)).toContain(mesa.permuta!.dada);
    expect(segunda.cartasNaMao(0).filter((c) => DELE.includes(c))).toHaveLength(1);
    expect(segunda.cartasNaMao(1).filter((c) => FRACAS.includes(c))).toHaveLength(1);
    // O envido já conta com a carta trocada.
    expect(segunda.cartasIniciais[0]).toEqual(segunda.cartasNaMao(0));
  });
});

describe("Mãe-d'Água", () => {
  it('a carta que venceu a mão afunda, dá 1 tento a ela e não volta na mesa', () => {
    const c = new Corrida(aleatorioComSemente(4));
    c.chefes[0] = 'mae_dagua';
    c.mesaIndice = 2;
    // Baralho pequeno: sem a regra, o espadão voltaria logo.
    c.baralho = [ESPADAO, PAUZAO, ...FRACAS, carta(7, 'copas')];
    const mesa = c.iniciarMesa();
    const m = mesa.novaMao([[ESPADAO, PAUZAO, C4], DELE]);
    jogarNaOrdem(m, [PAUZAO, ESPADAO], DELE);
    expect(m.vencedor).toBe(0);
    const r = mesa.encerrarMao();
    expect(r.efeitos!.some((e) => e.texto.includes('afundou'))).toBe(true);
    expect(mesa.tentosAdversario).toBe(1);
    mesa.gloria = 0; // a mão já valia a mesa: segue para ver as próximas cartas
    for (let i = 0; i < 10; i++) {
      const outra = mesa.novaMao();
      expect(outra.cartasNaMao(0)).not.toContain(ESPADAO);
      outra.aplicar(BARALHO);
      mesa.encerrarMao();
      mesa.tentosAdversario = 0;
    }
    // Só vale nesta mesa: o baralho da corrida continua inteiro.
    expect(c.baralho).toContain(ESPADAO);
  });

  it('se ele correu, nada afunda', () => {
    const mesa = mesaCom('mae_dagua');
    const m = mesa.novaMao([[ESPADAO, PAUZAO, C4], DELE]);
    m.aplicar(jogar(ESPADAO));
    m.aplicar(BARALHO);
    mesa.encerrarMao();
    expect(mesa.tentosAdversario).toBe(0);
  });
});

describe('Porca dos Sete Leitões', () => {
  it('chega com 4 leitões; o sétimo dá 2 tentos no fim da mão e a conta recomeça', () => {
    const mesa = mesaCom('porca_dos_sete_leitoes');
    const perder = () => {
      const m = mesa.novaMao([FRACAS, DELE]);
      jogarNaOrdem(m, FRACAS, DELE);
      expect(m.vazas.filter((v) => v.vencedor === 1)).toHaveLength(2);
      mesa.encerrarMao();
      return mesa.tentosAdversario;
    };
    expect(perder()).toBe(1); // 6 leitões
    expect(perder()).toBe(4); // 8: passou do sétimo
    expect(perder()).toBe(5); // 10
    expect(perder()).toBe(6); // 12
    expect(perder()).toBe(9); // 14: outro sétimo
  });
});

describe('Assombrações em dupla', () => {
  const MINHAS = [ESPADAO, C4, carta(5, 'paus')];
  const DELES = [carta(6, 'ouros'), carta(4, 'espadas'), carta(10, 'espadas')];
  const PARCEIRO = [carta(4, 'ouros'), carta(5, 'copas'), carta(6, 'copas')];
  const DELES2 = [carta(4, 'paus'), carta(5, 'espadas'), carta(12, 'espadas')];

  function mesaDupla(chefe: IdAssombracao): MesaDupla {
    const d = new CorridaDupla(5);
    for (const c of d.corridas) {
      c.chefes[0] = chefe;
      c.mesaIndice = 2;
    }
    d.lance({ tipo: 'sentar' });
    return d.mesa!;
  }
  const dar = (mesa: MesaDupla) => mesa.novaMao([MINHAS, DELES, PARCEIRO, DELES2]);
  /** Cada um joga a primeira carta que pode, ou a mais forte se for o lugar 0. */
  const ateOFim = (m: MaoDupla) => {
    while (!m.terminada) {
      const a = m.decidem[0]!;
      const cartas = m.cartasNaMao(a).filter((c) => c !== m.presaDe(a));
      m.aplicar(a, jogar(cartas[0]!));
    }
  };

  it('Noiva: prende a mais forte de cada jogador', () => {
    const m = dar(mesaDupla('noiva_da_serra'));
    expect(m.presaDe(0)).toBe(ESPADAO);
    expect(m.presaDe(2)).not.toBeNull();
    expect(m.presaDe(1)).toBeNull();
    expect(() => m.aplicar(0, jogar(ESPADAO))).toThrow();
    ateOFim(m);
  });

  it('Teiniaguá: cada jogador tem duas cartas sem número; os adversários, nenhuma', () => {
    const m = dar(mesaDupla('teiniagua'));
    for (const a of [0, 2] as const) expect(m.cartasNaMao(a).map((c) => m.semNumero.has(c))).toEqual([false, true, true]);
    for (const a of [1, 3] as const) expect(m.cartasNaMao(a).some((c) => m.semNumero.has(c))).toBe(false);
  });

  it('Fantasma: cada jogador vê as cartas só depois de jogar a sua', () => {
    const m = dar(mesaDupla('fantasma_tropeiro'));
    m.aplicar(0, jogar(C4));
    m.aplicar(1, jogar(DELES[0]!));
    expect(m.vista(0).cartasViradas).toEqual([]);
    expect(m.vista(2).cartasViradas).toEqual([DELES[0]]);
    m.aplicar(2, jogar(PARCEIRO[0]!));
    expect(m.vista(2).cartasViradas).toEqual([]);
  });

  it('Baile: cada jogador troca com o adversário que joga depois dele', () => {
    const mesa = mesaDupla('baile_dos_enforcados');
    dar(mesa).aplicar(0, BARALHO);
    mesa.encerrarMao();
    const m = dar(mesa);
    const daqui = (a: 0 | 1 | 2 | 3, cartas: Carta[]) => m.cartasNaMao(a).filter((c) => cartas.some((x) => mesmaCarta(x, c))).length;
    expect([daqui(0, DELES), daqui(1, MINHAS), daqui(2, DELES2), daqui(3, PARCEIRO)]).toEqual([1, 1, 1, 1]);
  });

  it("Mãe-d'Água: afunda só a carta de quem levou a vaza, e o tento é um só", () => {
    const mesa = mesaDupla('mae_dagua');
    const m = mesa.novaMao([[ESPADAO, PAUZAO, C4], DELES, PARCEIRO, DELES2]);
    ateOFim(m);
    expect(m.vencedor).toBe(0);
    const [r0, r2] = mesa.encerrarMao();
    expect(r0.efeitos!.some((e) => e.texto.includes('afundou'))).toBe(true);
    expect(r2.efeitos!.some((e) => e.texto.includes('afundou'))).toBe(false);
    expect(mesa.tentosAdversario).toBe(1);
  });

  it('Porca: as vazas perdidas pela dupla contam uma vez', () => {
    const mesa = mesaDupla('porca_dos_sete_leitoes');
    const perder = () => {
      const m = mesa.novaMao([FRACAS, DELE, [carta(4, 'ouros'), carta(5, 'copas'), carta(6, 'copas')], DELES2]);
      ateOFim(m);
      expect(m.vazas.filter((v) => v.vencedor === 1)).toHaveLength(2);
      mesa.encerrarMao();
    };
    perder();
    perder();
    expect(mesa.tentosAdversario).toBe(4);
    const lugar: LugarNaDupla = mesa.lugares[1];
    expect(lugar.tentosAdversario).toBe(4);
  });
});

describe('meta das Assombrações', () => {
  it('é maior que a de um Patrão no mesmo pago, também em dupla', () => {
    const c = new Corrida(aleatorioComSemente(1));
    c.pago = 4;
    c.chefes[3] = 'delegado';
    expect(c.infoMesa(2).meta).toBe(7700);
    c.chefes[3] = 'mae_dagua';
    expect(c.infoMesa(1).meta).toBe(4950);
    expect(c.infoMesa(2).meta).toBe(16500);
    c.pessoas = 2;
    expect(c.infoMesa(2).meta).toBe(33000);
    c.pessoas = 1;
    c.pago = 8;
    c.chefes[7] = 'boitata';
    expect(c.infoMesa(2).meta).toBe(209000);
  });
});

describe('corridas salvas', () => {
  it('uma corrida antiga, com Patrão no pago 4, continua com os chefes que tinha', () => {
    const dados = new Corrida(aleatorioComSemente(2)).paraDados();
    dados.chefes = ['delegado', 'agiota', 'comadre', 'domador', 'posteiro', 'tropeiro', 'charlatao', 'boitata'];
    const c = Corrida.deDados(JSON.parse(JSON.stringify(dados)));
    expect(c.chefes).toEqual(dados.chefes);
  });
  it('os chefes novos voltam do save', () => {
    const c = new Corrida(aleatorioComSemente(2));
    c.chefes[3] = 'mae_dagua';
    c.chefes[7] = 'porca_dos_sete_leitoes';
    expect(Corrida.deDados(JSON.parse(JSON.stringify(c.paraDados()))).chefes).toEqual(c.chefes);
  });
});
