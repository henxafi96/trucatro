import { describe, expect, it } from 'vitest';
import type { EstadoSala, MotivoFechada, OpcoesSala } from '../src/rede/sala';
import { type AbrirSala, SalaTrio } from '../src/rede/sala-trio';
import { type MsgDupla, SessaoDupla } from '../src/rede/sessao-dupla';
import { type AssentoJogador, aleatorioComSemente, chaveAcao } from '../src/regras';

/** Salas de dois de mentira: um anfitrião e um convidado por modo e código; as mensagens esperam em `fila`. */
class RedeFalsa {
  readonly fila: (() => void)[] = [];
  private readonly donas = new Map<string, Falsa>();
  private sorteio = 1000;
  readonly abrir = (<M>(o: OpcoesSala<M>) => new Falsa(this, o as OpcoesSala<unknown>)) as unknown as AbrirSala;

  codigo() {
    return String(++this.sorteio);
  }
  registrar(f: Falsa) {
    if (f.o.anfitriao) this.donas.set(f.nome, f);
    this.fila.push(() => (f.o.anfitriao ? f.mudar('esperando') : this.ligar(f)));
  }
  ligar(f: Falsa) {
    const dona = this.donas.get(f.nome);
    if (!dona || dona.estado === 'fechada') return f.mudar('fechada', 'nao_existe');
    if (dona.outro && dona.outro !== f) return f.mudar('fechada', 'cheia');
    dona.outro = f;
    f.outro = dona;
    dona.mudar('ligada');
    f.mudar('ligada');
  }
  entregar() {
    while (this.fila.length) this.fila.shift()!();
  }
}
class Falsa {
  estado: EstadoSala = 'abrindo';
  outro: Falsa | null = null;
  readonly codigo: string;
  constructor(
    readonly rede: RedeFalsa,
    readonly o: OpcoesSala<unknown>,
  ) {
    this.codigo = o.codigo ?? rede.codigo();
    rede.registrar(this);
  }
  get nome() {
    return `${this.o.modo}-${this.codigo}`;
  }
  mudar(e: EstadoSala, motivo?: MotivoFechada) {
    if (this.estado === e || this.estado === 'fechada') return;
    this.estado = e;
    this.o.aoMudar(e, motivo);
  }
  enviar(m: unknown) {
    if (this.estado !== 'ligada') return false;
    const [texto, para] = [JSON.stringify(m), this.outro!];
    this.rede.fila.push(() => para.estado === 'ligada' && para.o.aoReceber(JSON.parse(texto)));
    return true;
  }
  fechar() {
    const outro = this.outro;
    this.estado = 'fechada';
    this.rede.fila.push(() => outro?.mudar('fechada', 'saiu'));
  }
  cair() {
    this.mudar('caiu');
    this.outro?.mudar('caiu');
  }
}

interface Aparelho {
  sala: SalaTrio<MsgDupla>;
  sessao: SessaoDupla | null;
}
function aparelho(rede: RedeFalsa, lugar: AssentoJogador | null, codigo?: string): Aparelho {
  const a: Aparelho = { sala: null!, sessao: null };
  const sentar = (l: AssentoJogador) => {
    let n = 7;
    a.sessao = new SessaoDupla(l, () => {}, () => n++, 3);
  };
  if (lugar !== null) sentar(lugar);
  a.sala = new SalaTrio<MsgDupla>({
    lugar,
    codigo,
    abrir: rede.abrir,
    aoSentar: (l) => {
      sentar(l);
      a.sessao!.canal = a.sala;
    },
    aoReceber: (m, de) => a.sessao!.receber(m, de),
    aoMudar: () => a.sessao?.ligacaoMudou(),
  });
  if (a.sessao) a.sessao.canal = a.sala;
  return a;
}
function tresAparelhos() {
  const rede = new RedeFalsa();
  const a = aparelho(rede, 0);
  rede.entregar();
  const b = aparelho(rede, null, a.sala.codigo);
  rede.entregar();
  const c = aparelho(rede, null, a.sala.codigo);
  rede.entregar();
  const todos = [a, b, c];
  const s = () => todos.map((x) => x.sessao!);
  /** As telas mostram tudo o que há para mostrar. */
  const mostrar = () => {
    for (let andou = true; andou; ) {
      andou = false;
      for (const x of s()) while (x.proximo()) andou = true;
      if (rede.fila.length) andou = true;
      rede.entregar();
    }
  };
  return { rede, todos, s, mostrar };
}
type Trio = ReturnType<typeof tresAparelhos>;
const iguais = (t: Trio) => {
  const [a, b, c] = t.s().map((x) => JSON.stringify(x.dupla!.paraDados()));
  expect(b).toBe(a);
  expect(c).toBe(a);
};
function sentar(t: Trio) {
  (['normal', 'florido', 'miudo'] as const).forEach((id, i) => {
    t.s()[i]!.escolherBaralho(id);
    t.rede.entregar();
  });
  for (const x of t.s()) x.querer('sentar');
  t.rede.entregar();
  for (const x of t.s()) x.seguir();
  t.mostrar();
}

describe('sala de três', () => {
  it('um código só: o segundo e o terceiro acham lugar, e o quarto dá com a sala cheia', () => {
    const rede = new RedeFalsa();
    const a = aparelho(rede, 0);
    rede.entregar();
    expect(a.sala.estado).toBe('esperando');
    const b = aparelho(rede, null, a.sala.codigo);
    rede.entregar();
    expect([a.sala.estado, b.sala.estado]).toEqual(['esperando', 'esperando']);
    expect(a.sala.presentes).toEqual([0, 2]);
    const c = aparelho(rede, null, a.sala.codigo);
    rede.entregar();
    expect([a, b, c].map((x) => [x.sala.lugar, x.sala.estado])).toEqual([[0, 'ligada'], [2, 'ligada'], [4, 'ligada']]);
    const d = aparelho(rede, null, a.sala.codigo);
    rede.entregar();
    expect(d.sala.estado).toBe('fechada');
    expect(a.sala.estado).toBe('ligada');
  });
  it('quem desiste antes de completar deixa o lugar para outro', () => {
    const rede = new RedeFalsa();
    const a = aparelho(rede, 0);
    rede.entregar();
    const b = aparelho(rede, null, a.sala.codigo);
    rede.entregar();
    b.sala.fechar();
    rede.entregar();
    expect(a.sala.estado).toBe('esperando');
    const c = aparelho(rede, null, a.sala.codigo);
    rede.entregar();
    expect(c.sala.lugar).toBe(2);
    aparelho(rede, null, a.sala.codigo);
    rede.entregar();
    expect(a.sala.estado).toBe('ligada');
  });
  it('com a corrida em pé, um que cai para os três', () => {
    const t = tresAparelhos();
    const [a, b, c] = t.todos as [Aparelho, Aparelho, Aparelho];
    const ligacao = (a.sala as unknown as { ligacoes: Map<number, Falsa> }).ligacoes.get(4)!;
    const convidado = ligacao.outro!;
    ligacao.cair();
    t.rede.entregar();
    expect([a, b, c].map((x) => x.sala.estado)).toEqual(['caiu', 'caiu', 'caiu']);
    expect(b.sala.enviar({ t: 'repete' })).toBe(false);
    t.rede.ligar(convidado);
    t.rede.entregar();
    expect([a, b, c].map((x) => x.sala.estado)).toEqual(['ligada', 'ligada', 'ligada']);
  });
});

describe('sessão do trio', () => {
  it('só começa com os três baralhos e só senta com os três de acordo', () => {
    const t = tresAparelhos();
    t.s()[0]!.escolherBaralho('normal');
    t.s()[2]!.escolherBaralho('miudo');
    t.rede.entregar();
    expect(t.s().every((x) => !x.dupla)).toBe(true);
    t.s()[1]!.escolherBaralho('florido');
    t.rede.entregar();
    expect(t.s().map((x) => x.corrida.baralhoDeSaida)).toEqual(['normal', 'florido', 'miudo']);
    t.s()[0]!.querer('sentar');
    t.s()[1]!.querer('sentar');
    t.rede.entregar();
    expect(t.s()[0]!.dupla!.mesa).toBeNull();
    t.s()[2]!.querer('sentar');
    t.rede.entregar();
    expect(t.s().every((x) => !!x.dupla!.mesa)).toBe(true);
    iguais(t);
  });
  it('na testa cada duelo começa com o "pronto" do dono, e pedidos ao mesmo tempo valem todos', () => {
    const t = tresAparelhos();
    sentar(t);
    const mesa = () => t.s()[0]!.dupla!.mesa!;
    expect(mesa().testaAtual).not.toBeNull();
    t.s()[1]!.ficarPronto();
    t.rede.entregar();
    expect(t.s().map((x) => x.preparando)).toEqual([true, false, true]);
    // O anfitrião só faz andar o adversário de quem já está pronto.
    const vez = t.s()[0]!.adversarioDaVez;
    if (vez !== null) expect(vez).toBe(5);
    for (const x of t.s()) x.ficarPronto();
    t.rede.entregar();
    // Os adversários que são mão jogam; depois os três jogadores pedem ao mesmo tempo.
    while (t.s()[0]!.adversarioDaVez !== null) {
      t.s()[0]!.jogarAdversario();
      t.mostrar();
    }
    const antes = mesa().testaAtual!.eventos.length;
    for (const x of t.s()) {
      const acao = x.dupla!.mesa!.testaAtual!.acoesValidas(x.lugar).find((y) => y.tipo === 'jogar' || y.tipo === 'quero')!;
      x.pedir(x.lanceDaAcao(x.lugar, acao));
    }
    t.mostrar();
    const jogaram = mesa().testaAtual!.eventos.slice(antes).filter((e) => (e.tipo === 'jogou' || e.tipo === 'quis') && e.jogador === 0);
    expect(jogaram).toHaveLength(3);
    iguais(t);
  });
  it('joga mesas inteiras com testa, quedas e ida ao baralho, e os três ficam iguais', () => {
    const vistos = { testa: 0, seis: 0, baralho: 0, negado: 0 };
    for (let semente = 1; semente <= 8; semente++) {
      const t = tresAparelhos();
      const rnd = aleatorioComSemente(semente);
      sentar(t);
      const host = t.s()[0]!;
      for (let passo = 0; passo < 3000 && host.dupla!.mesa; passo++) {
        const mesa = host.dupla!.mesa!;
        const mao = mesa.maoAtual ?? mesa.testaAtual;
        if (!mao || mao.terminada) for (const x of t.s()) x.seguir();
        else {
          vistos[mesa.testaAtual ? 'testa' : 'seis']++;
          for (const x of t.s()) x.ficarPronto();
          t.rede.entregar();
          if (host.adversarioDaVez !== null && rnd() < 0.7) host.jogarAdversario();
          else {
            const pode = t.s().filter((x) => mao.decidem.includes(x.lugar));
            const x = pode[Math.floor(rnd() * pode.length)];
            if (x) {
              const acoes = mao.acoesValidas(x.lugar);
              const baralho = acoes.find((y) => y.tipo === 'ir_ao_baralho');
              const acao = baralho && !mesa.testaAtual && rnd() < 0.35 ? baralho : acoes[Math.floor(rnd() * acoes.length)]!;
              if (chaveAcao(acao) !== 'ir_ao_baralho') x.pedir(x.lanceDaAcao(x.lugar, acao));
              else if (mesa.testaAtual) x.pedirBaralho();
              else {
                x.pedirBaralho();
                t.rede.entregar();
                const outros = t.s().filter((y) => y !== x);
                expect(outros.map((y) => y.quemQuerBaralho)).toEqual([x.lugar, x.lugar]);
                const sim = rnd() < 0.5;
                outros[0]!.responderBaralho(true);
                t.rede.entregar();
                expect(x.esperandoBaralho).toBe(true);
                outros[1]!.responderBaralho(sim);
                t.rede.entregar();
                expect(x.esperandoBaralho).toBe(false);
                vistos[sim ? 'baralho' : 'negado']++;
              }
            }
          }
        }
        t.mostrar();
        if (passo % 23 === 22) {
          const ligacao = (t.todos[0]!.sala as unknown as { ligacoes: Map<number, Falsa> }).ligacoes.get(rnd() < 0.5 ? 2 : 4)!;
          const convidado = ligacao.outro!;
          ligacao.cair();
          t.rede.entregar();
          t.rede.ligar(convidado);
          t.mostrar();
        }
        iguais(t);
      }
      expect(host.dupla!.mesa).toBeNull();
    }
    for (const n of Object.values(vistos)) expect(n).toBeGreaterThan(0);
  });
});
