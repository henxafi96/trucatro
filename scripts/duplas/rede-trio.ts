// Tenta quebrar a sala e a sessão do trio: mensagens atrasadas, telas em ritmos diferentes, toque duplo, quedas de um
// ou dos dois convidados que cada lado percebe em momentos diferentes, e jogos fechados e reabertos do save.
// A sala de três é a de verdade (`SalaTrio`); só a ligação de dois aparelhos (`Sala`) é de mentira.
// Rode com: npx tsx scripts/duplas/rede-trio.ts [corridas] [semente inicial] [calma]   (calma = sem quedas nem toque duplo)

import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import type { EstadoSala, MotivoFechada, OpcoesSala } from '../../src/rede/sala';
import { type AbrirSala, type AparelhosDoTrio, SalaTrio } from '../../src/rede/sala-trio';
import { type MsgDupla, SessaoDupla } from '../../src/rede/sessao-dupla';
import { type AssentoJogador, type DadosDupla, type LanceDupla, Testa, aleatorioComSemente } from '../../src/regras';

export type Soma = Record<string, number>;
type Marcado = LanceDupla & { toque?: string };
interface Fio { para: [string[], string[]] }

/** Uma ponta de uma ligação de dois aparelhos. */
class Ponta {
  estado: EstadoSala = 'abrindo';
  fio: Fio | null = null;
  /** Do anfitrião: o aparelho que ocupa a vaga. */
  dono: string | null = null;
  constructor(readonly o: OpcoesSala<unknown>, readonly codigo: string, readonly aparelho: number) {}
  get eu(): string {
    return `aparelho-${this.aparelho}`;
  }
  get aparelhoDoConvidado(): string | null {
    return this.dono;
  }
  /** As mesmas regras de `Sala.aceita`. */
  aceita(quem: string): boolean {
    const { dono, outros = [] } = this.o.reserva ?? {};
    return quem === dono || (!outros.includes(quem) && (this.dono === null || this.dono === quem));
  }
  get lado(): 0 | 1 {
    return this.o.anfitriao ? 0 : 1;
  }
  get nome(): string {
    return `${this.o.modo}-${this.codigo}`;
  }
  mudar(e: EstadoSala, motivo?: MotivoFechada): void {
    if (this.estado === e || this.estado === 'fechada') return;
    this.estado = e;
    this.o.aoMudar(e, motivo);
  }
  enviar(m: unknown): boolean {
    if (this.estado !== 'ligada') return false;
    this.fio?.para[1 - this.lado]!.push(JSON.stringify(m));
    return true;
  }
  fechar(): void {
    this.estado = 'fechada';
  }
}

export function atacarTrio(semente: number, o: { quedas: boolean; toqueDuplo: boolean }, conta: Soma): string[] {
  const rnd = aleatorioComSemente(semente * 37 + 11);
  const n = (k: number) => Math.floor(rnd() * k);
  const mais = (k: string) => (conta[k] = (conta[k] ?? 0) + 1);
  const problemas = new Set<string>();
  const salvos: (DadosDupla | null)[] = [null, null, null];
  /** O lugar vai junto no save: quem volta pelo código ainda não sabe o dele. */
  const lugares: AssentoJogador[] = [0, 2, 2];
  /** Os aparelhos que o save do anfitrião guarda junto com a corrida. */
  let aparelhos: AparelhosDoTrio | undefined;
  let pontas: Ponta[] = [];
  const s: SessaoDupla[] = [];
  const salas: SalaTrio<MsgDupla>[] = [];
  const CODIGO = '1234';
  let toque = 0;
  const vistos = new Set<string>();

  const abrir = (i: number, dados: DadosDupla | null, lugar: AssentoJogador | null) => {
    const x = new SessaoDupla(lugar ?? 2, (d) => {
      salvos[i] = d && (JSON.parse(JSON.stringify(d)) as DadosDupla);
      if (d) lugares[i] = x.lugar;
      if (i === 0) aparelhos = d ? salas[0]?.aparelhos : undefined;
    }, () => semente, 3);
    if (dados) x.retomar(JSON.parse(JSON.stringify(dados)) as DadosDupla);
    x.aoAvisar = (a) => a.t === 'versao' && problemas.add('avisou versões diferentes sem ser');
    s[i] = x;
    const fabrica = (<M>(op: OpcoesSala<M>) => {
      const p = new Ponta(op as OpcoesSala<unknown>, op.codigo ?? CODIGO, i);
      pontas.push(p);
      return p;
    }) as unknown as AbrirSala;
    const sala: SalaTrio<MsgDupla> = new SalaTrio<MsgDupla>({
      lugar, codigo: i === 0 && !dados ? undefined : CODIGO, voltando: !!dados, aparelhos: dados && i === 0 ? aparelhos : undefined, abrir: fabrica,
      aoSentar: (l) => { if (!x.dupla) x.sentarEm(l); },
      aoReceber: (m, de) => x.receber(m, de),
      aoMudar: (e) => {
        if (e === 'fechada') problemas.add('a sala fechou sozinha');
        x.ligacaoMudou();
      },
    });
    x.canal = sala;
    salas[i] = sala;
  };

  /** Uma ponta sem ligação tenta de novo; o anfitrião só abre a vaga. */
  const religar = () => {
    const p = pontas[n(pontas.length)];
    if (!p || p.estado === 'fechada') return;
    // Quem perdeu o fio e ainda não sabe: percebe agora.
    if (p.estado === 'ligada') {
      if (!p.fio) p.mudar('caiu');
      return;
    }
    if (p.o.anfitriao) return p.mudar(p.dono === null ? 'esperando' : 'caiu');
    const dona = pontas.find((d) => d.o.anfitriao && d.nome === p.nome && d.estado !== 'fechada');
    if (!dona || dona.estado === 'abrindo') return p.o.voltando || p.dono !== null ? p.mudar('caiu') : undefined;
    if (!dona.aceita(p.eu)) {
      // Como na de verdade: a ligação abre só para dizer que está cheia.
      p.mudar('ligada');
      return p.mudar('fechada', 'cheia');
    }
    const antiga = dona.fio && pontas.find((q) => q !== dona && q.fio === dona.fio);
    if (antiga) {
      antiga.fio = null;
      if (dona.dono !== p.eu) antiga.mudar('fechada', 'cheia');
    }
    dona.dono = p.eu;
    p.dono = p.eu;
    const fio: Fio = { para: [[], []] };
    dona.fio = fio;
    p.fio = fio;
    if (dona.estado === 'ligada') dona.mudar('caiu');
    dona.mudar('ligada');
    p.mudar('ligada');
  };
  const cortar = (f: Fio) => {
    for (const p of pontas) if (p.fio === f) p.fio = null;
  };
  const cair = () => {
    const fios = [...new Set(pontas.flatMap((p) => (p.fio && p.estado === 'ligada' ? [p.fio] : [])))];
    if (!fios.length) return;
    const dois = fios.length === 2 && !n(3);
    mais(dois ? 'quedas dos dois convidados juntos' : 'quedas de um convidado');
    for (const f of dois ? fios : [fios[n(fios.length)]!]) cortar(f);
  };
  const reabrir = (i: number) => {
    // Às vezes o convidado digita o código em vez de tocar em "Continuar".
    const pelaSala = i > 0 && !!salvos[i] && !n(5);
    if (pelaSala) mais('convidado voltou pelo código, com a corrida salva');
    const d = pelaSala ? null : salvos[i];
    // Sem corrida não há save: o convidado entra de novo com o código. O anfitrião teria de abrir outra sala.
    if (!d && !pelaSala && (i === 0 || s[i]!.dupla)) return;
    if (!d && !pelaSala) mais('convidado fechou o jogo antes de a corrida começar');
    else if (d) mais(i === 0 ? 'anfitrião fechou e reabriu' : 'convidado fechou e reabriu');
    const lugar = d ? lugares[i]! : null;
    for (const p of pontas) if (p.aparelho === i) {
      if (p.fio) cortar(p.fio);
      p.estado = 'fechada';
    }
    pontas = pontas.filter((p) => p.aparelho !== i);
    abrir(i, d ?? null, lugar);
  };

  const agir = (i: number) => {
    const x = s[i]!;
    const d = x.dupla;
    if (!d) {
      if (x.ligada && (!x.meuBaralho ? !n(4) : !n(12))) x.escolherBaralho((['normal', 'florido', 'miudo'] as const)[n(3)]!);
      return;
    }
    if (d.fim) return;
    if (!d.mesa) {
      const c = x.corrida;
      if (c.fase === 'recompensa') c.irAoBolicho();
      else if (c.fase === 'prenda' && !c.malaAberta) c.escolherPrenda(n(3));
      else if (c.malaAberta) c.escolherDaMala(c.podeEscolherDaMala(0) ? 0 : undefined);
      else if (c.fase === 'bolicho') {
        const k = n(c.oferta.length);
        if (c.podeComprar(k)) c.comprar(k);
        else c.seguir();
      } else if (c.fase === 'mesa') {
        if (d.prontos && x.meuQuer === null) return x.querer(n(8) ? 'sentar' : 'pular');
        if (x.meuQuer && !n(6)) return x.querer(x.meuQuer === 'pular' || !c.podePular ? 'sentar' : 'pular');
        return;
      }
      return x.mudeiMinhaCorrida();
    }
    const mao = d.mesa.maoAtual ?? d.mesa.testaAtual;
    if (!mao || mao.terminada) return x.seguir();
    const pedir = (l: LanceDupla) => {
      const marcado: Marcado = { ...l, toque: `${i}:${++toque}` };
      x.pedir(marcado);
      if (o.toqueDuplo && !n(8)) {
        x.pedir({ ...marcado });
        mais('toques duplos');
      }
    };
    if (x.parceiroQuerBaralho) return x.responderBaralho(!!n(3));
    if (x.preparando) {
      if (x.estouPronto) return x.adversarioDaVez !== null ? x.jogarAdversario() : undefined;
      if (!n(3) && d.mesa.lugares[i]!.podeTrocar() && !x.esperandoResposta) return pedir({ tipo: 'mate', lugar: x.lugar, cartas: [n(3)] });
      return x.ficarPronto();
    }
    if (x.adversarioDaVez !== null && n(2)) return x.jogarAdversario();
    if (!mao.decidem.includes(x.lugar) || x.esperandoResposta || x.esperandoBaralho) return;
    const acoes = mao.acoesValidas(x.lugar);
    const a = acoes[n(acoes.length)]!;
    if (a.tipo === 'ir_ao_baralho') {
      if (n(2)) return;
      mais(mao instanceof Testa ? 'baralho na testa' : 'pedidos de baralho');
      return x.pedirBaralho();
    }
    mais(mao instanceof Testa ? 'toques na testa' : 'toques na mão de seis');
    pedir(x.lanceDaAcao(x.lugar, a));
  };
  const entregar = (i: number) => {
    const minhas = pontas.filter((p) => p.aparelho === i && p.fio && p.estado === 'ligada' && p.fio.para[p.lado]!.length);
    const p = minhas[n(minhas.length)];
    const m = p?.fio!.para[p.lado]!.shift();
    if (m) p!.o.aoReceber(JSON.parse(m));
  };
  const olhar = (i: number) => {
    const l = s[i]!.proximo()?.lance as Marcado | undefined;
    if (i !== 0 || !l?.toque) return;
    if (vistos.has(l.toque)) problemas.add(`um toque valeu duas vezes (${l.tipo})`);
    vistos.add(l.toque);
  };

  abrir(0, null, 0);
  abrir(1, null, null);
  abrir(2, null, null);
  const marca = () => s.map((x) => (x.dupla ? `${x.dupla.etapa}/${x.dupla.quantosLances}/${x.corrida.fase}/${x.corrida.pila}/${x.corrida.oferta.length}` : '-')).join(' ');
  let ultima = '';
  let parado = 0;
  for (let passo = 0; passo < 100000; passo++) {
    const i = n(3);
    const calmo = parado > 200;
    const escolhendo = s.some((x) => !x.dupla);
    if (!n(12)) religar();
    else if (o.quedas && !calmo && escolhendo && !n(25)) {
      mais('quedas na escolha do baralho');
      cair();
    } else if (o.quedas && !calmo && escolhendo && !n(60)) reabrir(1 + n(2));
    else if (o.quedas && !calmo && s.every((x) => x.dupla) && !n(220)) cair();
    else if (o.quedas && !calmo && !n(1200)) {
      reabrir(i);
      // Às vezes dois fecham o jogo juntos.
      if (!n(3)) reabrir((i + 1) % 3);
    } else {
      const q = n(3);
      if (q === 0) entregar(i);
      else if (q === 1) olhar(i);
      else agir(i);
    }
    const agora = marca();
    parado = agora === ultima ? parado + 1 : 0;
    ultima = agora;
    if (s.every((x) => x.dupla?.fim)) {
      mais('corridas até o fim');
      break;
    }
    if (parado > 2500) {
      const motivo = s.some((x) => !x.dupla) ? (s.some((x) => x.dupla) ? 'com um lado sem corrida' : 'antes de começar') : s.some((x) => x.dupla!.fim) ? 'com a corrida acabada para um lado' : !s.every((x) => x.ligada) ? 'sem religar' : s.some((x) => x.esperandoBaralho) ? 'esperando o sim do baralho' : s.some((x) => x.esperandoResposta) ? 'esperando resposta de um pedido' : s[0]!.dupla!.mesa ? 'na mesa' : 'fora da mesa';
      problemas.add(`travou ${motivo}`);
      conta[`ex. travou ${motivo}: ${semente} ${marca()} | ${s.map((x, k) => `${x.lugar} ${salas[k]!.estado} pontas ${pontas.filter((p) => p.aparelho === k).map((p) => `${p.nome}:${p.estado}`)} quer ${x.meuQuer} pronto ${x.estouPronto}/${x.parceiroPronto} segui ${x.jaSegui}/${x.parceiroJaSeguiu} resp ${x.esperandoResposta} bar ${x.esperandoBaralho}`).join(' || ')}`] = 1;
      break;
    }
  }
  const todos = s.map((x) => x.dupla && JSON.stringify(x.dupla.paraDados()));
  for (let k = 0; k < 3000; k++) {
    if (!n(4)) religar();
    entregar(k % 3);
    olhar(k % 3);
  }
  const fim = s.map((x) => x.dupla && JSON.stringify(x.dupla.paraDados()));
  if (todos.every(Boolean) && fim.some((x) => x !== fim[0])) problemas.add('aparelhos diferentes no fim');
  return [...problemas];
}

function rodar(de: number, ate: number, passo: number, o: { quedas: boolean; toqueDuplo: boolean }) {
  const conta: Soma = {};
  for (let k = de; k < ate; k += passo) {
    let r: string[];
    try {
      r = atacarTrio(k, o, conta);
    } catch (e) {
      r = [`erro: ${String((e as Error).stack).split('\n').slice(0, 4).join(' ')}`];
    }
    for (const p of r) {
      conta[`PROBLEMA ${p}`] = (conta[`PROBLEMA ${p}`] ?? 0) + 1;
      conta[`ex. ${p}: semente ${k}`] = 1;
    }
  }
  return conta;
}

if (process.argv[1]?.endsWith('rede-trio.ts')) {
  if (!isMainThread) parentPort!.postMessage(rodar(workerData.de, workerData.ate, workerData.passo, workerData.o));
  else {
    const N = Number(process.argv[2] ?? 200);
    const s0 = Number(process.argv[3] ?? 1);
    const calma = process.argv[4] === 'calma';
    const o = { quedas: !calma, toqueDuplo: !calma };
    const k = Math.min(availableParallelism(), N);
    const partes = await Promise.all(Array.from({ length: k }, (_, i) => new Promise<Soma>((ok, erro) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { de: s0 + i, ate: s0 + N, passo: k, o }, argv: process.argv.slice(2) });
      w.on('message', ok);
      w.on('error', erro);
    })));
    const t: Soma = {};
    for (const p of partes) for (const [c, v] of Object.entries(p)) t[c] = (t[c] ?? 0) + v;
    console.log(`${N} partidas${calma ? ' sem quedas' : ''}`);
    for (const [c, v] of Object.entries(t).sort()) if (!c.startsWith('ex. ')) console.log(`  ${c}: ${v}`);
    const exemplos = new Map<string, string[]>();
    for (const c of Object.keys(t)) if (c.startsWith('ex. ')) {
      const p = c.slice(4).split(':')[0]!;
      exemplos.set(p, [...(exemplos.get(p) ?? []), c.slice(4)]);
    }
    for (const xs of exemplos.values()) for (const x of xs.slice(0, 2)) console.log('  ·', x.slice(0, 900));
  }
}
