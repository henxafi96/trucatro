// Tenta quebrar a corrida em dupla ou em trio: joga ao acaso com amuletos, causos, chefes, marcas e baralhos sorteados,
// numa cópia por jogador e mais uma que cai e volta pelo save, e mete lances inválidos no meio.
// Rode com: npx tsx scripts/duplas/sincronia.ts [corridas] [semente inicial] [2|3 pessoas]

import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import {
  ACABAMENTOS, ASSOMBRACOES, CorridaDupla, type IdBaralho, IDS_AMULETOS, IDS_BENFEITORIAS, type LanceDupla, MARCAS, METAS, PATROES,
  TODOS_OS_CAUSOS, type AssentoJogador, Testa, type UmPorJogador, aleatorioComSemente, assentosDe, carta,
} from '../../src/regras';

const rede = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const METAS_DO_JOGO = METAS.map((m) => [...m]);

/** Tudo o que precisa ser igual nos dois aparelhos, em texto. */
export function retrato(c: CorridaDupla): string {
  const m = c.mesa;
  const mao = m && (m.maoAtual ?? m.testaAtual);
  const roda = m ? assentosDe(m.n) : [];
  return JSON.stringify({
    jogadores: c.lugares.map((l) => c.dadosDe(l)),
    mesa: m && {
      gloria: m.gloriaDe, tentos: m.tentosAdversario, vivo: m.tentosAdversarioAoVivo, alvo: m.alvoAdversario, meta: m.metaGloria, raiva: m.raiva,
      testa: !!m.testaAtual,
      mao: mao && {
        eventos: mao.eventos, cartas: roda.map((a) => m.cartasNaMao(a)), iniciais: m.cartasIniciais, decidem: mao.decidem, pontos: mao.pontos,
        cantos: mao instanceof Testa ? mao.duelos.map((d) => d.cantosVencidos) : mao.cantosVencidos,
      },
      lugares: m.lugares.map((l) => [l.mates, l.trocasGratis, l.monte, l.avisoDaMao, l.niveis, l.gloria, l.podeTrocar()]),
    },
  });
}

export interface Achado { semente: number; tipo: string; detalhe: string }
export interface Contagem { mesas: number; lances: number; invalidos: number; /** Mates aceitos em nome de um adversário. */ lugarErrado: number; retomadas: number; testas: number; causos: Record<string, number>; chefes: Record<string, number>; amuletos: number }

export function atacar(semente: number, conta: Contagem, pessoas: 2 | 3 = 2): Achado | null {
  const rnd = aleatorioComSemente(semente ^ 0x2c1b3c6d);
  const n = (k: number) => Math.floor(rnd() * k);
  const um = <T>(xs: readonly T[]): T => xs[n(xs.length)]!;
  const saidas: IdBaralho[] = ['normal', 'florido', 'miudo'];
  // Metade das corridas tem metas pequenas, para passar por muitas mesas e Bolichos.
  const facil = semente % 2 === 0;
  METAS_DO_JOGO.forEach((m, i) => m.forEach((v, k) => ((METAS as unknown as number[][])[i]![k] = facil ? 60 : v)));
  const a = new CorridaDupla(semente, Array.from({ length: pessoas }, () => um(saidas)) as UmPorJogador<IdBaralho>);
  a.corridas.forEach((c) => (c.pago = 1 + (semente % 8)));
  const convidados = Array.from({ length: pessoas - 1 }, () => CorridaDupla.deDados(rede(a.paraDados())));
  const aparelhos = [a, ...convidados];
  /** Cada um manda a própria corrida aos outros, como no jogo. */
  const trocarCorridas = () => {
    for (const [i, x] of aparelhos.entries()) for (const y of aparelhos) if (x !== y) y.receberCorrida(a.lugares[i]!, rede(x.dadosDe(a.lugares[i]!)));
  };
  let volta = CorridaDupla.deDados(rede(a.paraDados()));
  const falha = (tipo: string, detalhe: string): Achado => ({ semente, tipo, detalhe });

  const enfeitar = (c: CorridaDupla['corridas'][0]) => {
    c.pila = n(60);
    c.amuletos = Array.from({ length: n(6) }, () => um(IDS_AMULETOS))
      .filter((id, i, xs) => xs.indexOf(id) === i)
      .map((id) => (n(3) ? { id } : { id, acabamento: um(ACABAMENTOS) }));
    c.causos = [um(TODOS_OS_CAUSOS), um(TODOS_OS_CAUSOS)];
    c.benfeitorias = IDS_BENFEITORIAS.filter(() => !n(4));
    c.baralho = c.baralho.map((x) => (n(3) ? x : carta(x.numero, x.naipe, um(MARCAS))));
    if (!n(4)) c.baralho = c.baralho.slice(0, 20 + n(5));
    for (let k = n(5); k > 0; k--) c.baralho.push(um(c.baralho));
    conta.amuletos += c.amuletos.length;
  };

  for (let rodada = 0; rodada < 5 && !a.fim; rodada++) {
    // Cada um mexe na própria corrida, no próprio aparelho.
    const chefe = rnd() < 0.8 ? um([...PATROES, ...ASSOMBRACOES]) : null;
    for (const c of [...aparelhos, volta]) for (const x of c.corridas) if (chefe) {
      x.chefes[x.pago - 1] = chefe;
      x.mesaIndice = 2;
    }
    for (const [i, x] of aparelhos.entries()) enfeitar(x.corridas[i]!);
    trocarCorridas();
    volta = CorridaDupla.deDados(rede(a.paraDados()));
    if (chefe) conta.chefes[chefe] = (conta.chefes[chefe] ?? 0) + 1;

    /** Faz o lance nos três; devolve o problema, se houver. */
    const lance = (l: LanceDupla): Achado | null => {
      conta.lances++;
      a.lance(l);
      const certo = retrato(a);
      for (const [nome, c] of [...convidados.map((c) => ['convidado', c] as const), ['quem voltou', volta] as const]) {
        c.lance(rede(l));
        const r = retrato(c);
        if (r !== certo) {
          let k = 0;
          while (r[k] === certo[k]) k++;
          return falha('dessincronia', `${nome} depois de ${JSON.stringify(l)} [${chefe}]\n  A …${certo.slice(Math.max(0, k - 120), k + 60)}\n  B …${r.slice(Math.max(0, k - 120), k + 60)}`);
        }
      }
      return null;
    };
    /** Lance errado: tem de dar erro e não mudar nada. Se for válido por acaso, vale nos três. */
    const lixo = (): Achado | null => {
      const lugar = um(assentosDe(a.mesa!.n));
      const l = um<LanceDupla>([
        { tipo: 'jogar', lugar, k: n(6) - 1 },
        { tipo: 'mate', lugar: lugar as AssentoJogador, cartas: um([[], [0, 0], [0, 1, 2], [7], [n(3)]]) },
        { tipo: 'causo', lugar: um(a.lugares), i: n(4), cartas: um([[], [0], [0, 0], [0, 1], [5], [0, 1, 2]]) },
        { tipo: 'falar', lugar, acao: um([{ tipo: 'quero' }, { tipo: 'nao_quero' }, { tipo: 'ir_ao_baralho' }, { tipo: 'cantar', canto: 'vale_quatro' }, { tipo: 'cantar', canto: 'flor' }] as const) },
        { tipo: 'encerrar' }, { tipo: 'concluir' }, { tipo: 'dar' }, { tipo: 'sentar' },
      ]);
      const antes = retrato(a);
      const save = JSON.stringify(a.paraDados());
      try {
        a.lance(rede(l));
      } catch {
        conta.invalidos++;
        if (retrato(a) !== antes || JSON.stringify(a.paraDados()) !== save) return falha('lance recusado mudou o estado', JSON.stringify(l));
        return null;
      }
      if (l.tipo === 'mate' && lugar % 2) conta.lugarErrado++;
      for (const c of [...convidados, volta]) c.lance(rede(l));
      if ([...convidados, volta].some((c) => retrato(c) !== retrato(a))) return falha('dessincronia', `lance sorteado ${JSON.stringify(l)}`);
      return null;
    };

    let e = lance({ tipo: 'sentar' });
    if (e) return e;
    conta.mesas++;
    let guarda = 0;
    while (a.mesa) {
      if (++guarda > 3000) return falha('mesa sem fim', `${a.mesa.historico.length} mãos, meta ${a.mesa.metaGloria}, placar ${a.mesa.gloria}`);
      if (rnd() < 0.15) if ((e = lixo())) return e;
      if (!a.mesa) break;
      if (rnd() < 0.03) {
        conta.retomadas++;
        volta = CorridaDupla.deDados(rede(a.paraDados()));
        if (retrato(volta) !== retrato(a)) return falha('save não refaz a mesa', `chefe ${chefe}`);
      }
      const m = a.mesa.maoAtual ?? a.mesa.testaAtual;
      let l: LanceDupla;
      if (a.mesa.resultado) l = { tipo: 'concluir' };
      else if (!m) {
        if (a.mesa.vezDaTesta) conta.testas++;
        l = { tipo: 'dar' };
      }
      else if (m.terminada) l = { tipo: 'encerrar' };
      else {
        const i = n(pessoas);
        const lugar = (i * 2) as AssentoJogador;
        const c = a.corridas[i]!;
        const causo = n(c.causos.length || 1);
        const alvo = um([[], [0], [1], [0, 1], [2, 0], [0, 1, 2]]);
        if (rnd() < 0.3 && c.podeUsarCauso(causo, alvo)) {
          const id = c.causos[causo]!;
          conta.causos[id] = (conta.causos[id] ?? 0) + 1;
          l = { tipo: 'causo', lugar, i: causo, cartas: alvo };
        } else if (rnd() < 0.3 && a.mesa.lugares[i]!.podeTrocar()) l = { tipo: 'mate', lugar, cartas: [n(3)] };
        else {
          const quem = um(m.decidem);
          const acoes = m.acoesValidas(quem).filter((x) => x.tipo !== 'ir_ao_baralho' || rnd() < 0.2);
          const x = um(acoes);
          l = x.tipo === 'jogar' ? { tipo: 'jogar', lugar: quem, k: a.mesa.cartasNaMao(quem).indexOf(x.carta) } : { tipo: 'falar', lugar: quem, acao: x };
        }
      }
      if ((e = lance(l))) return e;
    }
    if (a.fim) break;
    for (const [i, c] of aparelhos.entries()) {
      const x = c.corridas[i]!;
      if (x.fase !== 'recompensa') return falha('fase estranha depois da mesa', x.fase);
      x.irAoBolicho();
      for (let k = 0; k < 6; k++) {
        if (x.malaAberta) x.escolherDaMala(x.podeEscolherDaMala(0) ? 0 : undefined);
        const item = n(x.oferta.length);
        if (x.podeComprar(item)) x.comprar(item);
      }
      if (x.malaAberta) x.escolherDaMala();
      x.seguir();
    }
    trocarCorridas();
    volta = CorridaDupla.deDados(rede(a.paraDados()));
    if (!a.prontos) return falha('dupla não fica pronta', `${a.corridas.map((c) => `${c.pago}/${c.mesaIndice}/${c.fase}`)}`);
  }
  return null;
}

export const contagemVazia = (): Contagem => ({ mesas: 0, lances: 0, invalidos: 0, lugarErrado: 0, retomadas: 0, testas: 0, causos: {}, chefes: {}, amuletos: 0 });

function rodar(de: number, ate: number, passo: number, pessoas: 2 | 3) {
  const conta = contagemVazia();
  const achados: Achado[] = [];
  for (let s = de; s < ate; s += passo) {
    try {
      const f = atacar(s, conta, pessoas);
      if (f) achados.push(f);
    } catch (e) {
      achados.push({ semente: s, tipo: 'erro', detalhe: String((e as Error).stack).split('\n').slice(0, 6).join('\n') });
    }
  }
  return { conta, achados };
}

if (process.argv[1]?.endsWith('sincronia.ts')) {
  if (!isMainThread) parentPort!.postMessage(rodar(workerData.de, workerData.ate, workerData.passo, workerData.pessoas));
  else {
    const N = Number(process.argv[2] ?? 400);
    const s0 = Number(process.argv[3] ?? 1);
    const pessoas = process.argv[4] === '3' ? 3 : 2;
    const k = Math.min(availableParallelism(), N);
    const partes = await Promise.all(
      Array.from({ length: k }, (_, i) => new Promise<ReturnType<typeof rodar>>((ok, erro) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { de: s0 + i, ate: s0 + N, passo: k, pessoas }, argv: process.argv.slice(2) });
        w.on('message', ok);
        w.on('error', erro);
      })),
    );
    const total = contagemVazia();
    for (const { conta } of partes) {
      for (const c of ['mesas', 'lances', 'invalidos', 'lugarErrado', 'retomadas', 'testas', 'amuletos'] as const) total[c] += conta[c];
      for (const c of ['causos', 'chefes'] as const) for (const [id, v] of Object.entries(conta[c])) total[c][id] = (total[c][id] ?? 0) + v;
    }
    const achados = partes.flatMap((p) => p.achados);
    console.log(JSON.stringify(total));
    const tipos = new Map<string, Achado[]>();
    for (const a of achados) tipos.set(a.tipo, [...(tipos.get(a.tipo) ?? []), a]);
    for (const [tipo, xs] of tipos) {
      console.log(`\n${tipo}: ${xs.length} de ${N} corridas`);
      for (const x of xs.slice(0, 5)) console.log(`- semente ${x.semente}: ${x.detalhe}`);
    }
    if (!achados.length) console.log('Nenhum problema.');
  }
}
