// Simula corridas em dupla: dois jogadores virtuais, cada um com a sua build, contra dois da máquina.
// Bot no lugar de gente só existe aqui, para medir; no jogo a dupla é de duas pessoas.
// Rode com: npx tsx scripts/balanco/dupla.ts <experimento> <corridas por grupo> <arquivo.json> [semente inicial]
//
// Experimentos:
//   nivel     dupla boa, dupla casual e uma de cada
//   estilos   estilos iguais e misturados
//   parceiro  um jogador normal com um parceiro que não compra nada

import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { botDaMesaDupla, criarBotDupla } from '../../src/ia/dupla';
import { CorridaDupla, type ResumoGloria, aleatorioComSemente, equipeDe } from '../../src/regras';
import { type CorridaJogada, Jogador, type OpcoesJogador } from './jogador';

type Um = Omit<OpcoesJogador, 'semente'>;
export interface PedidoDupla {
  semente: number;
  jogadores: [Um, Um];
  /** Multiplica a meta de cada pago, para calibrar. */
  metas?: readonly number[];
}
export interface MesaDeDupla {
  pago: number;
  mesa: number;
  chefe: string | null;
  meta: number;
  gloria: [number, number];
  maos: number;
  tentos: number;
  venceu: boolean;
  /** Decisões de cada jogador na mesa (cartas, cantos e respostas com mais de uma opção). */
  decisoes: [number, number];
  /** Mãos em que um jogador entregou a mão da dupla. */
  baralho: number;
}
export interface DuplaJogada {
  semente: number;
  venceu: boolean;
  mesas: MesaDeDupla[];
  jogadores: [CorridaJogada, CorridaJogada];
}

export function jogarDupla(p: PedidoDupla): DuplaJogada {
  const d = new CorridaDupla(p.semente, [p.jogadores[0].baralho ?? 'normal', p.jogadores[1].baralho ?? 'normal']);
  const js = p.jogadores.map((o, i) => new Jogador({ ...o, semente: p.semente * 2 + i }, d.corridas[i])) as [Jogador, Jogador];
  const rnd = aleatorioComSemente(p.semente ^ 0x2545f491);
  const mesas: MesaDeDupla[] = [];
  while (!d.fim) {
    js.forEach((j) => j.arrumarAmuletos());
    d.lance({ tipo: 'sentar' });
    js.forEach((j, i) => {
      j.c = d.corridas[i]!;
      j.calarDiario();
      j.julgar();
    });
    const mesa = d.mesa!;
    const [a, b] = d.corridas;
    const fator = p.metas?.[a.pago - 1] ?? 1;
    const meta = Math.round(mesa.metaGloria * fator);
    for (const m of [mesa, ...mesa.lugares]) (m as { metaGloria: number }).metaGloria = meta;
    const bots = js.map((j) => criarBotDupla(j.perfil(), { entrosamento: 1 }));
    const eles = botDaMesaDupla(a.tipoMesa, a.chefeAtual, a.adversarioMedroso || b.adversarioMedroso);
    const reg: MesaDeDupla = { pago: a.pago, mesa: a.mesaIndice, chefe: a.chefeAtual, meta, gloria: [0, 0], maos: 0, tentos: 0, venceu: false, decisoes: [0, 0], baralho: 0 };
    while (!mesa.resultado && mesa.historico.length < 200) {
      const mao = mesa.novaMao();
      js.forEach((j, i) => j.prepararMao(mesa.lugares[i]!));
      while (!mao.terminada) {
        // Quem tem flor responde; senão, o próximo da roda.
        const quem = mao.decidem.find((x) => mao.ehValida(x, { tipo: 'cantar', canto: 'flor' })) ?? mao.decidem[0]!;
        if (equipeDe(quem) === 0) {
          const i = quem / 2;
          if (mao.acoesValidas(quem).length > 1) reg.decisoes[i]!++;
          mao.aplicar(quem, bots[i]!(mao, quem, js[i]!.cabeca));
        } else {
          mao.aplicar(quem, eles(mao, quem, rnd, {
            tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
            progressoDoJogador: mesa.gloria / mesa.metaGloria,
            raiva: mesa.raiva,
          }));
        }
      }
      js.forEach((j, i) => {
        const l = mesa.lugares[i]!;
        j.vistas.push({
          mao: l.maoAtual!, indiceMao: l.historico.length, matesRestantes: l.mates, matesPorMesa: l.matesPorMesa,
          tentosAdversario: l.tentosAdversario, anteriores: l.historico.map((h) => h.mao),
        });
      });
      const r: [ResumoGloria, ResumoGloria] = mesa.encerrarMao();
      r.forEach((x, i) => (reg.gloria[i]! += x.gloria));
    }
    Object.assign(reg, { maos: mesa.historico.length, tentos: mesa.tentosAdversario, venceu: mesa.resultado === 'vitoria' });
    mesas.push(reg);
    d.lance({ tipo: 'concluir' });
    if (d.fim) break;
    for (const j of js) {
      j.c.irAoBolicho();
      j.visitarBolicho();
      j.c.seguir();
    }
  }
  return { semente: p.semente, venceu: d.fim === 'vitoria', mesas, jogadores: js.map((j) => j.relatorio()) as [CorridaJogada, CorridaJogada] };
}

const ESTILOS = ['espadao', 'envido', 'flor', 'blefe', 'miudeza'] as const;
const EXPERIMENTOS: Record<string, () => Record<string, [Um, Um]>> = {
  nivel: () => ({ 'bom+bom': [{}, {}], 'casual+casual': [{ casual: true }, { casual: true }], 'bom+casual': [{}, { casual: true }] }),
  parceiro: () => ({ normal: [{}, {}], 'parceiro sem compras': [{}, { semCompras: true }] }),
  estilos: () => {
    const g: Record<string, [Um, Um]> = { 'livre+livre': [{}, {}] };
    ESTILOS.forEach((x, i) => ESTILOS.slice(i).forEach((y) => (g[`${x}+${y}`] = [{ estilo: x, apego: 0.07 }, { estilo: y, apego: 0.07 }])));
    return g;
  },
};

export function rodarDuplas(pedidos: readonly PedidoDupla[]): Promise<DuplaJogada[]> {
  const saida: DuplaJogada[] = [];
  let i = 0;
  const um = () =>
    new Promise<void>((ok, erro) => {
      const f = fork(fileURLToPath(import.meta.url), ['--trabalhador']);
      const mandar = () => (i < pedidos.length ? void f.send({ i, pedido: pedidos[i++] }) : void f.disconnect());
      f.on('message', (m: { i: number; r: DuplaJogada }) => {
        saida[m.i] = m.r;
        mandar();
      });
      f.on('exit', (c) => (c ? erro(new Error(`Um processo parou com código ${c}.`)) : ok()));
      mandar();
    });
  return Promise.all(Array.from({ length: Math.min(availableParallelism(), pedidos.length) }, um)).then(() => saida);
}

const media = (xs: readonly number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const mediana = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

/** Uma linha por pago: derrota, mãos por mesa e quanto a Glória passou da meta. */
export function resumirDuplas(nome: string, r: readonly DuplaJogada[]): void {
  const ms = r.flatMap((x) => x.mesas);
  const parte = media(ms.filter((m) => m.gloria[0] + m.gloria[1] > 0).map((m) => Math.max(...m.gloria) / (m.gloria[0] + m.gloria[1])));
  console.log(
    `${nome.padEnd(22)} vence ${(100 * media(r.map((x) => +x.venceu))).toFixed(0).padStart(3)}%  mãos/mesa ${media(ms.map((m) => m.maos)).toFixed(1)}  decisões/mão ${(media(ms.map((m) => (m.decisoes[0] + m.decisoes[1]) / 2 / m.maos))).toFixed(1)}  maior parte da Glória ${(100 * parte).toFixed(0)}%`,
  );
}
export function resumirPagos(r: readonly DuplaJogada[]): void {
  for (let p = 1; p <= 8; p++) {
    const ms = r.flatMap((x) => x.mesas).filter((m) => m.pago === p);
    if (!ms.length) continue;
    console.log(
      `  P${p}  mesas ${String(ms.length).padStart(4)}  perde ${(100 * media(ms.map((m) => +!m.venceu))).toFixed(1).padStart(5)}%  mãos ${media(ms.map((m) => m.maos)).toFixed(2)}  1 mão só ${(100 * media(ms.map((m) => +(m.venceu && m.maos === 1)))).toFixed(0).padStart(3)}%  Glória por mão/meta ${mediana(ms.map((m) => (m.gloria[0] + m.gloria[1]) / m.maos / m.meta)).toFixed(2)}`,
    );
  }
}

async function main() {
  const [nome = 'nivel', n = '20', arquivo = 'duplas.json', s0 = '1', metas] = process.argv.slice(2);
  const grupos = EXPERIMENTOS[nome]?.();
  if (!grupos) throw new Error(`Experimento desconhecido: ${nome}`);
  const N = Number(n);
  const fatores = metas?.split(',').map(Number);
  const r = await rodarDuplas(
    Object.values(grupos).flatMap((jogadores) => Array.from({ length: N }, (_, i) => ({ semente: Number(s0) + i, jogadores, metas: fatores }))),
  );
  const saida = Object.keys(grupos).map((grupo, k) => ({ grupo, corridas: r.slice(k * N, (k + 1) * N) }));
  writeFileSync(arquivo, JSON.stringify(saida));
  for (const { grupo, corridas } of saida) {
    resumirDuplas(grupo, corridas);
    if (nome === 'nivel') resumirPagos(corridas);
  }
}

if (process.argv.includes('--trabalhador')) {
  process.on('message', ({ i, pedido }: { i: number; pedido: PedidoDupla }) => process.send!({ i, r: jogarDupla(pedido) }));
} else if (process.argv[1]?.endsWith('dupla.ts')) void main();
