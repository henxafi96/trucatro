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
//   ideias     flor e miudeza com cada ideia de ajustes.ts
//   ideias2    segunda rodada de ideias
//   ideias3    terceira rodada, com menos apego ao estilo
//   ideias4    quarta rodada: baralho miúdo com a Peonada de saída
//   ideiasLivre  as mesmas ideias com o estilo livre
//   metas      metas de Glória maiores (ex.: ×1,25 em tudo ou só no fim)

import { writeFileSync } from 'node:fs';
import { IDS_AMULETOS } from '../../src/regras';
import { type Ideia, idNovo } from './ajustes';
import { type CorridaJogada, ESTILOS_DE_JOGO, type EstiloDeJogo, type OpcoesJogador } from './jogador';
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
  ideias: () => {
    const flor: Record<string, Ideia[]> = {
      hoje: [], muda: ['muda_de_flor'], tinturaria: ['tinturaria'], 'muda+tinturaria': ['muda_de_flor', 'tinturaria'], baralho: ['baralho_florido'],
    };
    const miudeza: Record<string, Ideia[]> = {
      hoje: [], peonada: ['peonada'], formigueiro: ['formigueiro'], 'os dois': ['peonada', 'formigueiro'], baralho: ['baralho_miudo'],
    };
    const juntar = (estilo: EstiloDeJogo, m: Record<string, Ideia[]>) => Object.entries(m).map(([k, ideias]) => [`${estilo} ${k}`, { estilo, ideias }]);
    return Object.fromEntries([...juntar('flor', flor), ...juntar('miudeza', miudeza)]);
  },
  ideias2: () => ({
    'flor baralho+muda': { estilo: 'flor', ideias: ['baralho_florido', 'muda_de_flor'] },
    'miudeza enxame': { estilo: 'miudeza', ideias: ['enxame'] },
    'miudeza jogada': { estilo: 'miudeza', ideias: ['jogada_miudeza'] },
    'miudeza enxame+peonada': { estilo: 'miudeza', ideias: ['enxame', 'peonada'] },
    'miudeza os três': { estilo: 'miudeza', ideias: ['enxame', 'peonada', 'jogada_miudeza'] },
    'miudeza baralho+três': { estilo: 'miudeza', ideias: ['baralho_miudo', 'enxame', 'peonada', 'jogada_miudeza'] },
    'livre os três': { ideias: ['enxame', 'peonada', 'jogada_miudeza'] },
  }),
  // Terceira rodada: o jogador só usa o estilo para desempatar, sem encher as vagas de comuns fracos.
  ideias3: () => {
    const g = (estilo: EstiloDeJogo, ...ideias: Ideia[]) => ({ estilo, ideias, apego: 0.07 });
    return {
      'flor hoje': g('flor'),
      'flor muda': g('flor', 'muda_de_flor'),
      'flor baralho': g('flor', 'baralho_florido'),
      'miudeza hoje': g('miudeza'),
      'miudeza comuns': g('miudeza', 'comuns_fortes'),
      'miudeza com+peonada': g('miudeza', 'comuns_fortes', 'peonada'),
      'miudeza com+peo+enx': g('miudeza', 'comuns_fortes', 'peonada', 'enxame'),
      'livre comuns+peonada': { ideias: ['comuns_fortes', 'peonada'] },
    };
  },
  // Quarta rodada: baralho miúdo que já vem com a Peonada, como os baralhos do Balatro.
  ideias4: () => {
    const g = (estilo: EstiloDeJogo, comPeonada: boolean, ...ideias: Ideia[]) => ({
      estilo, ideias, apego: 0.07, presente: comPeonada ? [idNovo('peonada')] : [],
    });
    return {
      'miúdo': g('miudeza', false, 'baralho_miudo'),
      'miúdo já com peonada': g('miudeza', true, 'baralho_miudo', 'peonada'),
      'idem + enxame': g('miudeza', true, 'baralho_miudo', 'peonada', 'enxame'),
      'livre idem + enxame': g('livre', true, 'baralho_miudo', 'peonada', 'enxame'),
      'livre muda': { ideias: ['muda_de_flor'] },
    };
  },
  // As mesmas ideias na mão de quem não segue estilo: não podem virar a melhor compra de todo mundo.
  ideiasLivre: () => ({
    hoje: {},
    'tudo no Bolicho': { ideias: ['muda_de_flor', 'tinturaria', 'peonada', 'formigueiro'] },
    'baralho florido': { ideias: ['baralho_florido'] },
    'baralho miúdo': { ideias: ['baralho_miudo'] },
  }),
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
