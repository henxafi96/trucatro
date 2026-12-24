// Resume os resultados de simular.ts em tabelas.
// Rode com: npx tsx scripts/balanco/resumir.ts <dificuldade|chefes|estilos|amuletos|uso> <arquivo.json> [mais arquivos]

import { readFileSync } from 'node:fs';
import { AMULETOS, CHEFES, IDS_AMULETOS, type IdAmuleto, METAS, NOME_ADVERSARIO, TIPOS_MESA } from '../../src/regras';
import type { CorridaJogada, MesaJogada } from './jogador';
import { media, porcento, vencidas } from './rodar';
import type { Resultado } from './simular';

const [oque, ...arquivos] = process.argv.slice(2);
const grupos = new Map<string, CorridaJogada[]>();
for (const a of arquivos) {
  for (const r of JSON.parse(readFileSync(a, 'utf8')) as Resultado[]) grupos.set(r.grupo, [...(grupos.get(r.grupo) ?? []), ...r.corridas]);
}
const todas = [...grupos.values()].flat();
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const vitorias = (cs: readonly CorridaJogada[]) => media(cs.map((c) => Number(c.venceu)));
const erro = (xs: readonly number[]) => Math.sqrt(media(xs.map((x) => (x - media(xs)) ** 2)) / Math.max(1, xs.length));
const f = (x: number, d = 1, n = 6) => x.toFixed(d).padStart(n);

/** Folga da mesa: Glória por mão comparada com a meta (em log), nos primeiros 4 pagos. */
const folga = (c: CorridaJogada) => media(c.mesas.filter((m) => m.pago <= 4).map((m) => Math.log(Math.max(1, m.gloria) / m.maos / m.meta)));

function linhaMesa(nome: string, ms: MesaJogada[]): string {
  return `${nome.padEnd(24)} n ${String(ms.length).padStart(5)}  perde ${f(100 * media(ms.map((m) => Number(!m.venceu))))}%  mãos ${f(media(ms.map((m) => m.maos)))}  tentos dele ${f(media(ms.map((m) => m.tentos)))}  Glória/meta ${f(mediana(ms.map((m) => m.gloria / m.meta)), 2)}  maior mão/meta ${f(mediana(ms.map((m) => m.maior / m.meta)), 2)}  1 mão só ${porcento(media(ms.map((m) => Number(m.venceu && m.maos === 1))))}  pila ${f(mediana(ms.map((m) => m.pila)), 0, 4)}`;
}

if (oque === 'dificuldade') {
  const ms = todas.flatMap((c) => c.mesas);
  console.log(`${todas.length} corridas, vence ${porcento(vitorias(todas))}`);
  METAS.forEach((metas, p) =>
    metas.forEach((_, i) => {
      const daqui = ms.filter((m) => m.pago === p + 1 && m.mesa === i);
      if (daqui.length) console.log(linhaMesa(`P${p + 1} ${NOME_ADVERSARIO[TIPOS_MESA[i]!]}`, daqui));
    }),
  );
} else if (oque === 'chefes') {
  const ms = todas.flatMap((c) => c.mesas).filter((m) => m.chefe);
  // Compara cada chefe com a média dos chefes nos mesmos pagos.
  const porPago = (p: number) => media(ms.filter((m) => m.pago === p).map((m) => Number(!m.venceu)));
  const taxas = METAS.map((_, p) => porPago(p + 1));
  const linhas = Object.keys(CHEFES).map((id) => {
    const x = ms.filter((m) => m.chefe === id);
    const esperado = media(x.map((m) => taxas[m.pago - 1]!));
    return { txt: `${linhaMesa(CHEFES[id as keyof typeof CHEFES].nome, x)}  esperado ${f(100 * esperado)}%`, r: media(x.map((m) => Number(!m.venceu))) / (esperado || 1) };
  });
  linhas.sort((a, b) => b.r - a.r).forEach((l) => console.log(f(l.r, 2), l.txt));
} else if (oque === 'estilos') {
  for (const [g, cs] of grupos) {
    const ondePerde = mediana(cs.filter((c) => !c.venceu).map((c) => c.mesas.at(-1)!.pago));
    console.log(
      `${g.padEnd(22)} n ${cs.length} vence ${porcento(vitorias(cs))} ±${f(100 * erro(cs.map((c) => Number(c.venceu))), 0, 2)}  mesas ${f(media(cs.map(vencidas)))}  perde no pago ${ondePerde}  espadões ${f(media(cs.map((c) => c.baralho.espadoes)))}  manilhas ${f(media(cs.map((c) => c.baralho.manilhas)))}  cartas ${f(media(cs.map((c) => c.baralho.cartas)), 0, 3)}  marcadas ${f(media(cs.map((c) => c.baralho.marcadas)), 0, 3)}  naipe ${f(media(cs.map((c) => c.baralho.maiorNaipe)), 0, 3)}  sobra ${f(media(cs.map((c) => c.sobra)), 0, 3)}  miúdas ${f(media(cs.map((c) => c.miudas ?? 0)), 0, 3)}  flor em ${porcento(media(cs.map((c) => c.flores / c.maos)))}  vence mãos ${porcento(media(cs.map((c) => c.maosVencidas / c.maos)))}`,
    );
  }
} else if (oque === 'amuletos') {
  const base = grupos.get('nenhum')!;
  const daSemente = new Map(base.map((c) => [c.semente, c]));
  const linhas = IDS_AMULETOS.filter((id) => grupos.has(id)).map((id) => {
    const cs = grupos.get(id)!;
    const d = cs.map((c) => folga(c) - folga(daSemente.get(c.semente)!));
    return { id, folga: media(d), erro: erro(d), v: vitorias(cs), m: media(cs.map(vencidas)) };
  });
  console.log(`sem presente: vence ${porcento(vitorias(base))}, mesas ${f(media(base.map(vencidas)))}, n ${base.length}`);
  for (const l of linhas.sort((a, b) => b.folga - a.folga)) {
    console.log(`${AMULETOS[l.id].raridade.padEnd(9)} ${AMULETOS[l.id].nome.padEnd(26)} Glória/mão ${f(100 * (Math.exp(l.folga) - 1), 0, 5)}% ±${f(100 * l.erro, 0, 2)}  vence ${porcento(l.v)}  mesas ${f(l.m)}  ${l.id}`);
  }
} else if (oque === 'uso') {
  const conta = (pega: (c: CorridaJogada) => readonly string[]) => {
    const n = new Map<string, CorridaJogada[]>();
    for (const c of todas) for (const id of new Set(pega(c))) n.set(id, [...(n.get(id) ?? []), c]);
    return [...n].sort((a, b) => b[1].length - a[1].length);
  };
  console.log('Amuletos no fim da corrida: % das corridas vencidas que terminam com ele');
  const ganhas = todas.filter((c) => c.venceu);
  for (const [id] of conta((c) => c.amuletos.map((a) => a.id))) {
    const tem = ganhas.filter((c) => c.amuletos.some((a) => a.id === id)).length;
    const comprou = todas.filter((c) => c.comprados.includes(id as IdAmuleto));
    console.log(`${AMULETOS[id as IdAmuleto].raridade.padEnd(9)} ${AMULETOS[id as IdAmuleto].nome.padEnd(26)} nas vitórias ${f((100 * tem) / ganhas.length)}%  comprado em ${f((100 * comprou.length) / todas.length)}%  vence quando compra ${porcento(vitorias(comprou))}`);
  }
  console.log('\nBenfeitorias');
  for (const [id, cs] of conta((c) => c.benfeitorias)) console.log(`${id.padEnd(22)} ${f((100 * cs.length) / todas.length)}%  vence ${porcento(vitorias(cs))}`);
  console.log('\nCausos usados por corrida');
  const usos = new Map<string, number>();
  for (const c of todas) for (const [id, n] of Object.entries(c.causos)) usos.set(id, (usos.get(id) ?? 0) + n!);
  for (const [id, n] of [...usos].sort((a, b) => b[1] - a[1])) console.log(`${id.padEnd(16)} ${f(n / todas.length, 2)}`);
} else console.log('Escolha: dificuldade, chefes, estilos, amuletos ou uso.');
