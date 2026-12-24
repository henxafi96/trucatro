// Simula corridas inteiras e guarda os resultados em JSON para analisar.
// Rode com: npx tsx scripts/balanco/simular.ts <experimento> <corridas por grupo> <arquivo.json> [semente inicial]
//
// Experimentos:
//   estilos    cada estilo de jogo (livre, espadão, envido, flor, blefe...)
//   amuletos   a corrida começa com um amuleto de presente (um grupo por amuleto) e sem nenhum
//   pular      nunca pula, pula o Peão, pula o Capataz, pula os dois
//   compras    com e sem Bolicho
//   nivel      jogador bom e jogador casual
//   ajustes    curvas de meta em teste, com jogador bom e casual
//   estilosAjustados  os estilos com o pacote de ajustes (ajustes.ts)
//   amuletosAjustados  cada amuleto mudado pelo pacote, de presente
//   metas      metas de Glória maiores (ex.: ×1,25 em tudo ou só no fim)

import { writeFileSync } from 'node:fs';
import { IDS_AMULETOS, type IdAmuleto } from '../../src/regras';
import { PACOTES } from './ajustes';
import { type CorridaJogada, ESTILOS_DE_JOGO, type OpcoesJogador } from './jogador';
import { media, porcento, rodar, vencidas } from './rodar';

type Grupos = Record<string, Omit<OpcoesJogador, 'semente'>>;

/** Curvas de meta em teste: sobem o começo da corrida e deixam o fim como está. */
const CURVAS: Record<string, number[]> = {
  'começo x1,5': [1.5, 1.5, 1.4, 1.3, 1.2, 1.1, 1, 1],
  'começo x2': [2, 1.9, 1.7, 1.5, 1.3, 1.15, 1, 1],
};

const EXPERIMENTOS: Record<string, () => Grupos> = {
  estilos: () => Object.fromEntries(ESTILOS_DE_JOGO.map((estilo) => [estilo, { estilo }])),
  amuletos: () => ({ nenhum: {}, ...Object.fromEntries(IDS_AMULETOS.map((id) => [id, { presente: [id] }])) }),
  pular: () => ({ nunca: {}, peao: { pula: 'peao' }, capataz: { pula: 'capataz' }, ambos: { pula: 'ambos' } }),
  nivel: () => ({ bom: {}, casual: { casual: true } }),
  compras: () => ({ com: {}, sem: { semCompras: true } }),
  ajustes: () => {
    const grupos: Grupos = {};
    for (const casual of [false, true]) {
      const nome = casual ? 'casual' : 'bom';
      grupos[`${nome} hoje`] = { casual };
      for (const [curva, metas] of Object.entries(CURVAS)) grupos[`${nome} ${curva}`] = { casual, metas };
    }
    return grupos;
  },
  estilosAjustados: () => Object.fromEntries(ESTILOS_DE_JOGO.map((estilo) => [estilo, { estilo, pacote: 'todos' }])),
  amuletosAjustados: () => {
    const mudados = Object.keys(PACOTES.todos) as IdAmuleto[];
    return { nenhum: { pacote: 'todos' }, ...Object.fromEntries(mudados.map((id) => [id, { presente: [id], pacote: 'todos' as const }])) };
  },
  metas: () => ({
    hoje: {},
    'x1,25 em tudo': { metas: [1.25, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25] },
    'x1,5 no fim': { metas: [1, 1, 1, 1.1, 1.2, 1.3, 1.4, 1.5] },
    'x2 no fim': { metas: [1, 1, 1, 1.15, 1.3, 1.5, 1.75, 2] },
  }),
};

export interface Resultado {
  grupo: string;
  corridas: CorridaJogada[];
}

async function main() {
  const [nome = 'estilos', n = '20', arquivo = 'resultado.json', s0 = '1'] = process.argv.slice(2);
  const grupos = EXPERIMENTOS[nome]?.();
  if (!grupos) throw new Error(`Experimento desconhecido: ${nome}`);
  const N = Number(n);
  const pedidos = Object.values(grupos).flatMap((g) => Array.from({ length: N }, (_, i) => ({ ...g, semente: Number(s0) + i })));
  const r = await rodar(pedidos);
  const saida: Resultado[] = Object.keys(grupos).map((grupo, k) => ({ grupo, corridas: r.slice(k * N, (k + 1) * N) }));
  writeFileSync(arquivo, JSON.stringify(saida));
  for (const { grupo, corridas } of saida) {
    console.log(grupo.padEnd(24), 'vence', porcento(media(corridas.map((c) => Number(c.venceu)))), ' mesas', media(corridas.map(vencidas)).toFixed(1));
  }
}

if (process.argv[1]?.endsWith('simular.ts') && !process.argv.includes('--trabalhador')) main();
