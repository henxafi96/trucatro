import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessaoEquipes } from '../src/jogo/sessao-equipes';
import type { EquipesSalvas } from '../src/jogo/salvar-versus';
import { type Acao, MaoDupla, type Roda, Testa, aleatorioComSemente, equipeDe } from '../src/regras';
import { type Falsa, RedeFalsa } from './rede-falsa';

afterEach(() => vi.useRealTimers());

function reunir(n: Roda, rede = new RedeFalsa()) {
  const casa = new SessaoEquipes({ n, anfitriao: true }, rede.abrirDe('p0'));
  rede.entregar();
  const todos = [casa];
  for (let i = 1; i < n; i++) {
    todos.push(new SessaoEquipes({ n, anfitriao: false, codigo: casa.sala.codigo }, rede.abrirDe(`p${i}`)));
    rede.entregar();
  }
  return { rede, todos, casa };
}
const ligacaoDe = (casa: SessaoEquipes, p: number) => (casa.sala as unknown as { ligacoes: Map<number, Falsa> }).ligacoes.get(p)!;

function iguais(todos: SessaoEquipes[]) {
  const [a, ...outros] = todos.map((s) => s.equipes.fotografia());
  for (const o of outros) expect(o).toEqual(a);
}

const umaCarta = (acoes: Acao[]) => acoes.find((x) => x.tipo === 'jogar')!;

describe('sala de espera das equipes', () => {
  for (const n of [4, 6] as const) {
    it(`${n} aparelhos entram com um código, cada um num lugar, e só o anfitrião começa`, () => {
      const { rede, todos, casa } = reunir(n);
      expect(todos.map((s) => s.sala.estado)).toEqual(todos.map(() => 'ligada'));
      expect(todos.map((s) => s.equipes.eu)).toEqual(todos.map((_, i) => i));
      expect(casa.equipes.completa).toBe(true);
      iguais(todos);
      const demais = new SessaoEquipes({ n, anfitriao: false, codigo: casa.sala.codigo }, rede.abrirDe('demais'));
      rede.entregar();
      expect(demais.sala.estado).toBe('fechada');
      todos[1]!.equipes.comecar();
      rede.entregar();
      expect(casa.equipes.luta).toBeNull();
      casa.equipes.comecar();
      rede.entregar();
      expect(todos.every((s) => s.equipes.luta)).toBe(true);
      iguais(todos);
    });
  }

  it('entrar todos ao mesmo tempo também dá um lugar para cada um', () => {
    const rede = new RedeFalsa();
    const casa = new SessaoEquipes({ n: 6, anfitriao: true }, rede.abrirDe());
    rede.entregar();
    const outros = [1, 2, 3, 4, 5].map(() => new SessaoEquipes({ n: 6, anfitriao: false, codigo: casa.sala.codigo }, rede.abrirDe()));
    rede.entregar();
    expect(outros.map((s) => s.equipes.eu).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(casa.equipes.completa).toBe(true);
  });

  it('trocar de lugar muda as equipes para todos, e não vale depois de começar', () => {
    const { rede, todos, casa } = reunir(4);
    todos[1]!.equipes.trocarCom(2);
    rede.entregar();
    expect(casa.equipes.estado.mesa).toEqual([0, 2, 1, 3]);
    expect(todos.map((s) => s.equipes.minhaEquipe)).toEqual([0, 0, 1, 1]);
    iguais(todos);
    casa.equipes.comecar();
    rede.entregar();
    todos[1]!.equipes.trocarCom(3);
    rede.entregar();
    expect(casa.equipes.estado.mesa).toEqual([0, 2, 1, 3]);
  });

  it('quem sai antes de começar deixa o lugar vago para outro', () => {
    const { rede, todos, casa } = reunir(4);
    todos[2]!.sair();
    rede.entregar();
    expect(casa.sala.estado).toBe('esperando');
    expect(casa.equipes.completa).toBe(false);
    expect(todos[1]!.equipes.estado.perfis[2]).toBeNull();
    casa.equipes.comecar();
    expect(casa.equipes.luta).toBeNull();
    const novo = new SessaoEquipes({ n: 4, anfitriao: false, codigo: casa.sala.codigo }, rede.abrirDe('novo'));
    rede.entregar();
    expect(novo.equipes.eu).toBe(2);
    expect(casa.equipes.completa).toBe(true);
  });

  it('quem cai antes de começar volta com o nome, ou perde o lugar depois de um tempo', () => {
    vi.useFakeTimers();
    const { rede, todos, casa } = reunir(4);
    const l = ligacaoDe(casa, 3);
    const convidado = l.outro!;
    l.cair();
    rede.entregar();
    expect(casa.equipes.completa).toBe(false);
    rede.ligar(convidado);
    rede.entregar();
    expect(casa.equipes.completa).toBe(true);
    iguais(todos);
    ligacaoDe(casa, 3).cair();
    vi.advanceTimersByTime(20000);
    rede.entregar();
    const novo = new SessaoEquipes({ n: 4, anfitriao: false, codigo: casa.sala.codigo }, rede.abrirDe('novo'));
    rede.entregar();
    expect(novo.equipes.eu).toBe(3);
    expect(casa.equipes.completa).toBe(true);
  });
});

describe('luta entre equipes em vários aparelhos', () => {
  const comecar = (n: Roda) => {
    const t = reunir(n);
    t.casa.equipes.comecar();
    t.rede.entregar();
    return { ...t, noLugar: (a: number) => t.todos.find((s) => s.equipes.meuLugar === a)! };
  };

  it('só vale o lance de quem está na vez', () => {
    const { rede, todos, casa, noLugar } = comecar(4);
    const vez = casa.equipes.luta!.decidem[0]!;
    const fora = noLugar((vez + 1) % 4);
    const carta = (casa.equipes.luta!.mao as MaoDupla).cartasNaMao(fora.equipes.meuLugar)[0]!;
    fora.equipes.jogar({ tipo: 'jogar', carta });
    rede.entregar();
    expect(casa.equipes.luta!.lances).toHaveLength(0);
    const certo = noLugar(vez).equipes;
    certo.jogar(umaCarta(casa.equipes.luta!.acoesValidas(vez)));
    rede.entregar();
    expect(certo.esperandoConfirmacao).toBe(false);
    expect(casa.equipes.luta!.lances).toHaveLength(1);
    iguais(todos);
  });

  it('dois parceiros respondem juntos ao canto: vale o que o anfitrião recebeu primeiro', () => {
    const { rede, todos, casa, noLugar } = comecar(4);
    const vez = casa.equipes.luta!.decidem[0]!;
    noLugar(vez).equipes.jogar({ tipo: 'cantar', canto: 'truco' });
    rede.entregar();
    const quem = casa.equipes.luta!.decidem.filter((a) => casa.equipes.luta!.ehValida(a, { tipo: 'nao_quero' }));
    noLugar(quem[0]!).equipes.jogar({ tipo: 'quero' });
    if (quem[1] !== undefined) noLugar(quem[1]).equipes.jogar({ tipo: 'nao_quero' });
    rede.entregar();
    expect(casa.equipes.luta!.lances).toHaveLength(2);
    expect(todos.every((s) => !s.equipes.esperandoConfirmacao)).toBe(true);
    iguais(todos);
  });

  it('ir ao baralho pede o sim de todos os parceiros', () => {
    const { rede, casa, noLugar, todos } = comecar(4);
    const vez = casa.equipes.luta!.decidem[0]!;
    const eu = noLugar(vez).equipes;
    const parceiro = noLugar((vez + 2) % 4).equipes;
    eu.pedirBaralho(false);
    rede.entregar();
    expect(eu.esperandoBaralho).toBe(true);
    expect(todos.filter((s) => s.equipes.pedidoDeBaralho).map((s) => s.equipes)).toEqual([parceiro]);
    parceiro.responderBaralho(false);
    rede.entregar();
    expect(eu.esperandoBaralho).toBe(false);
    expect(casa.equipes.luta!.lances).toHaveLength(0);
    eu.pedirBaralho(false);
    rede.entregar();
    parceiro.responderBaralho(true);
    rede.entregar();
    expect(casa.equipes.luta!.lances.map((l) => l.acao.tipo)).toEqual(['ir_ao_baralho']);
    expect(casa.equipes.luta!.placar[equipeDe(((vez + 1) % 4) as 0 | 1)]).toBe(1);
    iguais(todos);
  });

  it('jogar uma carta desiste do pedido de ir ao baralho', () => {
    const { rede, casa, noLugar } = comecar(4);
    const vez = casa.equipes.luta!.decidem[0]!;
    const parceiro = noLugar((vez + 2) % 4).equipes;
    noLugar(vez).equipes.pedirBaralho(false);
    rede.entregar();
    noLugar(vez).equipes.jogar(umaCarta(casa.equipes.luta!.acoesValidas(vez)));
    rede.entregar();
    expect(parceiro.pedidoDeBaralho).toBeNull();
    parceiro.responderBaralho(true);
    rede.entregar();
    expect(casa.equipes.luta!.lances).toHaveLength(1);
  });

  it('recado só chega aos parceiros', () => {
    const { rede, todos } = comecar(6);
    const ouviram: number[] = [];
    todos.forEach((s, i) => s.ouvir({ aoTrocarLuta() {}, aoLance() {}, aoMudar() {}, aoEstado() {}, aoRecusarBaralho() {}, aoFala() {}, aoRecado: () => ouviram.push(i) }));
    todos[1]!.equipes.mandarRecado(2);
    rede.entregar();
    expect(ouviram.sort()).toEqual([3, 5]);
  });

  it('fala chega a todos os outros, dizendo de quem é', () => {
    const { rede, todos } = comecar(6);
    const ouviram: [number, number, number][] = [];
    todos.forEach((s, i) => s.ouvir({ aoTrocarLuta() {}, aoLance() {}, aoMudar() {}, aoEstado() {}, aoRecusarBaralho() {}, aoRecado() {}, aoFala: (de, f) => ouviram.push([i, de, f]) }));
    const de = todos[1]!.equipes.meuLugar;
    todos[1]!.equipes.falar(3);
    rede.entregar();
    expect(ouviram.sort()).toEqual([0, 2, 3, 4, 5].map((i) => [i, de, 3]));
  });

  for (const n of [4, 6] as const) {
    it(`${n} aparelhos: lutas inteiras com mensagens atrasadas, quedas e revanche terminam iguais em todos`, () => {
      for (let rodada = 1; rodada <= 12; rodada++) {
        const sorte = aleatorioComSemente(rodada * 31 + n);
        const { rede, todos, casa } = comecar(n);
        let testas = 0;
        const caidas: Falsa[] = [];
        for (let k = 0; casa.equipes.luta!.vencedor === null; k++) {
          if (k > 60000) throw new Error('A luta travou.');
          const x = sorte();
          if (x < 0.6 && rede.fila.length) rede.fila.shift()!();
          else if (x < 0.603 && !caidas.length) {
            const l = ligacaoDe(casa, 1 + Math.floor(sorte() * (n - 1)));
            if (l.estado === 'ligada') {
              caidas.push(l.outro!);
              l.cair();
            }
          } else if (x < 0.62 && caidas.length) rede.ligar(caidas.pop()!);
          else {
            const s = todos[Math.floor(sorte() * n)]!;
            const { equipes } = s;
            const l = equipes.luta!;
            if (!s.ligada || equipes.esperandoConfirmacao || l.vencedor !== null) continue;
            if (l.mao.terminada) l.proximaMao();
            if (l.mao instanceof Testa) testas++;
            const acoes = l.acoesValidas(equipes.meuLugar);
            if (!acoes.length) continue;
            const cartas = acoes.filter((a) => a.tipo === 'jogar');
            const opcoes = cartas.length && sorte() < 0.7 ? cartas : acoes;
            equipes.jogar(opcoes[Math.floor(sorte() * opcoes.length)]!);
          }
        }
        while (caidas.length) rede.ligar(caidas.pop()!);
        rede.entregar();
        iguais(todos);
        expect(testas > 0).toBe(n === 6);
        const antes = casa.equipes.placarDaSala;
        todos.forEach((s) => s.equipes.pedirRevanche());
        rede.entregar();
        expect(casa.equipes.luta!.lances).toHaveLength(0);
        expect(casa.equipes.estado.vitorias).toEqual(antes);
        iguais(todos);
      }
    }, 40_000);
  }

  it('o anfitrião fecha o jogo e reabre a sala: a luta segue de onde parou', () => {
    const { rede, casa, todos, noLugar } = comecar(4);
    for (let k = 0; k < 5; k++) {
      const vez = casa.equipes.luta!.decidem[0]!;
      noLugar(vez).equipes.jogar(umaCarta(casa.equipes.luta!.acoesValidas(vez)));
      rede.entregar();
    }
    const salva: EquipesSalvas = { n: 4, codigo: casa.sala.codigo, anfitriao: true, eu: 0, aparelhos: casa.sala.aparelhos, estado: casa.equipes.fotografia() };
    const antigas = [1, 2, 3].map((p) => ligacaoDe(casa, p));
    const convidados = antigas.map((l) => l.outro!);
    antigas.forEach((l) => l.cair());
    const volta = new SessaoEquipes({ n: 4, anfitriao: true, salva: JSON.parse(JSON.stringify(salva)) }, rede.abrirDe('p0'));
    rede.entregar();
    convidados.forEach((c) => rede.ligar(c));
    rede.entregar();
    const agora = [volta, ...todos.slice(1)];
    expect(agora.map((s) => s.sala.estado)).toEqual(['ligada', 'ligada', 'ligada', 'ligada']);
    expect(volta.equipes.luta!.lances).toHaveLength(5);
    iguais(agora);
  });

  it('o convidado que fecha o jogo volta ao mesmo lugar, pelo salvo ou pelo código', () => {
    const { rede, casa, todos } = comecar(4);
    ligacaoDe(casa, 2).cair();
    rede.entregar();
    const salva: EquipesSalvas = { n: 4, codigo: casa.sala.codigo, anfitriao: false, eu: 2, estado: null };
    const volta = new SessaoEquipes({ n: 4, anfitriao: false, salva }, rede.abrirDe('p2'));
    rede.entregar();
    iguais([casa, todos[1]!, volta, todos[3]!]);
    ligacaoDe(casa, 3).cair();
    rede.entregar();
    const peloCodigo = new SessaoEquipes({ n: 4, anfitriao: false, codigo: casa.sala.codigo }, rede.abrirDe('p3'));
    rede.entregar();
    expect(peloCodigo.equipes.eu).toBe(3);
    iguais([casa, todos[1]!, volta, peloCodigo]);
  });

  it('depois da luta, o anfitrião pode voltar à sala para mudar as equipes', () => {
    const { rede, casa, todos, noLugar } = comecar(4);
    while (casa.equipes.luta!.vencedor === null) {
      const l = casa.equipes.luta!;
      if (l.mao.terminada) l.proximaMao();
      const vez = l.decidem[0]!;
      noLugar(vez).equipes.jogar(umaCarta(l.acoesValidas(vez)) ?? { tipo: 'quero' });
      rede.entregar();
    }
    casa.equipes.mudarEquipes();
    rede.entregar();
    expect(todos.every((s) => s.equipes.luta === null)).toBe(true);
    todos[3]!.equipes.trocarCom(0);
    rede.entregar();
    expect(casa.equipes.estado.mesa).toEqual([3, 1, 2, 0]);
    casa.equipes.comecar();
    rede.entregar();
    expect(todos.every((s) => s.equipes.luta !== null)).toBe(true);
    iguais(todos);
  });
});
