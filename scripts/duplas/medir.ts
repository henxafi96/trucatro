// Mede o truco em duplas com bots iguais nos quatro lugares, sem depender das metas de Glória:
// justiça da roda, flores perdidas, participação de cada pessoa e quanto cada amuleto rende em dupla e sozinho.
// Rode com: npx tsx scripts/duplas/medir.ts [segundos por processo]

import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { PERFIS, criarBot } from '../../src/ia/bot';
import { criarBotDupla } from '../../src/ia/dupla';
import {
  AMULETOS, Mao, MaoDupla, type Assento, type Carta, type ContextoPontuacao, IDS_AMULETOS, Mesa, MesaDupla, aleatorioComSemente, aplicarAmuletos, calcularGloria,
  criarBaralho, embaralhar, forca, proximoAssento,
} from '../../src/regras';

type Soma = Record<string, number>;
const PERFIL = { ...PERFIS.patrao, leitura: 6 };
const forte = (cs: readonly Carta[]) => cs.reduce((s, c) => s + forca(c), 0);

function medir(semente: number, segundos: number): Soma {
  const s: Soma = {};
  const mais = (k: string, v = 1) => (s[k] = (s[k] ?? 0) + v);
  const rnd = aleatorioComSemente(semente);
  const baralho = criarBaralho();
  const amuletos = (onde: string, ctx: ContextoPontuacao) => {
    const base = calcularGloria(ctx.mao, 0);
    mais(`${onde}|nenhum`, base.gloria);
    mais(`${onde}|n`);
    for (const id of IDS_AMULETOS) {
      mais(`${onde}|${id}`, aplicarAmuletos({ ...base }, { ...ctx, amuletos: [{ id }], pila: 10, baralho }).gloria);
    }
  };
  const fim = Date.now() + segundos * 1000;
  const bot = criarBotDupla(PERFIL);
  const so = criarBot(PERFIL);
  // Justiça da roda: mãos soltas, sem alvo. Numa mesa, a última mão é sempre do adversário e puxaria a conta.
  for (let i = 0; Date.now() < fim - segundos * 600; i++) {
    const b = embaralhar(baralho, rnd);
    const m = new MaoDupla({ cartas: [b.slice(0, 3), b.slice(3, 6), b.slice(6, 9), b.slice(9, 12)], mao: (i % 4) as Assento });
    while (!m.terminada) {
      const a = m.decidem[Math.floor(rnd() * m.decidem.length)]!;
      m.aplicar(a, bot(m, a, rnd));
    }
    mais('soltas');
    if (m.vencedor === 0) mais('dupla 0 vence');
    if (m.vencedor === m.mao % 2) mais('dupla do mao vence');
    mais('tentos 0', m.pontos[0]);
    mais('tentos 1', m.pontos[1]);
    const u = new Mao({ cartas: [b.slice(0, 3), b.slice(3, 6)], mao: (i % 2) as 0 | 1 });
    while (!u.terminada) u.aplicar(so(u, rnd));
    if (u.vencedor === u.mao) mais('mao vence so');
  }
  while (Date.now() < fim) {
    const mesa = new MesaDupla({
      jogadores: [{ metaGloria: 1e9 }, { metaGloria: 1e9 }], aleatorio: rnd, primeiroMao: Math.floor(rnd() * 4) as Assento,
    });
    while (!mesa.resultado) {
      const m = mesa.novaMao();
      const falas = [0, 0, 0, 0];
      while (!m.terminada) {
        // Entre as pessoas, responde quem for mais rápido; entre as da máquina, também.
        const a = m.decidem[Math.floor(rnd() * m.decidem.length)]!;
        falas[a]!++;
        const t = performance.now();
        m.aplicar(a, bot(m, a, rnd));
        mais('bot ms', performance.now() - t);
        mais('bot lances');
      }
      mais('maos');
      for (const l of [0, 2] as const) {
        mais('pessoa-maos');
        if (falas[l] === 0) mais('pessoa sem agir');
        mais('acoes', falas[l]);
        const minhas = forte(m.cartasIniciais[l]);
        // Mão fraca: soma de forças até 11 (perto de um quarto das mãos).
        if (minhas <= 11 && m.vencedor !== null) {
          mais('mao fraca');
          if (m.vencedor === 0) mais('mao fraca vencida');
        }
        if (m.temFlorDe(l)) {
          mais('flor');
          if (!m.eventos.some((e) => e.tipo === 'cantou' && e.canto === 'flor' && e.assento! % 2 === 0)) {
            mais('flor perdida');
            const canto = m.eventos.find((e) => e.tipo === 'cantou' && e.canto.endsWith('envido'));
            if (canto) mais(canto.assento! % 2 === 0 ? 'flor perdida: parceiro cantou envido' : 'flor perdida: parceiro respondeu antes');
            else mais('flor perdida: truco antes');
          }
        }
        const primeiro = m.eventos.find((e) => e.tipo === 'cantou');
        const antes = m.eventos.indexOf(primeiro!);
        const jogou = m.eventos.findIndex((e) => e.tipo === 'jogou' && e.assento === l);
        if (primeiro && (jogou < 0 || antes < jogou)) {
          let vezMinha = m.mao === l;
          for (let a = m.mao, k = 0; k < m.eventos.slice(0, antes).filter((e) => e.tipo === 'jogou').length; k++) {
            a = proximoAssento(a);
            if (a === l) vezMinha = true;
          }
          if (!vezMinha) mais('canto antes da vez, sem mate nem causo');
        }
        amuletos('dupla', {
          mao: m.vista(l), indiceMao: mesa.historico.length, matesRestantes: 1, matesPorMesa: 3, tentosAdversario: mesa.tentosAdversario,
          anteriores: mesa.historico.map((x) => (x as MaoDupla).vista(l)),
        });
      }
      mesa.encerrarMao();
    }
    mais('mesas');
    const m1 = new Mesa({ metaGloria: 1e9, aleatorio: rnd, primeiroMao: rnd() < 0.5 ? 0 : 1 });
    while (!m1.resultado) {
      const m = m1.novaMao();
      let agi = 0;
      while (!m.terminada) {
        if (m.quemDecide === 0) agi++;
        m.aplicar(so(m, rnd));
      }
      if (!agi) mais('so sem agir');
      const e0 = m.eventos[0]!;
      if (e0.tipo === 'cantou' && e0.jogador === 1) mais('so canto antes');
      if (m.temFlorDe(0)) {
        mais('so flor');
        if (!m.eventos.some((e) => e.tipo === 'cantou' && e.canto === 'flor' && e.jogador === 0)) mais('so flor perdida');
      }
      amuletos('so', { mao: m, indiceMao: m1.historico.length, matesRestantes: 1, matesPorMesa: 3, tentosAdversario: m1.tentosAdversario, anteriores: m1.historico.map((h) => h.mao) });
      m1.encerrarMao();
      mais('maos so');
    }
    mais('mesas so');
  }
  return s;
}

if (process.argv[2] === '--parte') process.send!(medir(Number(process.argv[3]), Number(process.argv[4])));
else {
  const seg = process.argv[2] ?? '40';
  const partes = await Promise.all(
    Array.from({ length: availableParallelism() }, (_, i) => new Promise<Soma>((ok, erro) => {
      const f = fork(fileURLToPath(import.meta.url), ['--parte', String(100 + i), seg]);
      f.on('message', (x) => ok(x as Soma));
      f.on('exit', (c) => c && erro(new Error(`parou com ${c}`)));
    })),
  );
  const t: Soma = {};
  for (const p of partes) for (const [k, v] of Object.entries(p)) t[k] = (t[k] ?? 0) + v;
  const pc = (a: string, b: string) => `${((100 * (t[a] ?? 0)) / t[b]!).toFixed(1)}%`;
  console.log(`${t.maos} mãos em dupla (${t.mesas} mesas, ${(t.maos! / t.mesas!).toFixed(1)} mãos por mesa) e ${t['maos so']} sozinho (${(t['maos so']! / t['mesas so']!).toFixed(1)} por mesa)`);
  console.log(`${t.soltas} mãos soltas: dupla 0 vence`, pc('dupla 0 vence', 'soltas'), ' dupla do mão vence', pc('dupla do mao vence', 'soltas'), '(sozinho', `${pc('mao vence so', 'soltas')})`, ' tentos por mão', (t['tentos 0']! / t.soltas!).toFixed(2), (t['tentos 1']! / t.soltas!).toFixed(2));
  console.log('pessoa sem agir na mão', pc('pessoa sem agir', 'pessoa-maos'), `(sozinho ${pc('so sem agir', 'maos so')})`, ' ações por mão', (t.acoes! / t['pessoa-maos']!).toFixed(2), ' tempo do bot', (t['bot ms']! / t['bot lances']!).toFixed(1), 'ms');
  console.log('mão fraca que a dupla vence', pc('mao fraca vencida', 'mao fraca'), `(${t['mao fraca']})`);
  console.log('canto de alguém antes da primeira vez da pessoa', pc('canto antes da vez, sem mate nem causo', 'pessoa-maos'), `(sozinho ${pc('so canto antes', 'maos so')})`);
  console.log('flor na mão', pc('flor', 'pessoa-maos'), ' perdida', pc('flor perdida', 'flor'), `(sozinho ${pc('so flor perdida', 'so flor')})`, Object.entries(t).filter(([k]) => k.startsWith('flor perdida:')));
  const g = (onde: string, id: string) => t[`${onde}|${id}`]! / t[`${onde}|n`]!;
  console.log('Glória por mão e pessoa, sem amuleto: dupla', g('dupla', 'nenhum').toFixed(1), ' sozinho', g('so', 'nenhum').toFixed(1));
  const linhas = IDS_AMULETOS.map((id) => ({ id, d: g('dupla', id) / g('dupla', 'nenhum') - 1, s: g('so', id) / g('so', 'nenhum') - 1 }));
  const mostra = (xs: typeof linhas) => xs.forEach((x) => console.log(`  ${AMULETOS[x.id].nome.padEnd(28)} dupla +${(100 * x.d).toFixed(0)}%  sozinho +${(100 * x.s).toFixed(0)}%`));
  linhas.sort((a, b) => b.d - b.s - (a.d - a.s));
  console.log('amuletos que rendem mais em dupla:');
  mostra(linhas.slice(0, 12));
  console.log('amuletos que rendem menos em dupla:');
  mostra(linhas.slice(-10).reverse());
}
