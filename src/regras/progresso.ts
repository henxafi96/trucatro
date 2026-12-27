import { AMULETOS, IDS_AMULETOS, type IdAmuleto } from './amuletos';
import { IDS_BARALHOS, type IdBaralho } from './baralhos';
import type { Corrida } from './corrida';
import { MAIOR_GEADA } from './geadas';

/**
 * A trilha: o que o jogador vai abrindo de uma corrida para outra. Só abre opções novas (baralhos,
 * amuletos e Geadas), nunca força de graça no começo da corrida.
 */
export interface Progresso {
  versao: 1;
  /** Passos da trilha já cumpridos. */
  passos: string[];
  /** Amuletos abertos que ainda não apareceram à venda: têm lugar garantido na próxima corrida. */
  estreias: IdAmuleto[];
  /** Maior Geada vencida com cada baralho (0 = venceu sem Geada). */
  vencidas: Partial<Record<IdBaralho, number>>;
  /** O jogador preferiu jogar com tudo aberto (a trilha continua contando por baixo). */
  tudoAberto?: boolean;
}

export interface PassoDaTrilha {
  id: string;
  /** O que fazer para cumprir. */
  feito: string;
  baralho?: IdBaralho;
  amuletos: readonly IdAmuleto[];
  /** Geada que este passo libera. */
  geada?: number;
  cumprido: (c: Corrida) => boolean;
}

export const FLORES_DO_FLORIDO = 3;
export const VAZAS_DO_MIUDO = 3;

/** O jogador chegou ao pago `n`: já está nele ou acabou de vencer o chefe do anterior. */
const chegou = (c: Corrida, n: number) => c.diario.mesas.some((m) => m.pago >= n || (m.pago === n - 1 && m.tipo === 'patrao' && m.resultado === 'vitoria'));
const venceu = (c: Corrida) => c.fase === 'vitoria';

/** Lendários de cada Geada: sempre que dá, um que ajuda na regra da Geada seguinte. */
const LENDARIOS_DA_GEADA: readonly (readonly IdAmuleto[])[] = [
  ['tento_de_ouro', 'cruz_missioneira'],
  ['mae_do_ouro'],
  ['arca_do_tropeiro', 'brasa_do_boitata'],
  ['pala_invisivel'],
  ['salamanca_do_jarau', 'veu_da_noiva'],
  ['porteira_aberta', 'convite_do_baile'],
  ['vela_do_negrinho', 'pito_do_saci'],
  ['benzedeira_de_mao_cheia', 'troca_de_baralhos'],
];

export const TRILHA: readonly PassoDaTrilha[] = [
  {
    id: 'florido',
    feito: `Vencer ${FLORES_DO_FLORIDO} flores numa corrida`,
    baralho: 'florido',
    amuletos: [],
    cumprido: (c) => (c.vitoriasPorCanto.flor ?? 0) + (c.vitoriasPorCanto.contraflor ?? 0) >= FLORES_DO_FLORIDO,
  },
  {
    id: 'miudo',
    feito: `Vencer ${VAZAS_DO_MIUDO} vazas com 4, 5 ou 6 numa corrida`,
    baralho: 'miudo',
    amuletos: [],
    cumprido: (c) => c.vazasMiudas >= VAZAS_DO_MIUDO,
  },
  { id: 'pago3', feito: 'Chegar ao pago 3', amuletos: ['garrucha', 'chapeu_tapeado', 'lanca_de_lanceiro', 'truco_no_escuro'], cumprido: (c) => chegou(c, 3) },
  {
    id: 'pago5',
    feito: 'Vencer a Assombração do pago 4',
    amuletos: ['payada_de_contraponto', 'sanfona_encantada', 'flor_do_pampa', 'bandeira_farroupilha', 'trova_de_desafio'],
    cumprido: (c) => chegou(c, 5),
  },
  { id: 'pago6', feito: 'Chegar ao pago 6', amuletos: ['lobisomem_manso', 'corte_real', 'espelho_da_teiniagua', 'funda_de_couro', 'poncho_de_duas_caras'], cumprido: (c) => chegou(c, 6) },
  {
    id: 'vitoria',
    feito: 'Vencer uma corrida',
    amuletos: ['ferraria_completa', 'pago_prometido', 'rancho_de_barro', 'carreta_fantasma', 'guampa_lavrada'],
    geada: 1,
    cumprido: venceu,
  },
  ...LENDARIOS_DA_GEADA.map((amuletos, i): PassoDaTrilha => {
    const geada = i + 1;
    return {
      id: `geada${geada}`,
      feito: `Vencer uma corrida na Geada ${geada}`,
      amuletos,
      geada: geada < MAIOR_GEADA ? geada + 1 : undefined,
      cumprido: (c) => venceu(c) && c.geada >= geada,
    };
  }),
];

export const progressoNovo = (): Progresso => ({ versao: 1, passos: [], estreias: [], vencidas: {} });

const feito = (p: Progresso, passo: PassoDaTrilha) => p.passos.includes(passo.id);

export function baralhosAbertos(p: Progresso): IdBaralho[] {
  return IDS_BARALHOS.filter((id) => p.tudoAberto || !TRILHA.some((t) => t.baralho === id && !feito(p, t)));
}

/** Amuletos que ainda não podem aparecer nas corridas deste jogador. */
export function amuletosTrancados(p: Progresso): IdAmuleto[] {
  if (p.tudoAberto) return [];
  return TRILHA.filter((t) => !feito(p, t)).flatMap((t) => t.amuletos);
}

/** Maior Geada que o jogador pode escolher (0 = nenhuma ainda). */
export function geadaAberta(p: Progresso): number {
  if (p.tudoAberto) return MAIOR_GEADA;
  return Math.max(0, ...TRILHA.filter((t) => feito(p, t)).map((t) => t.geada ?? 0));
}

/**
 * Confere a corrida (ao fim de cada mesa e ao terminar) e devolve o progresso novo com os passos que
 * ela acabou de cumprir. A vitória sobe só um degrau por vez na escada das Geadas. Corrida em dupla ou
 * em trio ainda não conta para a trilha.
 */
export function conferirTrilha(p: Progresso, c: Corrida): { progresso: Progresso; novos: PassoDaTrilha[] } {
  // A corrida com uma conta da Glória em teste não conta para a trilha nem abre Geadas.
  if (c.emDupla || c.contaEmTeste) return { progresso: p, novos: [] };
  const novos = TRILHA.filter((t) => !t.id.startsWith('geada') && !feito(p, t) && t.cumprido(c));
  if (!novos.some((t) => t.geada)) {
    const degrau = TRILHA.find((t) => t.id.startsWith('geada') && !feito(p, t));
    if (degrau && p.passos.includes('vitoria') && degrau.cumprido(c)) novos.push(degrau);
  }
  const vencidas = { ...p.vencidas };
  if (venceu(c)) vencidas[c.baralhoDeSaida] = Math.max(vencidas[c.baralhoDeSaida] ?? 0, c.geada);
  return {
    progresso: {
      ...p,
      passos: [...p.passos, ...novos.map((t) => t.id)],
      estreias: [...p.estreias.filter((id) => !c.estreados.includes(id)), ...novos.flatMap((t) => t.amuletos)],
      vencidas,
    },
    novos,
  };
}

/** Uma corrida antiga, do histórico do aparelho. */
export interface CorridaAntiga {
  venceu: boolean;
  /** Pago em que ela terminou. */
  pago: number;
  baralho?: IdBaralho;
}

/** Quem já jogava antes da trilha existir começa com o que já conquistou, sem estreias. */
export function progressoDoHistorico(corridas: readonly CorridaAntiga[]): Progresso {
  const p = progressoNovo();
  if (!corridas.length) return p;
  const pago = Math.max(...corridas.map((c) => c.pago));
  const campeao = corridas.some((c) => c.venceu);
  p.passos = ['florido', 'miudo'];
  for (const [id, n] of [['pago3', 3], ['pago5', 5], ['pago6', 6]] as const) if (campeao || pago >= n) p.passos.push(id);
  if (campeao) p.passos.push('vitoria');
  for (const c of corridas) if (c.venceu) p.vencidas[c.baralho ?? 'normal'] = 0;
  return p;
}

/** Lê o progresso salvo, descartando o que não existe mais. */
export function lerProgresso(d: Partial<Progresso>): Progresso {
  return {
    versao: 1,
    passos: TRILHA.map((t) => t.id).filter((id) => d.passos?.includes(id)),
    estreias: IDS_AMULETOS.filter((id) => d.estreias?.includes(id)),
    vencidas: Object.fromEntries(Object.entries(d.vencidas ?? {}).filter(([id]) => IDS_BARALHOS.includes(id as IdBaralho))),
    tudoAberto: d.tudoAberto || undefined,
  };
}

/** Nomes do que um passo abre, para as telas. */
export const nomesDosAmuletos = (ids: readonly IdAmuleto[]): string => ids.map((id) => AMULETOS[id].nome).join(', ');
