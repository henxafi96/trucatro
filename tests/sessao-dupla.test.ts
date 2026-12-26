import { describe, expect, it } from 'vitest';
import { type Canal, type MsgDupla, SessaoDupla } from '../src/rede/sessao-dupla';
import { type DadosDupla, aleatorioComSemente } from '../src/regras';

/** Dois aparelhos de mentira: as mensagens esperam na fila até `entregar`, e a ligação pode cair. */
function doisAparelhos(semente = 1) {
  const rede = { ligada: true, fila: [] as { para: 0 | 1; m: string }[] };
  const salvos: (DadosDupla | null)[] = [null, null];
  const refeitas = [0, 0];
  let proxima = semente;
  const avisos: string[] = [];
  const s = ([0, 2] as const).map((lugar, i) => {
    const x = new SessaoDupla(lugar, (d) => (salvos[i] = d && JSON.parse(JSON.stringify(d))), () => proxima++);
    return x;
  }) as [SessaoDupla, SessaoDupla];
  const ligar = (i: 0 | 1) => {
    const canal: Canal = {
      get estado() {
        return rede.ligada ? ('ligada' as const) : ('caiu' as const);
      },
      enviar(m: MsgDupla) {
        if (rede.ligada) rede.fila.push({ para: (1 - i) as 0 | 1, m: JSON.stringify(m) });
        return rede.ligada;
      },
    };
    s[i].canal = canal;
    s[i].aoAvisar = (a) => {
      avisos.push(a.t);
      if (a.t === 'refazer') refeitas[i]!++;
    };
  };
  ligar(0);
  ligar(1);
  const entregar = () => {
    while (rede.fila.length) {
      const { para, m } = rede.fila.shift()!;
      s[para].receber(JSON.parse(m));
    }
  };
  const cair = () => {
    rede.ligada = false;
    rede.fila = [];
    s.forEach((x) => x.ligacaoMudou());
  };
  const voltar = () => {
    rede.ligada = true;
    s.forEach((x) => x.ligacaoMudou());
    entregar();
  };
  /** As telas mostram tudo o que há para mostrar. */
  const mostrar = () => {
    for (let andou = true; andou; ) {
      andou = false;
      for (const x of s) while (x.proximo()) andou = true;
      if (rede.fila.length) andou = true;
      entregar();
    }
  };
  return { s, rede, salvos, refeitas, avisos, entregar, cair, voltar, mostrar, ligar };
}
type Par = ReturnType<typeof doisAparelhos>;

function comecar(p: Par) {
  p.s[0].escolherBaralho('normal');
  p.entregar();
  expect(p.s[0].dupla).toBeNull();
  p.s[1].escolherBaralho('florido');
  p.entregar();
}
const iguais = (p: Par) => expect(JSON.stringify(p.s[1].dupla!.paraDados())).toBe(JSON.stringify(p.s[0].dupla!.paraDados()));

function sentar(p: Par) {
  p.s[0].querer('sentar');
  p.entregar();
  expect(p.s[0].dupla!.mesa).toBeNull();
  p.s[1].querer('sentar');
  p.entregar();
}

/** Joga até a mesa acabar, cada um com o seu aparelho. `aCada` roda entre os lances. */
function jogarMesa(p: Par, rnd: () => number, aCada = () => {}) {
  const etapa = p.s[0].dupla!.etapa;
  for (let passo = 0; passo < 2000 && p.s[0].dupla!.etapa === etapa; passo++) {
    aCada();
    for (const x of p.s) {
      const mao = x.dupla!.mesa?.maoAtual;
      if (!mao || mao.terminada) {
        x.seguir();
        p.entregar();
        p.mostrar();
        continue;
      }
      x.ficarPronto();
      p.entregar();
      if (x.preparando) continue;
      if (x.adversarioDaVez !== null) x.jogarAdversario();
      else if (mao.decidem.includes(x.lugar)) {
        const acoes = mao.acoesValidas(x.lugar);
        x.pedir(x.lanceDaAcao(x.lugar, acoes[Math.floor(rnd() * acoes.length)]!));
      }
      p.entregar();
      p.mostrar();
    }
  }
}

/** Os dois sentados, com a primeira mão dada. */
function naMao(semente: number) {
  const p = doisAparelhos(semente);
  comecar(p);
  sentar(p);
  p.s.forEach((x) => x.seguir());
  p.entregar();
  p.mostrar();
  return p;
}

describe('sessão da dupla', () => {
  it('começa quando os dois escolhem o baralho, cada um com o seu', () => {
    const p = doisAparelhos();
    comecar(p);
    iguais(p);
    expect(p.s[1].corrida.baralhoDeSaida).toBe('florido');
    expect(p.s[0].corrida.baralhoDeSaida).toBe('normal');
    expect(p.refeitas).toEqual([1, 1]);
  });

  it('joga corridas inteiras com os dois aparelhos iguais', () => {
    let mesas = 0;
    for (let semente = 1; semente <= 12; semente++) {
      const p = doisAparelhos(semente);
      const rnd = aleatorioComSemente(semente);
      comecar(p);
      for (let m = 0; m < 6 && !p.s[0].dupla!.fim; m++) {
        sentar(p);
        jogarMesa(p, rnd);
        mesas++;
        iguais(p);
        if (p.s[0].dupla!.fim) break;
        for (const x of p.s) {
          x.corrida.irAoBolicho();
          x.mudeiMinhaCorrida();
          const i = x.corrida.oferta.findIndex((_, k) => x.corrida.podeComprar(k));
          if (i >= 0 && !x.corrida.malaAberta) x.corrida.comprar(i);
          if (!x.corrida.malaAberta) x.corrida.seguir();
          x.mudeiMinhaCorrida();
        }
        p.entregar();
        iguais(p);
        if (p.s.some((x) => x.corrida.malaAberta)) break;
      }
      if (p.s[0].dupla!.fim) expect(p.salvos).toEqual([null, null]);
      expect(p.avisos).not.toContain('versao');
    }
    expect(mesas).toBeGreaterThan(12);
  });

  it('aguenta quedas no meio da mesa, com mensagens perdidas', () => {
    for (let semente = 1; semente <= 10; semente++) {
      const p = doisAparelhos(semente);
      const rnd = aleatorioComSemente(semente * 7);
      comecar(p);
      sentar(p);
      let n = 0;
      jogarMesa(p, rnd, () => {
        if (++n % 5 !== 0) return;
        // Cai com um lance já decidido e ainda não entregue.
        if (p.s[0].adversarioDaVez !== null) p.s[0].jogarAdversario();
        p.s[0].proximo();
        p.cair();
        p.voltar();
      });
      expect(p.s[0].dupla!.etapa).toBe(2);
      iguais(p);
    }
  });

  it('volta do que ficou salvo quando os dois fecham o jogo', () => {
    const p = doisAparelhos(4);
    comecar(p);
    sentar(p);
    p.s.forEach((x) => x.seguir());
    p.entregar();
    p.mostrar();
    expect(p.s[0].dupla!.mesa!.maoAtual).not.toBeNull();
    const q = doisAparelhos();
    q.s[0].retomar(p.salvos[0]!);
    q.voltar(); // o convidado perdeu tudo e recebe do anfitrião
    iguais(q);
    expect(q.s[1].dupla!.mesa!.maoAtual!.cartasIniciais).toEqual(p.s[0].dupla!.mesa!.maoAtual!.cartasIniciais);
    jogarMesa(q, aleatorioComSemente(3));
    expect(q.s[0].dupla!.etapa).toBe(2);
  });

  it('o que cada um fez no Bolicho durante a queda não se perde', () => {
    const p = doisAparelhos(2);
    comecar(p);
    p.cair();
    p.s[1].corrida.pila = 77;
    p.s[1].mudeiMinhaCorrida();
    p.s[0].corrida.pila = 55;
    p.s[0].mudeiMinhaCorrida();
    p.voltar();
    expect(p.s.map((x) => [x.corrida.pila, x.corridaDoParceiro.pila])).toEqual([[55, 77], [77, 55]]);
  });

  it('pular só acontece com os dois de acordo', () => {
    const p = doisAparelhos();
    comecar(p);
    p.s[0].querer('sentar');
    p.s[1].querer('pular');
    p.entregar();
    expect(p.s[0].dupla!.etapa).toBe(0);
    expect(p.s[0].querDoParceiro).toBe('pular');
    p.s[0].querer('pular');
    p.entregar();
    expect(p.s.map((x) => x.corrida.fase)).toEqual(['prenda', 'prenda']);
    iguais(p);
    for (const x of p.s) {
      x.corrida.escolherPrenda(x.corrida.prendas.findIndex((r) => r.tipo !== 'mala'));
      x.mudeiMinhaCorrida();
    }
    p.entregar();
    sentar(p);
    expect(p.s[1].corrida.mesaIndice).toBe(1);
    expect(p.s[1].dupla!.mesa).not.toBeNull();
  });

  it('a mão só começa quando os dois estão prontos', () => {
    const p = doisAparelhos(5);
    comecar(p);
    sentar(p);
    p.s.forEach((x) => x.seguir());
    p.entregar();
    p.mostrar();
    expect(p.s.map((x) => x.preparando)).toEqual([true, true]);
    p.s[0].pedir({ tipo: 'jogar', lugar: 0, k: 0 });
    p.mostrar();
    expect(p.s[0].dupla!.mesa!.maoAtual!.eventos).toHaveLength(0);
    // O mate vale durante o preparo, mesmo para quem já disse que está pronto.
    p.s[0].ficarPronto();
    p.s[1].pedir({ tipo: 'mate', lugar: 2, cartas: [0] });
    p.entregar();
    p.mostrar();
    expect(p.s[0].dupla!.mesa!.lugares[1].mates).toBe(p.s[0].dupla!.mesa!.lugares[1].matesPorMesa - 1);
    expect(p.s[1].preparando).toBe(true);
    p.s[1].ficarPronto();
    p.entregar();
    expect(p.s.map((x) => x.preparando)).toEqual([false, false]);
    iguais(p);
  });

  it('ir ao baralho espera o sim do parceiro', () => {
    for (const sim of [false, true]) {
      const p = doisAparelhos(5);
      comecar(p);
      sentar(p);
      p.s.forEach((x) => x.seguir());
      p.entregar();
      p.mostrar();
      p.s.forEach((x) => x.ficarPronto());
      p.entregar();
      const mao = p.s[0].dupla!.mesa!.maoAtual!;
      expect(mao.assentoDaVez).toBe(0);
      p.s[0].pedirBaralho();
      p.entregar();
      expect(p.s[1].parceiroQuerBaralho).toBe(true);
      expect(mao.terminada).toBe(false);
      p.s[1].responderBaralho(sim);
      p.entregar();
      p.mostrar();
      expect(mao.terminada).toBe(sim);
      expect(p.s[0].esperandoBaralho).toBe(false);
      iguais(p);
    }
  });

  it('toque duplo do anfitrião gasta um mate só', () => {
    const p = naMao(5);
    const mates = p.s[0].dupla!.mesa!.lugares[0].mates;
    p.s[0].pedir({ tipo: 'mate', lugar: 0, cartas: [0] });
    p.s[0].pedir({ tipo: 'mate', lugar: 0, cartas: [0] });
    p.mostrar();
    expect(p.s[0].dupla!.mesa!.lugares[0].mates).toBe(mates - 1);
    p.s[0].pedir({ tipo: 'mate', lugar: 0, cartas: [0] });
    p.mostrar();
    expect(p.s[0].dupla!.mesa!.lugares[0].mates).toBe(mates - 2);
  });

  it('o pedido de baralho perdido na queda não trava a mesa', () => {
    const p = naMao(5);
    p.s.forEach((x) => x.ficarPronto());
    p.entregar();
    p.s[0].pedirBaralho();
    p.cair();
    p.voltar();
    expect(p.s[0].esperandoBaralho).toBe(false);
    expect(p.s[1].parceiroQuerBaralho).toBe(false);
  });

  it('o pedido de baralho espera a tela do parceiro chegar ao mesmo lance', () => {
    const p = naMao(5);
    p.s.forEach((x) => x.ficarPronto());
    p.entregar();
    // O anfitrião já viu o próprio mate; o convidado ainda não mostrou esse lance.
    p.s[0].pedir({ tipo: 'mate', lugar: 0, cartas: [0] });
    p.s[0].proximo();
    p.s[0].pedirBaralho();
    p.entregar();
    expect(p.s[1].parceiroQuerBaralho).toBe(false);
    p.mostrar();
    expect(p.s[1].parceiroQuerBaralho).toBe(true);
    expect(p.avisos).toContain('baralho?');
  });

  it('o preparo acaba no primeiro lance, mesmo para quem reabriu o jogo', () => {
    const p = naMao(5);
    p.s.forEach((x) => x.ficarPronto());
    p.entregar();
    p.s[0].pedir({ tipo: 'jogar', lugar: 0, k: 0 });
    p.mostrar();
    const q = doisAparelhos();
    q.s[0].retomar(p.salvos[0]!);
    q.voltar();
    expect(q.s.map((x) => x.preparando)).toEqual([false, false]);
  });

  it('save cujos lances não valem mais volta para antes da mesa', () => {
    const p = doisAparelhos(4);
    comecar(p);
    sentar(p);
    const d = p.salvos[0]!;
    d.lances.push({ tipo: 'encerrar' });
    const q = doisAparelhos();
    q.s[0].retomar(d);
    q.voltar();
    expect(q.s[0].dupla!.mesa).toBeNull();
    sentar(q);
    expect(q.s[1].dupla!.mesa).not.toBeNull();
  });

  it('um "quero" atrasado não responde outro canto', () => {
    const p = doisAparelhos(5);
    comecar(p);
    sentar(p);
    p.s.forEach((x) => x.seguir());
    p.entregar();
    p.mostrar();
    const n = p.s[0].dupla!.quantosLances;
    p.s[0].receber({ t: 'peco', n: n - 1, l: { tipo: 'falar', lugar: 2, acao: { tipo: 'quero' } } });
    p.s[0].proximo();
    expect(p.s[0].dupla!.quantosLances).toBe(n);
    expect(p.rede.fila.map((x) => JSON.parse(x.m).t)).toContain('nao');
  });

  it('o convidado não joga pelo anfitrião nem pelos adversários', () => {
    const p = doisAparelhos(5);
    comecar(p);
    sentar(p);
    p.s.forEach((x) => x.seguir());
    p.entregar();
    p.mostrar();
    const n = p.s[0].dupla!.quantosLances;
    const lugar = p.s[0].dupla!.mesa!.maoAtual!.assentoDaVez;
    p.s[0].receber({ t: 'peco', n, l: { tipo: 'jogar', lugar: lugar === 2 ? 0 : lugar, k: 0 } });
    p.s[0].receber({ t: 'peco', n, l: { tipo: 'encerrar' } });
    p.s[0].proximo();
    expect(p.s[0].dupla!.quantosLances).toBe(n);
  });

  it('outra corrida espera a escolha nova do parceiro, e não usa a da corrida velha', () => {
    for (const antes of [0, 1] as const) {
      const p = doisAparelhos(5);
      comecar(p);
      p.s[antes].outraCorrida();
      p.entregar();
      p.s[antes].escolherBaralho('miudo');
      p.entregar();
      expect(p.s[antes].dupla).toBeNull();
      const outro = p.s[1 - antes]!;
      outro.outraCorrida();
      p.entregar();
      expect(outro.baralhoDoParceiro).toBe('miudo');
      expect(outro.dupla).toBeNull();
      outro.escolherBaralho('normal');
      p.entregar();
      expect(p.s[antes].corrida.baralhoDeSaida).toBe('miudo');
      expect(outro.corrida.baralhoDeSaida).toBe('normal');
      iguais(p);
    }
  });

  it('a mesma dupla pode começar outra corrida', () => {
    const p = doisAparelhos(5);
    comecar(p);
    p.s.forEach((x) => x.outraCorrida());
    p.entregar();
    (p.s[0] as unknown as { semear: () => number }).semear = () => 99;
    p.s[1].escolherBaralho('miudo');
    p.s[0].escolherBaralho('normal');
    p.entregar();
    expect(p.s[1].dupla!.semente).toBe(99);
    expect(p.s[1].corrida.baralhoDeSaida).toBe('miudo');
  });
});
