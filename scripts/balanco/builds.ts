// Mede amuletos dentro da build deles e num baralho qualquer. Cada grupo começa a corrida com os amuletos
// pedidos de presente, sem ocupar vaga, e é comparado com as mesmas sementes sem presente.
// Rode com: npx tsx scripts/balanco/builds.ts <arquivo.json> <corridas> <build:id+id> [mais grupos]
//   build: envido, flor, blefe, miudeza ou geral. "build:" sem id é a corrida sem presente (sempre entra sozinha).
//   "casual-" na frente da build joga como quem está aprendendo; "novos-" põe os amuletos em estudo no Bolicho;
//   "curta-" para no pago 4 (só vale a Glória/mão, sai na metade do tempo).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { AMULETOS, type IdAmuleto } from '../../src/regras';
import type { CorridaJogada, Espera, OpcoesJogador, UsoDaSanfona } from './jogador';
import './novos';
import { media, porcento, rodar, vencidas } from './rodar';

const BUILDS: Record<string, Omit<OpcoesJogador, 'semente'>> = {
  geral: {},
  envido: { estilo: 'envido', apego: 0.07 },
  flor: { estilo: 'flor', baralho: 'florido', apego: 0.07 },
  blefe: { estilo: 'blefe', apego: 0.07 },
  miudeza: { estilo: 'miudeza', baralho: 'miudo', apego: 0.07 },
};

interface Resumo { semente: number; venceu: boolean; mesas: number; folga: number; maior: number; umaMao: number; finais: string[]; sanfona?: UsoDaSanfona }
type Guardado = Record<string, Resumo[]>;

const resumir = (c: CorridaJogada): Resumo => {
  const inicio = c.mesas.filter((m) => m.pago <= 4);
  return {
    semente: c.semente, venceu: c.venceu, mesas: vencidas(c),
    folga: media(inicio.map((m) => Math.log(Math.max(1, m.gloria) / m.maos / m.meta))),
    maior: Math.max(...c.mesas.map((m) => m.maior / m.meta)),
    umaMao: media(c.mesas.map((m) => Number(m.venceu && m.maos === 1))),
    finais: c.amuletos.map((a) => a.id),
    sanfona: c.sanfona,
  };
};

function pedido(grupo: string): Omit<OpcoesJogador, 'semente'> {
  const [nome = '', ids = ''] = grupo.split(':');
  const build = BUILDS[nome.replace(/^(casual-|novos-|curta-|agora-|pe-|espera-)+/, '')];
  if (!build) throw new Error(`Build desconhecida: ${nome}`);
  const presente = ids.split('+').filter(Boolean) as IdAmuleto[];
  for (const id of presente) if (!AMULETOS[id]) throw new Error(`Amuleto desconhecido: ${id}`);
  const espera: Espera | undefined = nome.includes('agora-') ? 'nunca' : nome.includes('espera-') ? 'sempre' : nome.includes('pe-') ? 'pe' : undefined;
  return { ...build, espera, presente, casual: nome.includes('casual-'), novos: nome.includes('novos-'), ate: nome.includes('curta-') ? 4 : undefined };
}

async function main() {
  const [arquivo = '', n = '100', ...pedidos] = process.argv.slice(2);
  const tudo: Guardado = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : {};
  const N = Number(n);
  const grupos = [...new Set(pedidos.flatMap((g) => [`${g.split(':')[0]}:`, g]))].filter((g) => (tudo[g]?.length ?? 0) < N);
  const r = await rodar(grupos.flatMap((g) => Array.from({ length: N }, (_, i) => ({ ...pedido(g), semente: 1 + i }))));
  grupos.forEach((g, k) => (tudo[g] = r.slice(k * N, (k + 1) * N).map(resumir)));
  if (grupos.length) writeFileSync(arquivo, JSON.stringify(tudo));

  const linhas = Object.entries(tudo).map(([g, cs]) => {
    const [b = '', ids = ''] = g.split(':');
    const base = new Map(tudo[`${b}:`]!.map((c) => [c.semente, c]));
    const d = cs.filter((c) => base.has(c.semente)).map((c) => c.folga - base.get(c.semente)!.folga);
    const m = media(d);
    return { b, ids, m, erro: Math.sqrt(media(d.map((x) => (x - m) ** 2)) / d.length), cs };
  });
  linhas.sort((x, y) => x.b.localeCompare(y.b) || y.m - x.m);
  for (const { b, ids, m, erro, cs } of linhas) {
    const maiores = cs.map((c) => c.maior).sort((x, y) => x - y);
    console.log(
      `${b.padEnd(15)} ${(ids || '-').padEnd(44)} Glória/mão ${(100 * (Math.exp(m) - 1)).toFixed(0).padStart(5)}% ±${(100 * erro).toFixed(0).padStart(2)}  vence ${porcento(media(cs.map((c) => Number(c.venceu))))}  mesas ${media(cs.map((c) => c.mesas)).toFixed(1)}  1 mão só ${porcento(media(cs.map((c) => c.umaMao)))}  maior mão/meta ${maiores[Math.floor(maiores.length / 2)]!.toFixed(1)}  n ${cs.length}`,
    );
  }
  // Como a Sanfona foi usada (somando as mãos em que ela estava ativa).
  for (const { b, ids, cs } of linhas) {
    if (!ids.includes('sanfona')) continue;
    const t = (k: keyof UsoDaSanfona) => cs.reduce((s, c) => s + (c.sanfona?.[k] ?? 0), 0);
    const de = (a: number, x: number) => `${((100 * a) / Math.max(1, x)).toFixed(0)}%`;
    console.log(
      `uso ${b.padEnd(15)} ${ids.padEnd(44)} mãos ${t('maos')}  antes ${de(t('antes'), t('maos'))} (vence ${de(t('antesVenceu'), t('antes'))})  depois ${de(t('depois'), t('maos'))} (vence ${de(t('depoisVenceu'), t('depois'))})  adiou ${t('adiou')}: cantou ${de(t('adiouCantou'), t('adiou'))}, outro cantou ${de(t('outroCantou'), t('adiou'))}, flor ${de(t('flor'), t('adiou'))}, sem janela ${de(t('semJanela'), t('adiou'))}, desistiu ${de(t('desistiu'), t('adiou'))}`,
    );
  }
}
main();
