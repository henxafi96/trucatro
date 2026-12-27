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
//   baralhos   cada baralho de saída, com o estilo dele e com o estilo livre
//   florido    o Florido com cada amuleto de saída (e compensação) em estudo, ao lado do Normal e do Miúdo
//   enxuto     regras de preço para tirar cartas, com quem persegue o baralho pequeno e com o estilo livre
//   geadas     cada Geada, com jogador bom e casual
//   trilha     quem está começando (tudo trancado) e quem abriu tudo
//   blefe      quem joga normal e quem truca quase toda mão, para ver se blefar sempre não vira a melhor jogada
//   fama       quem joga normal e quem truca sempre, e cinco estilos, com e sem a fama de trucador
//   nemesis    cada estilo com e sem o nêmesis do pago 6
//   montes     a conta de sempre e a Dois montes (em teste), com jogador bom e casual
//   metas      metas de Glória maiores (ex.: ×1,25 em tudo ou só no fim)

import { writeFileSync } from 'node:fs';
import { IDS_AMULETOS, MAIOR_GEADA, amuletosTrancados, progressoNovo } from '../../src/regras';
import { type CorridaJogada, ESTILOS_DE_JOGO, type OpcoesJogador, type PrecoTirar } from './jogador';
import { media, porcento, rodar, vencidas } from './rodar';

type Grupos = Record<string, Omit<OpcoesJogador, 'semente'>>;

/** Curvas de meta em teste: sobem o começo da corrida e deixam o fim como está. */
const CURVAS: Record<string, number[]> = {
  'começo x1,5': [1.5, 1.5, 1.4, 1.3, 1.2, 1.1, 1, 1],
  'começo x2': [2, 1.9, 1.7, 1.5, 1.3, 1.15, 1, 1],
};

/** Regras em teste para o preço de tirar carta. */
const PRECOS_TIRAR: Record<string, PrecoTirar> = {
  'sobe 2': { base: 3, sobe: 2 },
  'sobe 1': { base: 3, sobe: 1 },
  'recua 4': { base: 3, sobe: 2, alivio: 2 },
  'recomeça': { base: 3, sobe: 2, alivio: 99 },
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
  baralhos: () => ({
    normal: {},
    'normal flor': { estilo: 'flor', apego: 0.07 },
    'normal miudeza': { estilo: 'miudeza', apego: 0.07 },
    florido: { baralho: 'florido' },
    'florido flor': { baralho: 'florido', estilo: 'flor', apego: 0.07 },
    miudo: { baralho: 'miudo' },
    'miudo miudeza': { baralho: 'miudo', estilo: 'miudeza', apego: 0.07 },
  }),
  florido: () => {
    const saidas: Grupos = {
      normal: {},
      miudo: { baralho: 'miudo' },
      florido: { baralho: 'florido' },
      'florido sem amuleto': { baralho: 'florido', deSaida: [] },
      'florido muda': { baralho: 'florido', deSaida: [{ id: 'muda_de_flor' }] },
      'florido sem pila': { baralho: 'florido', pilaDeSaida: -4 },
      'florido sem 3': { baralho: 'florido', semCartas: ['3-paus', '3-ouros', '3-copas', '3-copas'] },
    };
    const jeitos = { bom: {}, casual: { casual: true } };
    return Object.fromEntries(Object.entries(saidas).flatMap(([nome, g]) => Object.entries(jeitos).map(([jeito, e]) => [`${nome} ${jeito}`, { ...g, ...e }] as const)));
  },
  enxuto: () => {
    const grupos: Grupos = {};
    for (const estilo of ['enxuto', 'livre'] as const) {
      for (const [preco, tirar] of Object.entries(PRECOS_TIRAR)) grupos[`${estilo} ${preco}`] = { estilo, tirar, vontadeDeTirar: 0.05 };
    }
    return grupos;
  },
  geadas: () =>
    Object.fromEntries(
      Array.from({ length: MAIOR_GEADA + 1 }, (_, geada) => [false, true].map((casual) => [`${casual ? 'casual' : 'bom'} geada ${geada}`, { casual, corrida: { geada } }])).flat(),
    ),
  trilha: () => {
    const trancados = amuletosTrancados(progressoNovo());
    return Object.fromEntries([false, true].flatMap((casual) => [[`${casual ? 'casual' : 'bom'} trancado`, { casual, corrida: { trancados } }], [`${casual ? 'casual' : 'bom'} aberto`, { casual }]]));
  },
  blefe: () =>
    Object.fromEntries(
      [false, true].flatMap((casual) => {
        const nome = casual ? 'casual' : 'bom';
        return [[`${nome} normal`, { casual }], [`${nome} truca sempre`, { casual, perfil: { blefe: 1, blefeEnvido: 0.5 } }]];
      }),
    ),
  fama: () => {
    const quem: Grupos = {
      bom: {},
      'bom truca sempre': { perfil: { truco: 0 } },
      casual: { casual: true },
      'casual truca sempre': { casual: true, perfil: { truco: 0 } },
      ...Object.fromEntries((['espadao', 'envido', 'flor', 'blefe', 'miudeza'] as const).map((estilo) => [estilo, { estilo }])),
    };
    return Object.fromEntries(Object.entries(quem).flatMap(([nome, o]) => [[`${nome} sem fama`, { ...o, semFama: true }], [`${nome} com fama`, o]]));
  },
  nemesis: () =>
    Object.fromEntries(
      [false, true].flatMap((casual) =>
        (['envido', 'flor', 'blefe', 'espadao', 'miudeza'] as const).flatMap((estilo) =>
          [true, false].map((semNemesis) => [`${casual ? 'casual' : 'bom'} ${estilo} ${semNemesis ? 'sem' : 'com'} nêmesis`, { casual, estilo, semNemesis }]),
        ),
      ),
    ),
  montes: () =>
    Object.fromEntries([false, true].flatMap((casual) => [[`${casual ? 'casual' : 'bom'} hoje`, { casual }], [`${casual ? 'casual' : 'bom'} dois montes`, { casual, corrida: { doisMontes: true } }]])),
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
    console.log(grupo.padEnd(24), 'vence', porcento(media(corridas.map((c) => Number(c.venceu)))), ' mesas', media(corridas.map(vencidas)).toFixed(1), ' cartas', media(corridas.map((c) => c.baralho.cartas)).toFixed(1));
  }
}

if (process.argv[1]?.endsWith('simular.ts') && !process.argv.includes('--trabalhador')) main();
