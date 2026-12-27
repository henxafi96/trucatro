import { describe, expect, it } from 'vitest';
import { botAleatorio } from '../src/ia/bot';
import { TORRE, botDoLutador, sortearTreino } from '../src/ia/torre';
import { type DadosLuta, type Jogador, Luta, aleatorioComSemente } from '../src/regras';
import { Duelo, type EstadoDuelo, type MensagemDuelo } from '../src/versus/duelo';
import { RETRATOS_DA_TORRE, andarDoRetrato, retratoAberto } from '../src/versus/retratos';
import { FICHAS_INICIAIS, Subida } from '../src/versus/torneio';

function jogarAteOFim(l: Luta, semente = 1) {
  const rnd = aleatorioComSemente(semente);
  while (l.vencedor === null) {
    if (l.mao.terminada) l.proximaMao();
    l.aplicar(botAleatorio(l.mao, rnd));
  }
}

describe('Luta', () => {
  it('é a mesma partida com a mesma semente e os mesmos lances', () => {
    for (let s = 0; s < 30; s++) {
      const a = new Luta(s);
      jogarAteOFim(a, s);
      const b = Luta.deDados(JSON.parse(JSON.stringify(a.paraDados())) as DadosLuta);
      expect(b.placar).toEqual(a.placar);
      expect(b.vencedor).toBe(a.vencedor);
      expect(b.mao.eventos).toEqual(a.mao.eventos);
      expect(Math.max(...a.placar)).toBeGreaterThanOrEqual(12);
    }
  });

  it('pode ser salva no meio de uma mão e entre duas mãos', () => {
    const l = new Luta(5);
    const rnd = aleatorioComSemente(9);
    while (l.vencedor === null) {
      const c = Luta.deDados(l.paraDados());
      expect(c.placar).toEqual(l.placar);
      expect(c.mao.terminada).toBe(l.mao.terminada);
      if (l.mao.terminada) l.proximaMao();
      else expect(c.mao.acoesValidas()).toEqual(l.mao.acoesValidas());
      l.aplicar(botAleatorio(l.mao, rnd));
    }
  });

  it('conta no placar a mão em jogo uma vez só', () => {
    const l = new Luta(2);
    const quem = l.mao.quemDecide;
    l.aplicar({ tipo: 'cantar', canto: 'truco' });
    l.aplicar({ tipo: 'nao_quero' });
    expect(l.placar[quem]).toBe(1);
    l.proximaMao();
    expect(l.placar[quem]).toBe(1);
  });

  it('alterna quem é mão', () => {
    const l = new Luta(3);
    const primeiro = l.mao.mao;
    l.aplicar({ tipo: 'ir_ao_baralho' });
    expect(l.proximaMao().mao).not.toBe(primeiro);
  });
});

describe('Torre', () => {
  it('tem dez adversários diferentes, e só os dois últimos espiam', () => {
    expect(TORRE).toHaveLength(10);
    expect(new Set(TORRE.map((l) => l.id)).size).toBe(10);
    expect(TORRE.map((l) => !!l.espiada)).toEqual([...Array(8).fill(false), true, true]);
  });

  it('todos terminam uma luta com lances válidos', () => {
    TORRE.forEach((l, i) => {
      const rnd = aleatorioComSemente(i);
      const bot = botDoLutador(l);
      const luta = new Luta(i);
      while (luta.vencedor === null) {
        if (luta.mao.terminada) luta.proximaMao();
        luta.aplicar(luta.mao.quemDecide === 1 ? bot(luta.mao, rnd) : botAleatorio(luta.mao, rnd));
      }
      expect(luta.vencedor).not.toBeNull();
    });
  });

  /** Luta já terminada, com o placar pronto. */
  function terminar(s: Subida, venceu: boolean) {
    const l = s.lutar(1);
    l.partida.placar[venceu ? 0 : 1] = l.partida.alvo;
    return s.concluir();
  }

  it('perder gasta uma ficha e deixa no mesmo andar', () => {
    const s = new Subida();
    terminar(s, true);
    expect(terminar(s, false)).toBe(false);
    expect(s.andar).toBe(1);
    expect(s.fichas).toBe(FICHAS_INICIAIS - 1);
    expect(s.quedas[1]).toBe(1);
    expect(s.luta).toBeNull();
    expect(Subida.deDados(s.paraDados()).paraDados()).toEqual(s.paraDados());
  });

  it('perder sem fichas volta ao primeiro andar, com fichas novas', () => {
    const s = new Subida();
    terminar(s, true);
    for (let i = 0; i < FICHAS_INICIAIS; i++) terminar(s, false);
    expect(s.fichas).toBe(0);
    expect(s.andar).toBe(1);
    expect(Subida.deDados(s.paraDados()).fichas).toBe(0);
    terminar(s, false);
    expect(s.andar).toBe(0);
    expect(s.fichas).toBe(FICHAS_INICIAIS);
    expect(s.totalQuedas).toBe(FICHAS_INICIAIS + 1);
    expect(s.melhor).toBe(1);
  });

  it('vencer os andares 3, 6 e 9 dá uma ficha', () => {
    const s = new Subida();
    const fichas = TORRE.map(() => (terminar(s, true), s.fichas - FICHAS_INICIAIS));
    expect(fichas).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3, 3]);
  });

  it('dez vitórias seguidas fazem o campeão, que pode subir de novo', () => {
    const s = new Subida();
    terminar(s, false);
    for (let i = 0; i < TORRE.length; i++) terminar(s, true);
    expect(s.campeao).toBe(true);
    expect(s.totalQuedas).toBe(1);
    expect(() => s.lutar(1)).toThrow();
    s.subirDeNovo();
    expect(s.andar).toBe(0);
    expect(s.totalQuedas).toBe(0);
    expect(s.fichas).toBe(FICHAS_INICIAIS);
    expect(s.melhor).toBe(TORRE.length);
  });

  it('subida salva antes da regra nova continua no andar em que estava', () => {
    const quedas = TORRE.map((_, i) => (i === 6 ? 2 : 0));
    const s = Subida.deDados({ andar: 3, quedas, luta: null });
    expect(s.andar).toBe(3);
    expect(s.melhor).toBe(6);
    expect(s.fichas).toBe(FICHAS_INICIAIS);
  });
});

/** Dois aparelhos ligados por um fio que pode ser cortado. */
function ligados(salvos: [EstadoDuelo | null, EstadoDuelo | null] = [null, null]) {
  let depe = false;
  const fila: [Jogador, MensagemDuelo][] = [];
  let sementes = 100;
  const trocas: [number, number] = [0, 0];
  const falas: [Jogador, number][] = [];
  const criar = (eu: Jogador) =>
    new Duelo(
      eu === 0,
      { nome: eu === 0 ? 'Ana' : 'Beto', retrato: 'peao' },
      (m) => depe && fila.push([eu === 0 ? 1 : 0, JSON.parse(JSON.stringify(m)) as MensagemDuelo]),
      { aoTrocarLuta: () => trocas[eu]++, aoLance: () => {}, aoMudar: () => {}, aoFala: (i) => falas.push([eu, i]) },
      () => sementes++,
      salvos[eu],
    );
  const d = [criar(0), criar(1)] as [Duelo, Duelo];
  const entregar = () => {
    while (fila.length) {
      const [para, m] = fila.shift()!;
      d[para].receber(m);
    }
  };
  return {
    d,
    trocas,
    falas,
    entregar,
    ligar() {
      depe = true;
      d[0].ligou();
      d[1].ligou();
      entregar();
    },
    cortar() {
      depe = false;
      fila.length = 0;
    },
  };
}

/** Joga pela vez de quem for, no aparelho dele. */
function umLance(d: [Duelo, Duelo], rnd: () => number): void {
  const l = d[0].luta!;
  for (const x of d) if (x.luta!.mao.terminada && x.luta!.vencedor === null) x.luta!.proximaMao();
  const q = l.mao.quemDecide;
  d[q].jogar(botAleatorio(d[q].luta!.mao, rnd));
}

function iguais(d: [Duelo, Duelo]) {
  expect(d[1].luta!.paraDados()).toEqual(d[0].luta!.paraDados());
  expect(d[1].placarDaSala).toEqual(d[0].placarDaSala);
}

describe('Duelo entre dois aparelhos', () => {
  it('fala chega ao outro sem mexer na luta', () => {
    const s = ligados();
    s.ligar();
    s.d[1].falar(4);
    s.entregar();
    expect(s.falas).toEqual([[0, 4]]);
    iguais(s.d);
  });

  it('os dois veem a mesma partida, com nomes trocados e revanche', () => {
    const s = ligados();
    s.ligar();
    expect(s.d[0].adversario?.nome).toBe('Beto');
    expect(s.d[1].adversario?.nome).toBe('Ana');
    const rnd = aleatorioComSemente(4);
    for (let n = 1; n <= 3; n++) {
      while (s.d[0].luta!.vencedor === null) {
        umLance(s.d, rnd);
        s.entregar();
        iguais(s.d);
      }
      expect(s.d[0].placarDaSala[0] + s.d[0].placarDaSala[1]).toBe(n);
      const antes = s.d[0].luta!.semente;
      s.d[1].pedirRevanche();
      s.entregar();
      expect(s.d[0].luta!.semente).toBe(antes); // só um quer
      s.d[0].pedirRevanche();
      s.entregar();
      expect(s.d[0].luta!.semente).not.toBe(antes);
      iguais(s.d);
      expect(s.d[1].querRevanche).toEqual([false, false]);
    }
  });

  it('um lance perdido na queda chega quando a ligação volta', () => {
    for (let semente = 0; semente < 40; semente++) {
      const s = ligados();
      s.ligar();
      const rnd = aleatorioComSemente(semente);
      while (s.d[0].luta!.vencedor === null) {
        const cai = rnd() < 0.3;
        if (cai) s.cortar();
        umLance(s.d, rnd);
        if (cai) s.ligar();
        s.entregar();
        iguais(s.d);
      }
    }
  });

  it('quem fechou o jogo continua de onde parou', () => {
    const s = ligados();
    s.ligar();
    const rnd = aleatorioComSemente(8);
    for (let i = 0; i < 6; i++) {
      umLance(s.d, rnd);
      s.entregar();
    }
    const guardado = s.d[0].estado()!;
    const volta = ligados([null, guardado]); // o anfitrião perdeu tudo
    volta.ligar();
    expect(volta.d[0].luta!.paraDados()).toEqual(guardado.luta);
    iguais(volta.d);
  });

  it('pedido de revanche feito durante a queda não se perde', () => {
    const s = ligados();
    s.ligar();
    const rnd = aleatorioComSemente(3);
    while (s.d[0].luta!.vencedor === null) {
      umLance(s.d, rnd);
      s.entregar();
    }
    s.cortar();
    s.d[0].pedirRevanche();
    s.d[1].pedirRevanche();
    s.ligar();
    expect(s.d[0].luta!.lances).toHaveLength(0);
    iguais(s.d);
  });

  it('ignora lance fora da vez, inválido, repetido ou de outra luta', () => {
    const s = ligados();
    s.ligar();
    const quem = s.d[0].luta!.mao.quemDecide;
    const outroLado = quem === 0 ? 1 : 0;
    const luta = s.d[0].luta!.semente;
    const antes = s.d[outroLado].luta!.paraDados();
    // Fora da vez: quem está para jogar recebe um lance como se fosse do outro.
    s.d[quem].receber({ t: 'lance', luta, i: 0, acao: { tipo: 'cantar', canto: 'truco' } });
    s.d[outroLado].receber({ t: 'lance', luta, i: 0, acao: { tipo: 'quero' } });
    s.d[outroLado].receber({ t: 'lance', luta, i: 3, acao: { tipo: 'cantar', canto: 'truco' } });
    s.d[outroLado].receber({ t: 'lance', luta: luta + 1, i: 0, acao: { tipo: 'cantar', canto: 'truco' } });
    expect(s.d[outroLado].luta!.paraDados()).toEqual(antes);
    expect(s.d[quem].luta!.lances).toHaveLength(0);
    expect(() => s.d[outroLado].jogar({ tipo: 'ir_ao_baralho' })).toThrow();
  });
});

describe('Retratos da torre', () => {
  it('cada andar dá o retrato do adversário e, do 4 em diante, uma assombração; nenhum se repete', () => {
    expect(RETRATOS_DA_TORRE.map((r) => r[0])).toEqual(TORRE.map((l) => l.id));
    expect(RETRATOS_DA_TORRE.map((r) => r.length)).toEqual([1, 1, 1, 2, 2, 2, 2, 2, 2, 2]);
    expect(new Set(RETRATOS_DA_TORRE.flat()).size).toBe(17);
  });

  it('abre quando o andar é vencido e continua aberto depois de cair', () => {
    const s = new Subida();
    expect(retratoAberto('peao', s.melhor)).toBe(false);
    s.lutar(1).partida.placar[0] = 12;
    s.concluir();
    expect(retratoAberto('peao', s.melhor)).toBe(true);
    expect(retratoAberto('posteiro', s.melhor)).toBe(false);
    for (let i = 0; i <= FICHAS_INICIAIS; i++) {
      s.lutar(1).partida.placar[1] = 12;
      s.concluir();
    }
    expect(s.andar).toBe(0);
    expect(retratoAberto('peao', Subida.deDados(s.paraDados()).melhor)).toBe(true);
  });

  it('os de fora da torre são livres, e ninguém perde o que já usava', () => {
    expect(andarDoRetrato('capivara')).toBeNull();
    expect(retratoAberto('capivara', 0)).toBe(true);
    expect(retratoAberto('teiniagua', 9)).toBe(false);
    expect(retratoAberto('teiniagua', 0, ['teiniagua'])).toBe(true);
  });
});

describe('Jogo rápido de quem espera na fila', () => {
  it('sorteia um adversário que não espia, sem repetir o último', () => {
    let anterior: string | undefined;
    for (let i = 0; i < 200; i++) {
      const l = sortearTreino((i % 17) / 17, anterior);
      expect(l.espiada).toBeUndefined();
      expect(l.id).not.toBe(anterior);
      anterior = l.id;
    }
    expect(sortearTreino(0.999999).espiada).toBeUndefined();
  });
});
