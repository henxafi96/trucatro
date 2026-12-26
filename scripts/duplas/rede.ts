// Tenta quebrar a sessão entre dois aparelhos: mensagens atrasadas, telas em ritmos diferentes, toque duplo,
// quedas que cada lado percebe em momentos diferentes e jogo fechado e reaberto do save.
// Rode com: npx tsx scripts/duplas/rede.ts [corridas] [semente inicial] [calma|insiste]   (calma = sem quedas nem toque duplo;
// insiste = pede o baralho de novo quando a resposta se perde)

import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { type MsgDupla, SessaoDupla } from '../../src/rede/sessao-dupla';
import { type DadosDupla, type LanceDupla, aleatorioComSemente } from '../../src/regras';

export interface OpcoesRede { quedas: boolean; toqueDuplo: boolean; /** A pessoa pede o baralho de novo se a resposta demorar. */ insiste?: boolean }
export type Soma = Record<string, number>;

/** Um lance com a marca do toque que o pediu; o motor ignora a marca e ela viaja junto. */
type Marcado = LanceDupla & { toque?: string };

export function atacarRede(semente: number, o: OpcoesRede, conta: Soma): string[] {
  const rnd = aleatorioComSemente(semente * 31 + 7);
  const n = (k: number) => Math.floor(rnd() * k);
  const mais = (k: string) => (conta[k] = (conta[k] ?? 0) + 1);
  const problemas = new Set<string>();
  const salvos: (DadosDupla | null)[] = [null, null];
  const fio: [string[], string[]] = [[], []]; // o que está a caminho de cada um
  const ligada: [boolean, boolean] = [true, true];
  let inteiro = true; // o fio está de pé de verdade
  let toque = 0;
  const s: SessaoDupla[] = [];
  const respondi = [new Set<number>(), new Set<number>()];

  const abrir = (i: 0 | 1) => {
    const x = new SessaoDupla(i === 0 ? 0 : 2, (d) => (salvos[i] = d && (JSON.parse(JSON.stringify(d)) as DadosDupla)), () => semente);
    x.canal = {
      get estado() {
        return ligada[i] ? ('ligada' as const) : ('caiu' as const);
      },
      enviar(m: MsgDupla) {
        if (!ligada[i]) return false;
        if (inteiro) fio[1 - i]!.push(JSON.stringify(m));
        else mais('mensagens perdidas');
        if (m.t === 'baralho!' && !m.sim && !respondi[i]!.has(m.n)) {
          mais('baralho: "não" que o parceiro nunca viu');
        }
        return true;
      },
    };
    x.aoAvisar = (a) => {
      if (a.t === 'versao') problemas.add('avisou versões diferentes sem ser');
    };
    s[i] = x;
  };
  abrir(0);
  abrir(1);

  const cair = () => {
    mais('quedas');
    inteiro = false;
    fio[0] = [];
    fio[1] = [];
    // Um lado percebe já; o outro, às vezes, só quando religa.
    const i = n(2) as 0 | 1;
    ligada[i] = false;
    s[i]!.ligacaoMudou();
    if (n(2)) {
      ligada[1 - i] = false;
      s[1 - i]!.ligacaoMudou();
    }
  };
  const voltar = () => {
    inteiro = true;
    for (const i of n(2) ? ([0, 1] as const) : ([1, 0] as const)) {
      if (ligada[i]) {
        ligada[i] = false;
        s[i]!.ligacaoMudou();
      }
    }
    for (const i of n(2) ? ([0, 1] as const) : ([1, 0] as const)) {
      ligada[i] = true;
      s[i]!.ligacaoMudou();
    }
  };
  const reabrir = (i: 0 | 1) => {
    mais('jogo reaberto');
    if (inteiro) cair();
    const d = salvos[i];
    abrir(i);
    ligada[i] = false;
    if (d) s[i]!.retomar(JSON.parse(JSON.stringify(d)));
    else s[i]!.meuBaralho = 'normal';
  };

  /** A pessoa olha a tela e faz uma coisa. */
  const agir = (i: 0 | 1) => {
    const x = s[i]!;
    const d = x.dupla;
    if (!d) {
      if (!x.meuBaralho) x.escolherBaralho('normal');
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
    const mao = d.mesa.maoAtual;
    if (!mao || mao.terminada) return x.seguir();
    const pedir = (l: LanceDupla) => {
      const marcado: Marcado = { ...l, toque: `${i}:${++toque}` };
      x.pedir(marcado);
      mais('toques');
      if (o.toqueDuplo && !n(8)) {
        x.pedir({ ...marcado });
        mais('toques duplos');
      }
    };
    if (x.parceiroQuerBaralho) {
      respondi[i]!.add(d.etapa * 100000 + d.quantosLances);
      return x.responderBaralho(!n(2));
    }
    if (x.preparando) {
      if (mao.eventos.length && !x.estouPronto) mais('preparo de novo no meio da mão');
      if (x.estouPronto) return;
      if (!n(3) && d.mesa.lugares[i]!.podeTrocar() && !x.esperandoResposta) return pedir({ tipo: 'mate', lugar: x.lugar, cartas: [n(3)] });
      return x.ficarPronto();
    }
    if (x.adversarioDaVez !== null) return x.jogarAdversario();
    if (o.insiste && x.esperandoBaralho && !n(30)) return x.pedirBaralho();
    if (!mao.decidem.includes(x.lugar) || x.esperandoResposta || x.esperandoBaralho) return;
    const acoes = mao.acoesValidas(x.lugar);
    const a = acoes[n(acoes.length)]!;
    if (a.tipo === 'ir_ao_baralho') {
      if (n(2)) return;
      mais('pedidos de baralho');
      return x.pedirBaralho();
    }
    pedir(x.lanceDaAcao(x.lugar, a));
  };
  const entregar = (i: 0 | 1) => {
    const m = fio[i].shift();
    if (m) s[i]!.receber(JSON.parse(m) as MsgDupla);
  };
  const olhar = (i: 0 | 1) => {
    const x = s[i]!.proximo();
    if (!x || i !== 0) return;
    // Só o anfitrião decide: aqui se vê se um toque valeu duas vezes.
    const l = x.lance as Marcado;
    if (l.toque) {
      if (vistos.has(l.toque)) problemas.add(`um toque valeu duas vezes (${l.tipo}, ${i === 0 && l.toque[0] === '0' ? 'anfitrião' : 'convidado'})`);
      vistos.add(l.toque);
    }
  };
  const vistos = new Set<string>();
  const marca = () => s.map((x) => (x.dupla ? `${x.dupla.etapa}/${x.dupla.quantosLances}/${x.corrida.fase}/${x.corrida.pila}/${x.corrida.oferta.length}` : '-')).join(' ');

  let ultima = '';
  let parado = 0;
  for (let passo = 0; passo < 9000; passo++) {
    const i = n(2) as 0 | 1;
    // De vez em quando fica tudo quieto e ligado, para ver se a dupla consegue andar.
    if (!inteiro && !n(12)) voltar();
    else if (o.quedas && inteiro && parado < 150 && !n(140)) cair();
    else if (o.quedas && parado < 150 && !n(900)) reabrir(i);
    else {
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
    if (parado > 1200) {
      const d = s[0]!.dupla;
      const quem = s.map((x) => `quer ${x.meuQuer}/${x.querDoParceiro} pronto ${x.estouPronto}/${x.parceiroPronto} segui ${x.jaSegui}/${x.parceiroJaSeguiu} esperaResposta ${x.esperandoResposta} esperaBaralho ${x.esperandoBaralho}`);
      const motivo = s.some((x) => !x.dupla) ? 'com um lado sem corrida' : s.some((x) => x.esperandoBaralho) ? 'esperando o sim do baralho' : s.some((x) => x.esperandoResposta) ? 'esperando resposta de um pedido' : d?.mesa ? 'na mesa' : 'fora da mesa';
      problemas.add(`travou ${motivo}`);
      conta[`ex. travou ${motivo}: ${semente} ${marca()} | ${quem.join(' || ')}`] = 1;
      break;
    }
  }
  // No fim, com tudo entregue, os dois precisam estar iguais.
  if (!inteiro) voltar();
  for (let k = 0; k < 400; k++) for (const i of [0, 1] as const) {
    entregar(i);
    olhar(i);
  }
  const [a, b] = s.map((x) => x.dupla && JSON.stringify(x.dupla.paraDados()));
  if (a && b && a !== b) problemas.add('aparelhos diferentes no fim');
  return [...problemas];
}

function rodar(de: number, ate: number, passo: number, o: OpcoesRede) {
  const conta: Soma = {};
  for (let k = de; k < ate; k += passo) {
    let r: string[];
    try {
      r = atacarRede(k, o, conta);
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

if (process.argv[1]?.endsWith('rede.ts')) {
  if (!isMainThread) parentPort!.postMessage(rodar(workerData.de, workerData.ate, workerData.passo, workerData.o));
  else {
    const N = Number(process.argv[2] ?? 400);
    const s0 = Number(process.argv[3] ?? 1);
    const calma = process.argv[4] === 'calma';
    const o: OpcoesRede = { quedas: !calma, toqueDuplo: !calma, insiste: process.argv[4] === 'insiste' };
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
      const p = c.slice(4, 34);
      exemplos.set(p, [...(exemplos.get(p) ?? []), c.slice(4)]);
    }
    for (const xs of exemplos.values()) for (const x of xs.slice(0, 2)) console.log('  ·', x.slice(0, 420));
  }
}
