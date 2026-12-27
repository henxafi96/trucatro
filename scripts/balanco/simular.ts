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
  // Quanto a pessoa truca x o jeito do adversário, sempre com o bônus do blefe.
  truqueiro: () => {
    const grupos: Grupos = {};
    const jeitos = { hoje: {}, 'raiva pago': { raiva: 'pago' }, taxa: { fama: 'taxa' }, pego: { fama: 'pego' } } as const;
    for (const casual of [false, true])
      for (const [jeito, adversario] of Object.entries(jeitos))
        for (const [nome, perfil] of Object.entries({ normal: undefined, sempre: { truco: 0 } }))
          grupos[`${casual ? 'casual' : 'bom'} | ${jeito} | ${nome}`] = { casual, adversario, perfil, bonusBlefe: true };
    return grupos;
  },
  brando: () => {
    const grupos: Grupos = {};
    for (const casual of [false, true])
      for (const [nome, extra] of Object.entries({ normal: {}, sempre: { perfil: { truco: 0 } }, ...(process.env.FORCA ? {} : { 'usa a fama': { usaAFama: true } }) }))
        grupos[`${casual ? 'casual' : 'bom'} | taxa | ${nome}`] = { casual, adversario: { fama: 'taxa' }, bonusBlefe: true, ...extra };
    return grupos;
  },
  // As builds contra o adversário que lembra. `ADV` é o JSON do adversário em teste.
  builds: () => {
    const grupos: Grupos = {};
    const testes = { taxa: { fama: 'taxa' } } as const;
    for (const estilo of ['espadao', 'envido', 'flor', 'blefe', 'miudeza'] as const)
      for (const [nome, adversario] of Object.entries(testes)) grupos[`${estilo} | ${nome}`] = { estilo, adversario, bonusBlefe: true };
    return grupos;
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

function resumoTrucos(cs: CorridaJogada[]): string {
  const soma = (f: (c: CorridaJogada) => number) => cs.reduce((s, c) => s + f(c), 0);
  const maos = soma((c) => c.maos);
  const t = soma((c) => c.trucos.cantou);
  return `truca ${porcento(soma((c) => c.trucos.maosComTruco) / maos)} corre ${porcento(soma((c) => c.trucos.correu) / t)} comRaiva ${porcento(soma((c) => c.trucos.comRaiva) / t)} raiva ${(soma((c) => c.trucos.raiva) / t).toFixed(2)} fama ${(soma((c) => c.trucos.fama) / maos).toFixed(2)} blefes ${porcento(soma((c) => c.trucos.blefes) / maos)}`;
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
    console.log(grupo.padEnd(24), 'vence', porcento(media(corridas.map((c) => Number(c.venceu)))), ' mesas', media(corridas.map(vencidas)).toFixed(1), ' cartas', media(corridas.map((c) => c.baralho.cartas)).toFixed(1), resumoTrucos(corridas));
  }
}

if (process.argv[1]?.endsWith('simular.ts') && !process.argv.includes('--trabalhador')) main();
